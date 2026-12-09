import {
  isObservabilityEnabled,
  type ObservabilityEnvironment,
  resolveObservabilityEnvironment,
  sanitizeObservabilityRecord,
  sanitizeObservabilityUser,
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
} from "@lambano/shared";

function normalizeSentryEnableFlag(flag?: string | null): "true" | "false" {
  return ["true", "1", "on"].includes(flag?.trim().toLowerCase() ?? "") ? "true" : "false";
}

export interface WebSentryConfig {
  dsn: string;
  environment: ObservabilityEnvironment;
  release: string;
  enabled: boolean;
  tracesSampleRate: number;
}

export interface WebSentryEnvOverrides {
  nodeEnv?: string | null;
  dsn?: string | null;
  environment?: string | null;
  release?: string | null;
  sentryEnabled?: string | null;
  explicitFlag?: string | null;
  tracesSampleRate?: string | number | null;
}

export function resolveWebClientSentryConfig(overrides?: WebSentryEnvOverrides): WebSentryConfig {
  const dsn = (overrides?.dsn ?? process.env.NEXT_PUBLIC_SENTRY_DSN)?.trim() || "";
  const nodeEnv = overrides?.nodeEnv ?? process.env.NODE_ENV;
  const environment = resolveObservabilityEnvironment(
    overrides?.environment ?? process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    nodeEnv,
  );
  const release = (overrides?.release ?? process.env.NEXT_PUBLIC_APP_RELEASE)?.trim() || "0.1.0";
  const explicitFlag = normalizeSentryEnableFlag(
    overrides?.sentryEnabled ?? overrides?.explicitFlag ?? process.env.NEXT_PUBLIC_SENTRY_ENABLED,
  );
  const enabled = isObservabilityEnabled({
    nodeEnv,
    dsnOrKey: dsn,
    explicitFlag,
  });

  const rawRate = overrides?.tracesSampleRate ?? "0.1";
  const parsedRate = Number(rawRate);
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

export function resolveWebServerSentryConfig(overrides?: WebSentryEnvOverrides): WebSentryConfig {
  const dsn =
    (overrides?.dsn ?? process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN)?.trim() || "";
  const nodeEnv = overrides?.nodeEnv ?? process.env.NODE_ENV;
  const environment = resolveObservabilityEnvironment(
    overrides?.environment ??
      process.env.SENTRY_ENVIRONMENT ??
      process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ??
      process.env.VERCEL_ENV,
    nodeEnv,
  );
  const release =
    (
      overrides?.release ??
      process.env.SENTRY_RELEASE ??
      process.env.NEXT_PUBLIC_APP_RELEASE ??
      process.env.VERCEL_GIT_COMMIT_SHA ??
      process.env.GITHUB_SHA
    )?.trim() || "0.1.0";
  const explicitFlag = normalizeSentryEnableFlag(
    overrides?.explicitFlag ?? process.env.SENTRY_ENABLED,
  );
  const enabled = isObservabilityEnabled({
    nodeEnv,
    dsnOrKey: dsn,
    explicitFlag,
  });

  const rawRate = overrides?.tracesSampleRate ?? process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.1";
  const parsedRate = Number(rawRate);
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

export function buildWebSentryInitOptions(config: WebSentryConfig) {
  return {
    dsn: config.dsn,
    enabled: config.enabled,
    environment: config.environment,
    release: config.release,
    sendDefaultPii: false as const,
    tracesSampleRate: config.tracesSampleRate,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
    beforeSend: <T extends Record<string, unknown>>(event: T): T => sanitizeSentryEvent(event),
    beforeBreadcrumb: <T extends Record<string, unknown>>(breadcrumb: T): T =>
      sanitizeSentryBreadcrumb(breadcrumb),
  };
}

export interface WebSentryClientLike {
  init(options: Record<string, unknown>): void;
  setUser?(user: { id: string } | null): void;
  withScope?(
    callback: (scope: {
      setUser(user: { id: string } | null): void;
      setExtras(extras: Record<string, unknown>): void;
    }) => void,
  ): void;
  captureException?(error: unknown): unknown;
}

export function initWebSentryIfEnabled(
  sentryClient: WebSentryClientLike,
  config: WebSentryConfig,
): boolean {
  if (!config.enabled) {
    return false;
  }
  sentryClient.init(buildWebSentryInitOptions(config));
  return true;
}

export function captureWebExceptionWithClient(
  sentryClient: WebSentryClientLike,
  error: unknown,
  context?: { userId?: string | null; extra?: Record<string, unknown> },
  config: WebSentryConfig = resolveWebClientSentryConfig(),
): boolean {
  if (!config.enabled) {
    return false;
  }

  const safeUser = sanitizeObservabilityUser(context?.userId ? { id: context.userId } : undefined);

  if (sentryClient.withScope && sentryClient.captureException) {
    sentryClient.withScope((scope) => {
      scope.setUser(safeUser ?? null);
      if (context?.extra) {
        scope.setExtras(sanitizeObservabilityRecord(context.extra));
      }
      sentryClient.captureException?.(error);
    });
    return true;
  }

  if (sentryClient.captureException) {
    sentryClient.setUser?.(safeUser ?? null);
    sentryClient.captureException(error);
    return true;
  }

  return false;
}
