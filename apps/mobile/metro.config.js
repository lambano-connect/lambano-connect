const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("node:path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");
const sentryEnabled = ["true", "1", "on"].includes(
  process.env.EXPO_PUBLIC_SENTRY_ENABLED?.trim().toLowerCase() ?? "",
);

const config = sentryEnabled
  ? getSentryExpoConfig(projectRoot, {
      includeWebReplay: false,
      includeWebFeedback: false,
    })
  : getDefaultConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

module.exports = withNativeWind(config, { input: "./global.css" });
