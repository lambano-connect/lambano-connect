import { describe, expect, it } from "vitest";
import {
  DEFAULT_POSTHOG_HOST,
  FUNNEL_EVENT_NAMES,
  FUNNEL_EVENTS,
  FunnelEventNameSchema,
  FunnelEventPropertiesSchema,
  isObservabilityEnabled,
  REDACTED_VALUE,
  resolveObservabilityEnvironment,
  sanitizeAnalyticsProperties,
  sanitizeObservabilityHeaders,
  sanitizeObservabilityRecord,
  sanitizeObservabilityUser,
  sanitizeSentryBreadcrumb,
  sanitizeSentryEvent,
  scrubPiiText,
} from "./observability.js";

describe("@lambano/shared — observability contracts & zero-PII scrubber", () => {
  it("expose les 6 événements de l'entonnoir et l'hôte EU PostHog par défaut", () => {
    expect(DEFAULT_POSTHOG_HOST).toBe("https://eu.i.posthog.com");
    expect(FUNNEL_EVENT_NAMES).toEqual([
      "catalog_product_viewed",
      "quote_requested",
      "quote_viewed",
      "quote_accepted",
      "payment_submitted",
      "payment_confirmed",
    ]);
    expect(Object.values(FUNNEL_EVENTS)).toEqual([...FUNNEL_EVENT_NAMES]);

    for (const eventName of FUNNEL_EVENT_NAMES) {
      expect(FunnelEventNameSchema.parse(eventName)).toBe(eventName);
    }
    expect(() => FunnelEventNameSchema.parse("unknown_event")).toThrow();

    const parsedProps = FunnelEventPropertiesSchema.parse({
      productId: "prod_1",
      marketplace: "shein",
      orderId: "ord_1",
      orderNumber: "LMB-2026-0001",
      amountFcfa: 25000,
      currency: "XAF",
      platform: "web",
    });
    expect(parsedProps.productId).toBe("prod_1");
  });

  it("désactive l'observabilité en dev/test ou sans clé et respecte les flags explicites", () => {
    expect(resolveObservabilityEnvironment(undefined, "development")).toBe("development");
    expect(resolveObservabilityEnvironment("prod", "development")).toBe("production");
    expect(resolveObservabilityEnvironment("preview", "production")).toBe("preview");
    expect(resolveObservabilityEnvironment("staging", "production")).toBe("staging");

    expect(
      isObservabilityEnabled({ nodeEnv: "development", dsnOrKey: "https://key@sentry.io/1" }),
    ).toBe(false);
    expect(isObservabilityEnabled({ nodeEnv: "test", dsnOrKey: "https://key@sentry.io/1" })).toBe(
      false,
    );
    expect(isObservabilityEnabled({ nodeEnv: "production", dsnOrKey: "" })).toBe(false);
    expect(isObservabilityEnabled({ nodeEnv: "production", dsnOrKey: "   " })).toBe(false);
    expect(
      isObservabilityEnabled({
        nodeEnv: "production",
        dsnOrKey: "https://key@sentry.io/1",
        explicitFlag: "false",
      }),
    ).toBe(false);
    expect(
      isObservabilityEnabled({
        nodeEnv: "production",
        dsnOrKey: "https://key@sentry.io/1",
        explicitFlag: "0",
      }),
    ).toBe(false);

    expect(
      isObservabilityEnabled({ nodeEnv: "production", dsnOrKey: "https://key@sentry.io/1" }),
    ).toBe(true);
    expect(
      isObservabilityEnabled({
        nodeEnv: "development",
        dsnOrKey: "phc_test_key",
        explicitFlag: "true",
      }),
    ).toBe(true);
  });

  it("conserve uniquement l'identifiant interne utilisateur dans sanitizeObservabilityUser", () => {
    expect(
      sanitizeObservabilityUser({
        id: " usr_123 ",
        email: "grace@example.com",
        phone: "+241062001122",
        name: "Grace Mba",
        username: "grace",
        ip_address: "192.0.2.10",
      }),
    ).toEqual({ id: "usr_123" });

    expect(sanitizeObservabilityUser({ id: "", email: "grace@example.com" })).toBeUndefined();
    expect(sanitizeObservabilityUser(null)).toBeUndefined();
  });

  it("supprime les en-têtes sensibles et masque les PII dans les chaînes", () => {
    const cleanHeaders = sanitizeObservabilityHeaders({
      Authorization: "Bearer super.jwt.token",
      Cookie: "better-auth.session_token=secret",
      "Set-Cookie": "sid=abc",
      "X-Forwarded-For": "203.0.113.5",
      "X-Real-IP": "203.0.113.5",
      "X-Api-Key": "secret-key",
      "Content-Type": "application/json",
      "User-Agent": "LambanoWeb/1.0",
    });

    expect(cleanHeaders).toEqual({
      "Content-Type": "application/json",
      "User-Agent": "LambanoWeb/1.0",
    });

    const scrubbed = scrubPiiText(
      "Erreur pour 241062001122@phone.lambano.internal tel +241 06 20 01 12 2 / 074001122 avec Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c3IifQ.signature123 sur https://r2.example/file?X-Amz-Signature=deadbeef&token=abc123&email=test@example.com le 2026-12-03",
    );

    expect(scrubbed).not.toContain("@phone.lambano.internal");
    expect(scrubbed).not.toContain("+241 06 20 01 12 2");
    expect(scrubbed).not.toContain("074001122");
    expect(scrubbed).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(scrubbed).not.toContain("deadbeef");
    expect(scrubbed).not.toContain("abc123");
    expect(scrubbed).not.toContain("test@example.com");
    expect(scrubbed).toContain("2026-12-03");
  });

  it("nettoie récursivement les objets, propriétés PostHog et événements Sentry", () => {
    const cleanRecord = sanitizeObservabilityRecord({
      orderId: "ord_123",
      orderNumber: "LMB-2026-0001",
      email: "client@example.com",
      payerPhone: "+241062001122",
      recipientName: "Jean Ndong",
      addressDetails: "Quartier Louis, Libreville",
      r2ObjectKey: "orders/ord_123/proof.webp",
      uploadUrl: "https://r2.example/put?X-Amz-Signature=secret",
      nested: {
        transactionReference: "TXN-999",
        note: "Contact 062001122",
      },
    });

    expect(cleanRecord).toEqual({
      orderId: "ord_123",
      orderNumber: "LMB-2026-0001",
      email: REDACTED_VALUE,
      payerPhone: REDACTED_VALUE,
      recipientName: REDACTED_VALUE,
      addressDetails: REDACTED_VALUE,
      r2ObjectKey: REDACTED_VALUE,
      uploadUrl: REDACTED_VALUE,
      nested: {
        transactionReference: REDACTED_VALUE,
        note: "Contact [REDACTED_PHONE]",
      },
    });

    const analyticsProps = sanitizeAnalyticsProperties({
      productId: "prod_42",
      marketplace: "zara",
      amountFcfa: 18500,
      email: "client@example.com",
      phone: "+241062001122",
      clientName: "Alice",
      channel: "web",
    });
    expect(analyticsProps).toEqual({
      productId: "prod_42",
      marketplace: "zara",
      amountFcfa: 18500,
      channel: "web",
    });

    const sanitizedCrumb = sanitizeSentryBreadcrumb({
      message: "POST /payments payer +241062001122",
      data: { phone: "+241062001122", orderId: "ord_1" },
    });
    expect(sanitizedCrumb.message).not.toContain("+241062001122");
    expect(sanitizedCrumb.data).toEqual({ phone: REDACTED_VALUE, orderId: "ord_1" });

    const sanitizedEvent = sanitizeSentryEvent({
      message: "Erreur client client@example.com",
      user: {
        id: "usr_77",
        email: "client@example.com",
        phone: "+241062001122",
        name: "Client Test",
      },
      request: {
        url: "https://api.lambano.test/orders?token=secret123&email=client@example.com",
        method: "POST",
        headers: {
          authorization: "Bearer secret-token",
          cookie: "session=xyz",
          "x-forwarded-for": "198.51.100.1",
          "content-type": "application/json",
        },
        cookies: { session: "xyz" },
        data: {
          payerPhone: "+241062001122",
          orderId: "ord_77",
        },
      },
      extra: {
        proofObjectKey: "proof/123.webp",
        environment: "production",
      },
      tags: {
        release: "1.0.0",
        phone: "+241062001122",
      },
      exception: {
        values: [
          {
            type: "Error",
            value: "Failed for +241062001122 and 241062001122@phone.lambano.internal",
          },
        ],
      },
    });

    const serialized = JSON.stringify(sanitizedEvent);
    expect(serialized).not.toContain("client@example.com");
    expect(serialized).not.toContain("+241062001122");
    expect(serialized).not.toContain("Client Test");
    expect(serialized).not.toContain("secret-token");
    expect(serialized).not.toContain("secret123");
    expect(serialized).not.toContain("198.51.100.1");
    expect(serialized).not.toContain("proof/123.webp");
    expect(sanitizedEvent.user).toEqual({ id: "usr_77" });
    expect(sanitizedEvent.request?.cookies).toBeUndefined();
    expect(sanitizedEvent.request?.headers).toEqual({ "content-type": "application/json" });
    expect(sanitizedEvent.extra?.environment).toBe("production");
  });
});
