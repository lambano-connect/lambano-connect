import * as Sentry from "@sentry/nextjs";
import {
  initWebSentryIfEnabled,
  resolveWebClientSentryConfig,
} from "./lib/observability/sentry-shared";

initWebSentryIfEnabled(Sentry, resolveWebClientSentryConfig());

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
