import {
  DEFAULT_POSTHOG_HOST,
  FUNNEL_EVENTS,
  type FunnelEventName,
  FunnelEventNameSchema,
  type FunnelEventProperties,
  isObservabilityEnabled,
  type ObservabilityEnvironment,
  resolveObservabilityEnvironment,
  sanitizeAnalyticsProperties,
  sanitizeObservabilityUser,
} from "@lambano/shared";
import { getTokenStorageAdapter, type TokenStorageAdapter } from "@/lib/secure-storage";
import { type MobileSentryClientLike, setMobileSentryUser } from "./sentry-mobile";

export const POSTHOG_DISTINCT_ID_STORAGE_KEY = "lambano_posthog_distinct_id" as const;

export interface MobilePostHogConfig {
  key: string;
  host: string;
  environment: ObservabilityEnvironment;
  release: string;
  enabled: boolean;
}

export interface MobilePostHogEnvOverrides {
  nodeEnv?: string | null;
  key?: string | null;
  host?: string | null;
  environment?: string | null;
  release?: string | null;
  explicitFlag?: string | null;
}

export interface MobileObservabilityDeps {
  fetchImpl?: typeof fetch;
  storageAdapter?: TokenStorageAdapter;
  sentryClient?: MobileSentryClientLike;
  env?: MobilePostHogEnvOverrides;
}

let activeIdentifiedUserId: string | null = null;
let cachedAnonymousDistinctId: string | null = null;

export function resolveMobilePostHogConfig(
  overrides?: MobilePostHogEnvOverrides,
): MobilePostHogConfig {
  const key = (overrides?.key ?? process.env.EXPO_PUBLIC_POSTHOG_KEY)?.trim() || "";
  const rawHost = (overrides?.host ?? process.env.EXPO_PUBLIC_POSTHOG_HOST)?.trim();
  const host = rawHost ? rawHost.replace(/\/+$/, "") : DEFAULT_POSTHOG_HOST;
  const nodeEnv = overrides?.nodeEnv ?? process.env.NODE_ENV;
  const environment = resolveObservabilityEnvironment(
    overrides?.environment ?? process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT,
    nodeEnv,
  );
  const release = (overrides?.release ?? process.env.EXPO_PUBLIC_APP_RELEASE)?.trim() || "0.1.0";
  const explicitFlag = overrides?.explicitFlag ?? process.env.EXPO_PUBLIC_OBSERVABILITY_ENABLED;
  const enabled = isObservabilityEnabled({
    nodeEnv,
    dsnOrKey: key,
    explicitFlag,
  });

  return {
    key,
    host,
    environment,
    release,
    enabled,
  };
}

export function resetMobilePostHogStateForTesting(): void {
  activeIdentifiedUserId = null;
  cachedAnonymousDistinctId = null;
}

function generateAnonymousDistinctId(): string {
  const uuid =
    typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `anon_${uuid}`;
}

export async function getOrCreateMobileDistinctId(
  storageAdapter?: TokenStorageAdapter,
): Promise<string> {
  if (activeIdentifiedUserId) {
    return activeIdentifiedUserId;
  }
  if (cachedAnonymousDistinctId) {
    return cachedAnonymousDistinctId;
  }

  const adapter = getTokenStorageAdapter(storageAdapter);
  try {
    const stored = await adapter.getItem(POSTHOG_DISTINCT_ID_STORAGE_KEY);
    if (stored?.trim()) {
      cachedAnonymousDistinctId = stored.trim();
      return cachedAnonymousDistinctId;
    }
  } catch {
    // Fallback to ephemeral anonymous id if secure storage is unavailable
  }

  const nextId = generateAnonymousDistinctId();
  cachedAnonymousDistinctId = nextId;
  try {
    await adapter.setItem(POSTHOG_DISTINCT_ID_STORAGE_KEY, nextId);
  } catch {
    // Ignore storage write failure
  }
  return nextId;
}

