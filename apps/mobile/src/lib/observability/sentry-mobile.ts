import {
  isObservabilityEnabled,
  type ObservabilityEnvironment,
  resolveObservabilityEnvironment,
  sanitizeObservabilityRecord,
  sanitizeObservabilityUser,
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
} from "@lambano/shared";
import * as Sentry from "@sentry/react-native";

export interface MobileSentryConfig {
  dsn: string;
  environment: ObservabilityEnvironment;
  release: string;
  enabled: boolean;
  tracesSampleRate: number;
}

export interface MobileSentryEnvOverrides {
  nodeEnv?: string | null;
  dsn?: string | null;
  environment?: string | null;
  release?: string | null;
  sentryEnabled?: string | null;
  explicitFlag?: string | null;
  tracesSampleRate?: string | number | null;
}

export interface MobileSentryClientLike {
  init(options: Record<string, unknown>): void;
  setUser(user: { id: string } | null): void;
  withScope(
    callback: (scope: {
      setUser(user: { id: string } | null): void;
      setExtras(extras: Record<string, unknown>): void;
    }) => void,
  ): void;
  captureException(error: unknown): unknown;
  wrap<T>(component: T): T;
}

let mobileSentryInitialized = false;

export function resolveMobileSentryConfig(
  overrides?: MobileSentryEnvOverrides,
): MobileSentryConfig {
  const dsn = (overrides?.dsn ?? process.env.EXPO_PUBLIC_SENTRY_DSN)?.trim() || "";
  const nodeEnv = overrides?.nodeEnv ?? process.env.NODE_ENV;
  const environment = resolveObservabilityEnvironment(
    overrides?.environment ?? process.env.EXPO_PUBLIC_SENTRY_ENVIRONMENT,
    nodeEnv,
  );
  const release = (overrides?.release ?? process.env.EXPO_PUBLIC_APP_RELEASE)?.trim() || "0.1.0";
  const requestedFlag = (
    overrides?.sentryEnabled ??
    overrides?.explicitFlag ??
    process.env.EXPO_PUBLIC_SENTRY_ENABLED ??
    "false"
  )
    .trim()
    .toLowerCase();
  const explicitFlag = ["true", "1", "on"].includes(requestedFlag) ? "true" : "false";
  const enabled = isObservabilityEnabled({
    nodeEnv,
    dsnOrKey: dsn,
    explicitFlag,
  });

  const parsedRate = Number(overrides?.tracesSampleRate ?? "0.1");
  const tracesSampleRate =
    enabled && Number.isFinite(parsedRate) && parsedRate >= 0 && parsedRate <= 1 ? parsedRate : 0;

  return {
    dsn,
    environment,
    release,
    enabled,
    tracesSampleRate,
  };
}

export function resetMobileSentryStateForTesting(): void {
  mobileSentryInitialized = false;
}

export function initMobileSentry(
  overrides?: MobileSentryEnvOverrides,
  sentryClient?: MobileSentryClientLike,
): { initialized: boolean; config: MobileSentryConfig } {
  const config = resolveMobileSentryConfig(overrides);
  if (!config.enabled) {
    return { initialized: false, config };
  }

  if (!sentryClient && mobileSentryInitialized) {
    return { initialized: true, config };
  }

  const client = sentryClient ?? (Sentry as unknown as MobileSentryClientLike);
  client.init({
    dsn: config.dsn,
    enabled: true,
    environment: config.environment,
    release: config.release,
    sendDefaultPii: false,
    tracesSampleRate: config.tracesSampleRate,
    beforeSend: (event: Record<string, unknown>) => sanitizeSentryEvent(event),
    beforeBreadcrumb: (breadcrumb: Record<string, unknown>) => sanitizeSentryBreadcrumb(breadcrumb),
  });

  if (!sentryClient) {
    mobileSentryInitialized = true;
  }

  return { initialized: true, config };
}

export function setMobileSentryUser(
  userId?: string | null,
  overrides?: MobileSentryEnvOverrides,
  sentryClient?: MobileSentryClientLike,
): boolean {
  const config = resolveMobileSentryConfig(overrides);
  if (!config.enabled) {
    return false;
  }

  const client = sentryClient ?? (Sentry as unknown as MobileSentryClientLike);
  const safeUser = sanitizeObservabilityUser(userId ? { id: userId } : undefined);
  client.setUser(safeUser ?? null);
  return true;
}

export function captureMobileException(
  error: unknown,
  context?: { userId?: string | null; extra?: Record<string, unknown> },
  overrides?: MobileSentryEnvOverrides,
  sentryClient?: MobileSentryClientLike,
): boolean {
  const config = resolveMobileSentryConfig(overrides);
  if (!config.enabled) {
    return false;
  }

  const client = sentryClient ?? (Sentry as unknown as MobileSentryClientLike);
  const safeUser = sanitizeObservabilityUser(context?.userId ? { id: context.userId } : undefined);

  client.withScope((scope) => {
    if (safeUser) {
      scope.setUser(safeUser);
    }
    if (context?.extra) {
      scope.setExtras(sanitizeObservabilityRecord(context.extra));
    }
    client.captureException(error);
  });

  return true;
}

export function wrapRootWithSentry<T>(component: T): T {
  const config = resolveMobileSentryConfig();
  if (!config.enabled) {
    return component;
  }
  return Sentry.wrap(component as Parameters<typeof Sentry.wrap>[0]) as unknown as T;
}
