import {
  isObservabilityEnabled,
  type ObservabilityEnvironment,
  resolveObservabilityEnvironment,
  sanitizeObservabilityRecord,
  sanitizeObservabilityUser,
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
  scrubPiiText,
} from "@lambano/shared";
import * as Sentry from "@sentry/nestjs";

export const API_ERROR_REPORTER_TOKEN = Symbol("API_ERROR_REPORTER");

export interface ApiSentryConfig {
  dsn: string;
  environment: ObservabilityEnvironment;
  release: string;
  enabled: boolean;
  tracesSampleRate: number;
}

export interface ApiErrorCaptureContext {
  userId?: string | null;
  method?: string;
  route?: string;
  statusCode?: number;
  extra?: Record<string, unknown>;
}

export interface ApiErrorReporter {
  captureException(error: unknown, context?: ApiErrorCaptureContext): void;
}

export interface SentryLikeScope {
  setUser(user: { id: string } | null): void;
  setTag(key: string, value: string): void;
  setExtras(extras: Record<string, unknown>): void;
}

export interface SentryLikeClient {
  init(options: Record<string, unknown>): void;
  withScope(callback: (scope: SentryLikeScope) => void): void;
  captureException(exception: unknown): unknown;
}

let apiSentryInitialized = false;

export function resolveApiSentryConfig(env: NodeJS.ProcessEnv = process.env): ApiSentryConfig {
  const dsn = env.SENTRY_DSN?.trim() || "";
  const environment = resolveObservabilityEnvironment(
    env.SENTRY_ENVIRONMENT ?? env.APP_ENV,
    env.NODE_ENV,
  );
  const release =
    env.SENTRY_RELEASE?.trim() ||
    env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    env.GITHUB_SHA?.trim() ||
    "0.1.0";
  const enabled = isObservabilityEnabled({
    nodeEnv: env.NODE_ENV,
    dsnOrKey: dsn,
    explicitFlag: ["true", "1", "on"].includes(env.SENTRY_ENABLED?.trim().toLowerCase() ?? "")
      ? "true"
      : "false",
  });

  const parsedRate = Number(env.SENTRY_TRACES_SAMPLE_RATE ?? "0");
  const tracesSampleRate =
    Number.isFinite(parsedRate) && parsedRate >= 0 && parsedRate <= 1 ? parsedRate : 0;

  return {
    dsn,
    environment,
    release,
    enabled,
    tracesSampleRate,
  };
}

export function isApiSentryInitialized(): boolean {
  return apiSentryInitialized;
}

export function resetApiSentryStateForTesting(): void {
  apiSentryInitialized = false;
}

export function initApiSentry(
  env: NodeJS.ProcessEnv = process.env,
  sentryClient?: SentryLikeClient,
): { initialized: boolean; config: ApiSentryConfig } {
  const config = resolveApiSentryConfig(env);
  if (!config.enabled) {
    return { initialized: false, config };
  }

  if (!sentryClient && apiSentryInitialized) {
    return { initialized: true, config };
  }

  const client = sentryClient ?? (Sentry as unknown as SentryLikeClient);
  client.init({
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    enabled: true,
    sendDefaultPii: false,
    tracesSampleRate: config.tracesSampleRate,
    beforeSend: (event: Record<string, unknown>) => sanitizeSentryEvent(event),
    beforeBreadcrumb: (breadcrumb: Record<string, unknown>) => sanitizeSentryBreadcrumb(breadcrumb),
  });

  if (!sentryClient) {
    apiSentryInitialized = true;
  }

  return { initialized: true, config };
}

export function sanitizeRoutePath(rawUrl?: string): string | undefined {
  if (!rawUrl || typeof rawUrl !== "string") {
    return undefined;
  }
  const pathOnly = rawUrl.split("?")[0] ?? rawUrl;
  return scrubPiiText(pathOnly);
}

export function captureApiException(
  error: unknown,
  context?: ApiErrorCaptureContext,
  sentryClient?: SentryLikeClient,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const config = resolveApiSentryConfig(env);
  if (!config.enabled) {
    return false;
  }

  const client = sentryClient ?? (Sentry as unknown as SentryLikeClient);
  const safeUser = sanitizeObservabilityUser(context?.userId ? { id: context.userId } : undefined);
  const safeRoute = sanitizeRoutePath(context?.route);

  client.withScope((scope) => {
    scope.setUser(safeUser ?? null);
    if (context?.method) {
      scope.setTag("http.method", context.method.toUpperCase());
    }
    if (safeRoute) {
      scope.setTag("http.route", safeRoute);
    }
    if (typeof context?.statusCode === "number") {
      scope.setTag("http.status_code", String(context.statusCode));
    }
    if (context?.extra) {
      scope.setExtras(sanitizeObservabilityRecord(context.extra));
    }
    client.captureException(error);
  });

  return true;
}

export class SentryApiErrorReporter implements ApiErrorReporter {
  captureException(error: unknown, context?: ApiErrorCaptureContext): void {
    captureApiException(error, context);
  }
}
