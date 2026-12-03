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
  scrubPiiText,
} from "@lambano/shared";
import * as Sentry from "@sentry/nextjs";
import posthog from "posthog-js";
import {
  captureWebExceptionWithClient,
  resolveWebClientSentryConfig,
  type WebSentryClientLike,
} from "./sentry-shared";

export interface WebPostHogConfig {
  key: string;
  host: string;
  environment: ObservabilityEnvironment;
  release: string;
  enabled: boolean;
}

export interface WebPostHogEnvOverrides {
  nodeEnv?: string | null;
  key?: string | null;
  host?: string | null;
  environment?: string | null;
  release?: string | null;
  explicitFlag?: string | null;
}

export interface PostHogWebClientLike {
  init(token: string, config?: Record<string, unknown>): void;
  identify(distinctId: string): void;
  reset(): void;
  capture(eventName: string, properties?: Record<string, unknown>): void;
}

export interface WebObservabilityDeps {
  posthogClient?: PostHogWebClientLike;
  sentryClient?: WebSentryClientLike;
  env?: WebPostHogEnvOverrides;
  origin?: string;
}

let posthogWebInitialized = false;

export function resolveWebPostHogConfig(overrides?: WebPostHogEnvOverrides): WebPostHogConfig {
  const key = (overrides?.key ?? process.env.NEXT_PUBLIC_POSTHOG_KEY)?.trim() || "";
  const rawHost = (overrides?.host ?? process.env.NEXT_PUBLIC_POSTHOG_HOST)?.trim();
  const host = rawHost ? rawHost.replace(/\/+$/, "") : DEFAULT_POSTHOG_HOST;
  const nodeEnv = overrides?.nodeEnv ?? process.env.NODE_ENV;
  const environment = resolveObservabilityEnvironment(
    overrides?.environment ?? process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    nodeEnv,
  );
  const release = (overrides?.release ?? process.env.NEXT_PUBLIC_APP_RELEASE)?.trim() || "0.1.0";
  const explicitFlag = overrides?.explicitFlag ?? process.env.NEXT_PUBLIC_OBSERVABILITY_ENABLED;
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

export function resetWebPostHogStateForTesting(): void {
  posthogWebInitialized = false;
}

export function initPostHogWeb(deps?: WebObservabilityDeps): boolean {
  const config = resolveWebPostHogConfig(deps?.env);
  if (!config.enabled) {
    return false;
  }

  if (!deps?.posthogClient && typeof window === "undefined") {
    return false;
  }

  if (!deps?.posthogClient && posthogWebInitialized) {
    return true;
  }

  const client = deps?.posthogClient ?? (posthog as unknown as PostHogWebClientLike);
  client.init(config.key, {
    api_host: config.host,
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    person_profiles: "identified_only",
    sanitize_properties: (props: Record<string, unknown>) => sanitizeAnalyticsProperties(props),
  });

  if (!deps?.posthogClient) {
    posthogWebInitialized = true;
  }

  return true;
}

export function identifyWebUser(userId?: string | null, deps?: WebObservabilityDeps): boolean {
  const safeUser = sanitizeObservabilityUser(userId ? { id: userId } : undefined);
  if (!safeUser) {
    return false;
  }

  const posthogConfig = resolveWebPostHogConfig(deps?.env);
  const sentryConfig = resolveWebClientSentryConfig({
    nodeEnv: deps?.env?.nodeEnv,
    explicitFlag: deps?.env?.explicitFlag,
  });

  const canUseDefaultBrowser = typeof window !== "undefined";
  let identified = false;

  if (sentryConfig.enabled && (deps?.sentryClient || canUseDefaultBrowser)) {
    const sentry = deps?.sentryClient ?? (Sentry as unknown as WebSentryClientLike);
    sentry.setUser?.(safeUser);
    identified = true;
  }

  if (posthogConfig.enabled && (deps?.posthogClient || canUseDefaultBrowser)) {
    const client = deps?.posthogClient ?? (posthog as unknown as PostHogWebClientLike);
    if (!deps?.posthogClient && !posthogWebInitialized) {
      initPostHogWeb(deps);
    }
    client.identify(safeUser.id);
    identified = true;
  }

  return identified;
}

export function resetWebUser(deps?: WebObservabilityDeps): void {
  const posthogConfig = resolveWebPostHogConfig(deps?.env);
  const sentryConfig = resolveWebClientSentryConfig({
    nodeEnv: deps?.env?.nodeEnv,
    explicitFlag: deps?.env?.explicitFlag,
  });
  const canUseDefaultBrowser = typeof window !== "undefined";

  if (sentryConfig.enabled && (deps?.sentryClient || canUseDefaultBrowser)) {
    const sentry = deps?.sentryClient ?? (Sentry as unknown as WebSentryClientLike);
    sentry.setUser?.(null);
  }

  if (posthogConfig.enabled && (deps?.posthogClient || canUseDefaultBrowser)) {
    const client = deps?.posthogClient ?? (posthog as unknown as PostHogWebClientLike);
    client.reset();
  }
}

export function trackWebPageview(pathname: string, deps?: WebObservabilityDeps): boolean {
  const config = resolveWebPostHogConfig(deps?.env);
  if (!config.enabled) {
    return false;
  }
  if (!deps?.posthogClient && typeof window === "undefined") {
    return false;
  }

  const cleanPathname = scrubPiiText((pathname || "/").split("?")[0] ?? "/");
  const origin = deps?.origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const client = deps?.posthogClient ?? (posthog as unknown as PostHogWebClientLike);

  if (!deps?.posthogClient && !posthogWebInitialized) {
    initPostHogWeb(deps);
  }

  client.capture(
    "$pageview",
    sanitizeAnalyticsProperties({
      $current_url: origin ? `${origin}${cleanPathname}` : cleanPathname,
      $pathname: cleanPathname,
      platform: "web",
      environment: config.environment,
      release: config.release,
    }),
  );

  return true;
}

export function trackWebFunnelEvent(
  eventName: FunnelEventName,
  properties?: Partial<FunnelEventProperties> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  const config = resolveWebPostHogConfig(deps?.env);
  if (!config.enabled) {
    return false;
  }
  if (!deps?.posthogClient && typeof window === "undefined") {
    return false;
  }

  const validatedEvent = FunnelEventNameSchema.parse(eventName);
  const safeProperties = sanitizeAnalyticsProperties({
    ...properties,
    platform: "web",
    environment: config.environment,
    release: config.release,
  });

  const client = deps?.posthogClient ?? (posthog as unknown as PostHogWebClientLike);
  if (!deps?.posthogClient && !posthogWebInitialized) {
    initPostHogWeb(deps);
  }

  client.capture(validatedEvent, safeProperties);
  return true;
}

export function trackCatalogProductViewed(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  return trackWebFunnelEvent(FUNNEL_EVENTS.CATALOG_PRODUCT_VIEWED, properties, deps);
}

export function trackQuoteRequested(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  return trackWebFunnelEvent(FUNNEL_EVENTS.QUOTE_REQUESTED, properties, deps);
}

export function trackQuoteViewed(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  return trackWebFunnelEvent(FUNNEL_EVENTS.QUOTE_VIEWED, properties, deps);
}

export function trackQuoteAccepted(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  return trackWebFunnelEvent(FUNNEL_EVENTS.QUOTE_ACCEPTED, properties, deps);
}

export function trackPaymentSubmitted(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  return trackWebFunnelEvent(FUNNEL_EVENTS.PAYMENT_SUBMITTED, properties, deps);
}

export function trackPaymentConfirmed(
  properties: Omit<Partial<FunnelEventProperties>, "platform"> & Record<string, unknown>,
  deps?: WebObservabilityDeps,
): boolean {
  return trackWebFunnelEvent(FUNNEL_EVENTS.PAYMENT_CONFIRMED, properties, deps);
}

export function captureWebException(
  error: unknown,
  context?: { userId?: string | null; extra?: Record<string, unknown> },
): boolean {
  return captureWebExceptionWithClient(
    Sentry as unknown as WebSentryClientLike,
    error,
    context,
    resolveWebClientSentryConfig(),
  );
}
