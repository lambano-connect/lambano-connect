import * as Sentry from "@sentry/nextjs";
import { resolveWebServerSentryConfig } from "./lib/observability/sentry-shared";

export async function register() {
  const config = resolveWebServerSentryConfig();
  if (!config.enabled) {
    return;
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
