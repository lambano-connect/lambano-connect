import { FUNNEL_EVENT_NAMES } from "@lambano/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getOrCreateMobileDistinctId,
  identifyMobileUser,
  POSTHOG_DISTINCT_ID_STORAGE_KEY,
  resetMobilePostHogStateForTesting,
  resetMobileUser,
  resolveMobilePostHogConfig,
  trackCatalogProductViewed,
  trackMobileFunnelEvent,
  trackPaymentConfirmed,
  trackPaymentSubmitted,
  trackQuoteAccepted,
  trackQuoteRequested,
  trackQuoteViewed,
} from "@/lib/observability/posthog-mobile";
import {
  captureMobileException,
  initMobileSentry,
  type MobileSentryClientLike,
  resetMobileSentryStateForTesting,
  resolveMobileSentryConfig,
} from "@/lib/observability/sentry-mobile";
import type { TokenStorageAdapter } from "@/lib/secure-storage";

function createMemoryStorageAdapter(): TokenStorageAdapter {
  const store = new Map<string, string>();
  return {
    async getItem(key) {
      return store.get(key) ?? null;
    },
    async setItem(key, value) {
      store.set(key, value);
    },
    async deleteItem(key) {
      store.delete(key);
    },
  };
}

describe("@lambano/mobile — Sentry & PostHog observability", () => {
  beforeEach(() => {
    resetMobileSentryStateForTesting();
    resetMobilePostHogStateForTesting();
  });

  it("désactive Sentry en dev/test ou sans DSN et scrubbe les PII via beforeSend", () => {
    expect(
      resolveMobileSentryConfig({
        nodeEnv: "development",
        dsn: "https://public@sentry.io/1",
      }).enabled,
    ).toBe(false);
    expect(
      resolveMobileSentryConfig({
        nodeEnv: "production",
        dsn: "",
      }).enabled,
    ).toBe(false);

    const initSpy = vi.fn();
    const sentryMock: MobileSentryClientLike = {
      init: initSpy,
      setUser: vi.fn(),
      withScope: vi.fn(),
      captureException: vi.fn(),
      wrap: (c) => c,
    };

    const devInit = initMobileSentry(
      { nodeEnv: "test", dsn: "https://public@sentry.io/1" },
      sentryMock,
    );
    expect(devInit.initialized).toBe(false);
    expect(initSpy).not.toHaveBeenCalled();

    const prodInit = initMobileSentry(
      {
        nodeEnv: "production",
        dsn: "https://public@sentry.io/1",
        environment: "preview",
        release: "mobile@1.0.0",
        sentryEnabled: "true",
      },
      sentryMock,
    );
    expect(prodInit.initialized).toBe(true);
    expect(initSpy).toHaveBeenCalledTimes(1);

    const initOpts = initSpy.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(initOpts.sendDefaultPii).toBe(false);
    expect(initOpts.environment).toBe("preview");
    expect(initOpts.release).toBe("mobile@1.0.0");

    const beforeSend = initOpts.beforeSend as (
      event: Record<string, unknown>,
    ) => Record<string, unknown>;
    const scrubbed = beforeSend({
      user: {
        id: "usr_mob_1",
        email: "grace@example.com",
        phone: "+241062001122",
        name: "Grace Mba",
      },
      request: {
        headers: {
          authorization: "Bearer secret-jwt",
          cookie: "sid=xyz",
        },
      },
      extra: {
        payerPhone: "062001122",
        orderId: "ord_1",
      },
    });

    const serialized = JSON.stringify(scrubbed);
    expect(serialized).not.toContain("grace@example.com");
    expect(serialized).not.toContain("+241062001122");
    expect(serialized).not.toContain("062001122");
    expect(serialized).not.toContain("secret-jwt");
    expect(scrubbed.user).toEqual({ id: "usr_mob_1" });
  });

  it("can disable Sentry without disabling PostHog", () => {
    const sentryConfig = resolveMobileSentryConfig({
      nodeEnv: "production",
      dsn: "https://public@sentry.io/1",
      explicitFlag: "true",
      sentryEnabled: "false",
    });

    expect(sentryConfig.enabled).toBe(false);
    expect(
      resolveMobilePostHogConfig({
        nodeEnv: "production",
        key: "phc_test",
        explicitFlag: "true",
      }).enabled,
    ).toBe(true);
  });

  it("only enables Sentry for explicit affirmative flags", () => {
    for (const sentryEnabled of ["", " ", "unexpected"]) {
      expect(
        resolveMobileSentryConfig({
          nodeEnv: "production",
          dsn: "https://public@sentry.io/1",
          sentryEnabled,
        }).enabled,
      ).toBe(false);
    }

    for (const sentryEnabled of ["true", "1", "on"]) {
      expect(
        resolveMobileSentryConfig({
          nodeEnv: "production",
          dsn: "https://public@sentry.io/1",
          sentryEnabled,
        }).enabled,
      ).toBe(true);
    }
  });

  it("laisse PostHog mobile strictement inactif (0 appels fetch) en dev/test ou sans clé", async () => {
    const fetchSpy = vi.fn();
    const storage = createMemoryStorageAdapter();

    expect(resolveMobilePostHogConfig({ nodeEnv: "development", key: "phc_test" }).enabled).toBe(
      false,
    );
    expect(resolveMobilePostHogConfig({ nodeEnv: "production", key: "" }).enabled).toBe(false);

    const sentDev = await trackCatalogProductViewed(
      { productId: "prod_1", marketplace: "shein" },
      {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        storageAdapter: storage,
        env: { nodeEnv: "development", key: "phc_test" },
      },
    );
    expect(sentDev).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    const sentNoKey = await trackQuoteRequested(
      { channel: "whatsapp" },
      {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        storageAdapter: storage,
        env: { nodeEnv: "production", key: "" },
      },
    );
    expect(sentNoKey).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("émet les 6 événements PostHog vers EU, persiste distinct_id et ne transmet aucune PII", async () => {
    const capturedBodies: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fetchSpy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedBodies.push({
        url: String(input),
        body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      });
      return new Response(JSON.stringify({ status: 1 }), { status: 200 });
    });

    const storage = createMemoryStorageAdapter();
    const sentryUserCalls: Array<{ id: string } | null> = [];
    const sentryMock: MobileSentryClientLike = {
      init: vi.fn(),
      setUser: (u) => {
        sentryUserCalls.push(u);
      },
      withScope: (cb) => {
        cb({
          setUser: (u) => sentryUserCalls.push(u),
          setExtras: () => {},
        });
      },
      captureException: vi.fn(),
      wrap: (c) => c,
    };

    const anonId = await getOrCreateMobileDistinctId(storage);
    expect(anonId).toMatch(/^anon_/);
    expect(await storage.getItem(POSTHOG_DISTINCT_ID_STORAGE_KEY)).toBe(anonId);

    const prodEnv = {
      nodeEnv: "production",
      key: "phc_mobile_123",
      environment: "production",
      release: "mobile@1.0.0",
    };

    process.env.EXPO_PUBLIC_SENTRY_DSN = "https://public@sentry.io/1";
    process.env.EXPO_PUBLIC_OBSERVABILITY_ENABLED = "true";
    try {
      const deps = {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        storageAdapter: storage,
        sentryClient: sentryMock,
        env: { ...prodEnv, explicitFlag: "true" },
      };

      expect(await identifyMobileUser("usr_mob_42", deps)).toBe(true);
      expect(sentryUserCalls[0]).toEqual({ id: "usr_mob_42" });

      await trackCatalogProductViewed(
        { productId: "p1", marketplace: "shein", email: "bad@example.com" },
        deps,
      );
      await trackQuoteRequested(
        { productId: "p1", channel: "whatsapp", phone: "+241062001122" },
        deps,
      );
      await trackQuoteViewed({ orderId: "ord_1", orderNumber: "LMB-2026-0001" }, deps);
      await trackQuoteAccepted({ orderId: "ord_1", amountFcfa: 24500 }, deps);
      await trackPaymentSubmitted(
        { orderId: "ord_1", paymentMethod: "AIRTEL_MONEY", r2ObjectKey: "proof/1.webp" },
        deps,
      );
      await trackPaymentConfirmed({ orderId: "ord_1", amountFcfa: 24500 }, deps);

      // 1 $identify + 6 funnel events = 7 HTTP calls
      expect(capturedBodies).toHaveLength(7);
      expect(capturedBodies[0]?.url).toBe("https://eu.i.posthog.com/capture/");
      expect(capturedBodies[0]?.body.event).toBe("$identify");
      expect(capturedBodies[0]?.body.distinct_id).toBe("usr_mob_42");

      const funnelEvents = capturedBodies.slice(1).map((entry) => entry.body.event);
      expect(funnelEvents).toEqual([...FUNNEL_EVENT_NAMES]);

      const serialized = JSON.stringify(capturedBodies);
      expect(serialized).not.toContain("bad@example.com");
      expect(serialized).not.toContain("+241062001122");
      expect(serialized).not.toContain("proof/1.webp");

      captureMobileException(
        new Error("Mobile crash"),
        { userId: "usr_mob_42", extra: { phone: "+241062001122", screen: "detail" } },
        { nodeEnv: "production", dsn: "https://public@sentry.io/1", explicitFlag: "true" },
        sentryMock,
      );
      expect(sentryMock.captureException).toHaveBeenCalledTimes(1);

      await resetMobileUser(deps);
      expect(sentryUserCalls.at(-1)).toBeNull();
      expect(await storage.getItem(POSTHOG_DISTINCT_ID_STORAGE_KEY)).toBeNull();
    } finally {
      delete process.env.EXPO_PUBLIC_SENTRY_DSN;
      delete process.env.EXPO_PUBLIC_OBSERVABILITY_ENABLED;
    }
  });

  it("relie un distinct_id anonyme persisté lors d'un démarrage à froid et ignore un événement invalide si désactivé", async () => {
    const capturedBodies: Array<Record<string, unknown>> = [];
    const fetchSpy = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedBodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
      return new Response(JSON.stringify({ status: 1 }), { status: 200 });
    });

    const storage = createMemoryStorageAdapter();
    await storage.setItem(POSTHOG_DISTINCT_ID_STORAGE_KEY, "anon_persisted_123");

    const disabledResult = await trackMobileFunnelEvent(
      "invalid_event_name" as unknown as (typeof FUNNEL_EVENT_NAMES)[number],
      { productId: "p1" },
      {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        storageAdapter: storage,
        env: { nodeEnv: "development", key: "" },
      },
    );
    expect(disabledResult).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    const prodEnv = {
      nodeEnv: "production",
      key: "phc_mobile_123",
      environment: "production",
      release: "mobile@1.0.0",
      explicitFlag: "true",
    };

    expect(
      await identifyMobileUser("usr_cold_start_42", {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        storageAdapter: storage,
        env: prodEnv,
      }),
    ).toBe(true);

    expect(capturedBodies).toHaveLength(1);
    expect(capturedBodies[0]?.event).toBe("$identify");
    expect(capturedBodies[0]?.distinct_id).toBe("usr_cold_start_42");
    expect(capturedBodies[0]?.properties).toEqual(
      expect.objectContaining({
        $anon_distinct_id: "anon_persisted_123",
      }),
    );

    await trackCatalogProductViewed(
      {
        productId: "p1",
        payer_name: "Marc Obiang",
        proof_url: "https://r2.ga/proof.webp",
        client_ip: "197.214.1.2",
      },
      {
        fetchImpl: fetchSpy as unknown as typeof fetch,
        storageAdapter: storage,
        env: prodEnv,
      },
    );
    const serialized = JSON.stringify(capturedBodies);
    expect(serialized).not.toContain("Marc Obiang");
    expect(serialized).not.toContain("https://r2.ga/proof.webp");
    expect(serialized).not.toContain("197.214.1.2");
  });
});
