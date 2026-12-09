import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "react-native": path.resolve(__dirname, "./src/test/mocks/react-native.tsx"),
      "react-native-safe-area-context": path.resolve(
        __dirname,
        "./src/test/mocks/react-native-safe-area-context.tsx",
      ),
      "expo-localization": path.resolve(__dirname, "./src/test/mocks/expo-localization.ts"),
      "expo-router": path.resolve(__dirname, "./src/test/mocks/expo-router.tsx"),
      "expo-localization": path.resolve(__dirname, "./src/test/mocks/expo-localization.ts"),
      "expo-secure-store": path.resolve(__dirname, "./src/test/mocks/expo-secure-store.ts"),
      "expo-status-bar": path.resolve(__dirname, "./src/test/mocks/expo-status-bar.tsx"),
      "@rn-primitives/slot": path.resolve(__dirname, "./src/test/mocks/rn-primitives-slot.tsx"),
      "@sentry/react-native": path.resolve(__dirname, "./src/test/mocks/sentry-react-native.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