async function sendPostHogCapture(
  eventName: string,
  properties: Record<string, unknown>,
  deps?: MobileObservabilityDeps,
  distinctIdOverride?: string,
): Promise<boolean> {
  const config = resolveMobilePostHogConfig(deps?.env);
  if (!config.enabled) {
    return false;
  }

  const fetchFn = deps?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    return false;
  }

  const distinctId =
    distinctIdOverride ?? (await getOrCreateMobileDistinctId(deps?.storageAdapter));
  const safeProperties = sanitizeAnalyticsProperties({
    ...properties,
    platform: "mobile",
    environment: config.environment,
    release: config.release,
  });

  try {
    const response = await fetchFn(`${config.host}/capture/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: config.key,
        event: eventName,
        distinct_id: distinctId,
        properties: safeProperties,
        timestamp: new Date().toISOString(),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function identifyMobileUser(
  userId?: string | null,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  const safeUser = sanitizeObservabilityUser(userId ? { id: userId } : undefined);
  if (!safeUser) {
    return false;
  }

  setMobileSentryUser(
    safeUser.id,
    {
      nodeEnv: deps?.env?.nodeEnv,
      explicitFlag: deps?.env?.explicitFlag,
    },
    deps?.sentryClient,
  );

  const posthogConfig = resolveMobilePostHogConfig(deps?.env);
  if (!posthogConfig.enabled) {
    return false;
  }

  let anonId = cachedAnonymousDistinctId;
  if (anonId === null) {
    try {
      const stored = await getTokenStorageAdapter(deps?.storageAdapter).getItem(
        POSTHOG_DISTINCT_ID_STORAGE_KEY,
      );
      if (stored?.trim()) {
        anonId = stored.trim();
        cachedAnonymousDistinctId = anonId;
      }
    } catch {
      // Ignore storage read failure on cold start
    }
  }
  activeIdentifiedUserId = safeUser.id;

  if (anonId && anonId !== safeUser.id) {
    await sendPostHogCapture("$identify", { $anon_distinct_id: anonId }, deps, safeUser.id);
  }

  return true;
}

export async function resetMobileUser(deps?: MobileObservabilityDeps): Promise<void> {
  setMobileSentryUser(
    null,
    {
      nodeEnv: deps?.env?.nodeEnv,
      explicitFlag: deps?.env?.explicitFlag,
    },
    deps?.sentryClient,
  );

  activeIdentifiedUserId = null;
  cachedAnonymousDistinctId = null;

  try {
    await getTokenStorageAdapter(deps?.storageAdapter).deleteItem(POSTHOG_DISTINCT_ID_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup error
  }
}

export function trackMobileFunnelEvent(
  eventName: FunnelEventName,
  properties?: Partial<FunnelEventProperties> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  const config = resolveMobilePostHogConfig(deps?.env);
  if (!config.enabled) {
    return Promise.resolve(false);
  }

  const validatedEvent = FunnelEventNameSchema.parse(eventName);
  return sendPostHogCapture(validatedEvent, properties ?? {}, deps);
}

export function trackCatalogProductViewed(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  return trackMobileFunnelEvent(FUNNEL_EVENTS.CATALOG_PRODUCT_VIEWED, properties, deps);
}

export function trackQuoteRequested(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  return trackMobileFunnelEvent(FUNNEL_EVENTS.QUOTE_REQUESTED, properties, deps);
}

export function trackQuoteViewed(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  return trackMobileFunnelEvent(FUNNEL_EVENTS.QUOTE_VIEWED, properties, deps);
}

export function trackQuoteAccepted(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  return trackMobileFunnelEvent(FUNNEL_EVENTS.QUOTE_ACCEPTED, properties, deps);
}

export function trackPaymentSubmitted(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  return trackMobileFunnelEvent(FUNNEL_EVENTS.PAYMENT_SUBMITTED, properties, deps);
}

export function trackPaymentConfirmed(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: MobileObservabilityDeps,
): Promise<boolean> {
  return trackMobileFunnelEvent(FUNNEL_EVENTS.PAYMENT_CONFIRMED, properties, deps);
}
