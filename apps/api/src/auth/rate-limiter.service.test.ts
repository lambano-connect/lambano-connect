import { describe, expect, it, vi } from "vitest";
import {
  InMemoryRateLimitStore,
  LOGIN_BLOCK_DURATION_SECONDS,
  LoginRateLimiterService,
  MAX_CONSECUTIVE_LOGIN_FAILURES,
  type RateLimitStore,
  UpstashRestRateLimitStore,
} from "./rate-limiter.service.js";

describe("LoginRateLimiterService & stores (#6)", () => {
  it("bloque après 10 échecs consécutifs, réinitialise sur succès et expire après la fenêtre", async () => {
    let now = 1_700_000_000_000;
    const store = new InMemoryRateLimitStore(() => now);
    const limiter = new LoginRateLimiterService(store);

    for (let i = 1; i < MAX_CONSECUTIVE_LOGIN_FAILURES; i += 1) {
      const status = await limiter.recordFailure("client@lambano.ga", "10.0.0.1");
      expect(status.allowed).toBe(true);
      expect(status.failures).toBe(i);
      expect(status.remainingAttempts).toBe(MAX_CONSECUTIVE_LOGIN_FAILURES - i);
    }

    const tenth = await limiter.recordFailure("client@lambano.ga", "10.0.0.1");
    expect(tenth.allowed).toBe(false);
    expect(tenth.failures).toBe(10);
    expect(tenth.remainingAttempts).toBe(0);
    expect(tenth.retryAfterSeconds).toBe(LOGIN_BLOCK_DURATION_SECONDS);

    const blockedCheck = await limiter.checkAllowed(" CLIENT@LAMBANO.GA ", "10.0.0.1");
    expect(blockedCheck.allowed).toBe(false);
    expect(blockedCheck.retryAfterSeconds).toBeGreaterThan(0);

    // Expiration après 15 minutes
    now += (LOGIN_BLOCK_DURATION_SECONDS + 1) * 1000;
    const afterExpiry = await limiter.checkAllowed("client@lambano.ga", "10.0.0.1");
    expect(afterExpiry.allowed).toBe(true);
    expect(afterExpiry.failures).toBe(0);

    // Réinitialisation explicite après connexion réussie
    await limiter.recordFailure("client@lambano.ga", "10.0.0.1");
    await limiter.recordFailure("client@lambano.ga", "10.0.0.1");
    await limiter.reset("client@lambano.ga", "10.0.0.1");
    const afterReset = await limiter.checkAllowed("client@lambano.ga", "10.0.0.1");
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.failures).toBe(0);
  });

  it("envoie les commandes pipeline attendues vers Upstash REST via fetch", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 3 }, { result: 1 }, { result: 890 }]), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: "10" }, { result: 450 }]), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ result: 1 }]), {
          status: 200,
        }),
      );

    const store = new UpstashRestRateLimitStore(
      "https://example.upstash.io/",
      "secret-token",
      fetchMock,
    );

    const inc = await store.incrementFailure("lambano:auth:login-fail:email:a@b.ga", 900);
    expect(inc).toEqual({ count: 3, ttlSeconds: 890 });

    const status = await store.getFailureStatus("lambano:auth:login-fail:email:a@b.ga");
    expect(status).toEqual({ count: 10, ttlSeconds: 450 });

    await store.reset("lambano:auth:login-fail:email:a@b.ga");

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://example.upstash.io/pipeline");
    expect((init?.headers as Record<string, string>)?.Authorization).toBe("Bearer secret-token");
    expect(JSON.parse(String(init?.body))).toEqual([
      ["INCR", "lambano:auth:login-fail:email:a@b.ga"],
      ["EXPIRE", "lambano:auth:login-fail:email:a@b.ga", 900],
      ["TTL", "lambano:auth:login-fail:email:a@b.ga"],
    ]);
  });

  it("bascule en repli mémoire si le store externe échoue", async () => {
    const failingStore: RateLimitStore = {
      incrementFailure: vi.fn().mockRejectedValue(new Error("Redis unreachable")),
      getFailureStatus: vi.fn().mockRejectedValue(new Error("Redis unreachable")),
      reset: vi.fn().mockRejectedValue(new Error("Redis unreachable")),
    };

    const limiter = new LoginRateLimiterService(failingStore);
    const first = await limiter.recordFailure("user@lambano.ga");
    expect(first.allowed).toBe(true);
    expect(first.failures).toBe(1);

    const checked = await limiter.checkAllowed("user@lambano.ga");
    expect(checked.failures).toBe(1);
    await limiter.reset("user@lambano.ga");
    expect((await limiter.checkAllowed("user@lambano.ga")).failures).toBe(0);
  });
});
