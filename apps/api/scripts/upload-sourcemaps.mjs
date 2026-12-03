import { spawnSync } from "node:child_process";

const authToken = process.env.SENTRY_AUTH_TOKEN?.trim();
const org = process.env.SENTRY_ORG?.trim();
const project = process.env.SENTRY_PROJECT?.trim();
const release = process.env.SENTRY_RELEASE?.trim();

if (!authToken || !org || !project) {
  console.log(
    "[sentry] Source map upload skipped: SENTRY_AUTH_TOKEN, SENTRY_ORG, or SENTRY_PROJECT not set.",
  );
  process.exit(0);
}

const inject = spawnSync("pnpm", ["exec", "sentry-cli", "sourcemaps", "inject", "dist"], {
  stdio: "inherit",
});
if (inject.status !== 0) {
  process.exit(inject.status ?? 1);
}

const uploadArgs = [
  "exec",
  "sentry-cli",
  "sourcemaps",
  "upload",
  "--org",
  org,
  "--project",
  project,
];
if (release) {
  uploadArgs.push("--release", release);
}
uploadArgs.push("dist");

const upload = spawnSync("pnpm", uploadArgs, { stdio: "inherit" });
process.exit(upload.status ?? 1);
