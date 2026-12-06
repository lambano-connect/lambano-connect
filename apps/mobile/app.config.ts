import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const sentryOrg = process.env.SENTRY_ORG?.trim();
  const sentryProject = process.env.SENTRY_PROJECT?.trim();
  const sentryUrl = process.env.SENTRY_URL?.trim() || "https://sentry.io/";
  const sentryEnabled = ["true", "1", "on"].includes(
    process.env.EXPO_PUBLIC_SENTRY_ENABLED?.trim().toLowerCase() ?? "",
  );

  if (!process.env.SENTRY_AUTH_TOKEN?.trim() && !process.env.SENTRY_DISABLE_AUTO_UPLOAD) {
    process.env.SENTRY_DISABLE_AUTO_UPLOAD = "true";
  }

  const basePlugins = config.plugins ?? ["expo-router", "expo-secure-store"];
  const plugins: NonNullable<ExpoConfig["plugins"]> = [...basePlugins];
  if (sentryEnabled && sentryOrg && sentryProject) {
    plugins.push([
      "@sentry/react-native/expo",
      {
        organization: sentryOrg,
        project: sentryProject,
        url: sentryUrl,
      },
    ]);
  }

  return {
    ...config,
    name: config.name ?? "Lambano Connect",
    slug: config.slug ?? "lambano-connect",
    plugins,
  };
};
