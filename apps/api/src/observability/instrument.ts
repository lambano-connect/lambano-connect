import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { initApiSentry } from "./sentry.js";

for (const envPath of [".env", "../../.env"]) {
  const resolvedEnvPath = resolve(process.cwd(), envPath);
  if (existsSync(resolvedEnvPath)) {
    process.loadEnvFile(resolvedEnvPath);
  }
}

initApiSentry();
