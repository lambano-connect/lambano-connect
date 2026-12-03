import * as Sentry from "@sentry/nextjs";
import {
  initWebSentryIfEnabled,
  resolveWebServerSentryConfig,
} from "./lib/observability/sentry-shared";

initWebSentryIfEnabled(Sentry, resolveWebServerSentryConfig());
