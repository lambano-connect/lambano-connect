import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@lambano/shared"],
};

const sentryEnabled = ["true", "1", "on"].includes(
  process.env.SENTRY_ENABLED?.trim().toLowerCase() ?? "",
);
const hasSentryAuthToken = Boolean(process.env.SENTRY_AUTH_TOKEN?.trim());

export default sentryEnabled
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG?.trim() || undefined,
      project: process.env.SENTRY_PROJECT?.trim() || undefined,
      authToken: process.env.SENTRY_AUTH_TOKEN?.trim() || undefined,
      silent: !hasSentryAuthToken,
      sourcemaps: {
        disable: !hasSentryAuthToken,
      },
      telemetry: false,
    })
  : nextConfig;
