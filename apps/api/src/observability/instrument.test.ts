import { beforeEach, describe, expect, it, vi } from "vitest";

const instrumentMocks = vi.hoisted(() => {
  const calls: string[] = [];
  return {
    calls,
    config: vi.fn(() => calls.push("dotenv")),
    initApiSentry: vi.fn(() => calls.push("sentry")),
  };
});

vi.mock("dotenv", () => ({ config: instrumentMocks.config }));
vi.mock("./sentry.js", () => ({ initApiSentry: instrumentMocks.initApiSentry }));

describe("API observability instrumentation", () => {
  beforeEach(() => {
    instrumentMocks.calls.length = 0;
    vi.resetModules();
  });

  it("loads the API env files before initializing Sentry", async () => {
    await import("./instrument.js");

    expect(instrumentMocks.config).toHaveBeenCalledWith({
      path: [".env", "../../.env"],
    });
    expect(instrumentMocks.calls).toEqual(["dotenv", "sentry"]);
  });
});
