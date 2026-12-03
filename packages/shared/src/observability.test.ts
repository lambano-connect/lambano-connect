import { describe, expect, it } from "vitest";
import {
  DEFAULT_POSTHOG_HOST,
  FUNNEL_EVENT_NAMES,
  FUNNEL_EVENTS,
  FunnelEventNameSchema,
  FunnelEventPropertiesSchema,
  isObservabilityEnabled,
  isSensitiveObservabilityKey,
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

  it("détecte les clés PII/preuves/IP/session par tokenisation sans faux positifs sur les clés télémétriques", () => {
    const sensitiveKeys = [
      "payer_name",
      "customer_name",
      "buyer_name",
      "sender_name",
      "recipient_name",
      "client_name",
      "user_name",
      "full_name",
      "first_name",
      "last_name",
      "proof_url",
      "proof_key",
      "proof_object_key",
      "r2_object_key",
      "signed_url",
      "presigned_url",
      "client_ip",
      "user_ip",
      "remote_ip",
      "source_ip",
      "real_ip",
      "auth_token",
      "x_session_id",
      "payerName",
      "proofUrl",
      "clientIp",
    ];
    for (const key of sensitiveKeys) {
      expect(isSensitiveObservabilityKey(key), `expected sensitive key: ${key}`).toBe(true);
    }

    const safeKeys = [
      "productId",
      "orderId",
      "orderNumber",
      "quoteId",
      "marketplace",
      "category",
      "categorySlug",
      "serviceType",
      "receptionMode",
      "paymentMethod",
      "amountFcfa",
      "amountEurCents",
      "currency",
      "platform",
      "channel",
      "source",
      "statusCode",
      "method",
      "route",
      "environment",
      "release",
      "userId",
      "id",
      "distinctId",
      "$current_url",
      "$pathname",
      "$anon_distinct_id",
    ];
    for (const key of safeKeys) {
      expect(isSensitiveObservabilityKey(key), `unexpected false positive for: ${key}`).toBe(false);
    }

    const cleanRecord = sanitizeObservabilityRecord({
      productId: "prod_1",
      orderId: "ord_1",
      payer_name: "Marc Obiang",
      customer_name: "Paul Nguema",
      proof_url: "https://r2.ga/proof.webp",
      client_ip: "197.214.1.2",
      auth_token: "secret_tok",
      x_session_id: "sess_1",
    });
    expect(cleanRecord).toEqual({
      productId: "prod_1",
      orderId: "ord_1",
      payer_name: REDACTED_VALUE,
      customer_name: REDACTED_VALUE,
      proof_url: REDACTED_VALUE,
      client_ip: REDACTED_VALUE,
      auth_token: REDACTED_VALUE,
      x_session_id: REDACTED_VALUE,
    });

    const cleanAnalytics = sanitizeAnalyticsProperties({
      productId: "prod_1",
      $pathname: "/boutique/prod_1",
      $current_url: "https://lambano.ga/boutique/prod_1",
      payer_name: "Marc Obiang",
      proof_url: "https://r2.ga/proof.webp",
      client_ip: "197.214.1.2",
    });
    expect(cleanAnalytics).toEqual({
      productId: "prod_1",
      $pathname: "/boutique/prod_1",
      $current_url: "https://lambano.ga/boutique/prod_1",
    });
  });

  it("supprime les en-têtes proxy/IP/session/CSRF et masque URL encodées, paramètres préfixés et 02 Gabon", () => {
    const cleanHeaders = sanitizeObservabilityHeaders({
      "CF-Connecting-IP": "197.214.1.2",
      "True-Client-IP": "197.214.1.3",
      "X-Client-IP": "197.214.1.4",
      Forwarded: "for=197.214.1.5;proto=https",
      "X-Session-Id": "sess_secret_123",
      "X-Forwarded-Host": "evil.example.com",
      "X-Original-Forwarded-For": "197.214.1.6",
      "X-Auth-Token": "auth_secret",
      "X-CSRF-Token": "csrf_secret",
      "Proxy-Authorization": "Basic abc",
      Via: "1.1 proxy.internal",
      Accept: "application/json",
    });
    expect(cleanHeaders).toEqual({ Accept: "application/json" });

    const scrubbedQuery = scrubPiiText(
      "https://api.lambano.ga/cb?user_email=alice@example.com&payer_phone=+24106123456&auth_token=supersecret999&r2_object_key=orders/1/proof.webp&proof_url=https://r2.ga/p.webp&client_ip=197.214.1.2&session_id=sess_99&X-Amz-Credential=AKIA123",
    );
    expect(scrubbedQuery).toBe(
      `https://api.lambano.ga/cb?user_email=${REDACTED_VALUE}&payer_phone=${REDACTED_VALUE}&auth_token=${REDACTED_VALUE}&r2_object_key=${REDACTED_VALUE}&proof_url=${REDACTED_VALUE}&client_ip=${REDACTED_VALUE}&session_id=${REDACTED_VALUE}&X-Amz-Credential=${REDACTED_VALUE}`,
    );

    const scrubbedEncodedQuery = scrubPiiText(
      "https://api.lambano.ga/cb?user_email=alice%40example.com&identifier=%2B24106123456&page=2",
    );
    expect(scrubbedEncodedQuery).toBe(
      `https://api.lambano.ga/cb?user_email=${REDACTED_VALUE}&identifier=[REDACTED_PHONE]&page=2`,
    );

    const scrubbedEncodedPath = scrubPiiText(
      "https://api.lambano.ga/users/alice%40example.com/phone/%2B24106123456/fr/%2B33%206%2012%2034%2056%2078",
    );
    expect(scrubbedEncodedPath).toBe(
      "https://api.lambano.ga/users/[REDACTED_EMAIL]/phone/[REDACTED_PHONE]/fr/[REDACTED_PHONE]",
    );

    const scrubbedGabon02 = scrubPiiText("Tel 02 12 34 56 Port-Gentil / 02123456");
    expect(scrubbedGabon02).toBe("Tel [REDACTED_PHONE] Port-Gentil / [REDACTED_PHONE]");

    const scrubbedBare241 = scrubPiiText("contact 241062001122 robe 241 62 00 11 22");
    expect(scrubbedBare241).toBe("contact [REDACTED_PHONE] robe [REDACTED_PHONE]");
    expect(scrubbedBare241).not.toContain("241062001122");

    const scrubbedSlashPhone = scrubPiiText("contact 06/20/01/12/2 robe 06%2F20%2F01%2F12%2F2");
    expect(scrubbedSlashPhone).toBe("contact [REDACTED_PHONE] robe [REDACTED_PHONE]");
    expect(scrubbedSlashPhone).not.toContain("06/20/01/12/2");

    const safeText = scrubPiiText("Commande LAM-2026-0001 robe 380g budget 24100 FCFA 2026-12-03");
    expect(safeText).toBe("Commande LAM-2026-0001 robe 380g budget 24100 FCFA 2026-12-03");
  });

  it("supprime server_name et nettoie stacktrace.frames dans exception et threads", () => {
    const sanitized = sanitizeSentryEvent({
      server_name: "prod-hostname-01.internal",
      exception: {
        values: [
          {
            type: "Error",
            value: "Boom",
            stacktrace: {
              frames: [
                {
                  filename: "/app/src/orders.ts?token=secret123",
                  abs_path: "https://lambano.ga/pay?email=alice@example.com&user_ip=1.2.3.4",
                  module: "orders.ts?token=secret123",
                  vars: {
                    payer_name: "Alice",
                    payerPhone: "+24106123456",
                    orderId: "ord_1",
                  },
                },
              ],
            },
          },
        ],
      },
      threads: {
        values: [
          {
            name: "worker alice@example.com",
            stacktrace: {
              frames: [
                {
                  filename: "/app/users/alice%40example.com/worker.ts",
                  abs_path: "https://api.lambano.ga/cb?auth_token=tok123",
                  vars: { client_ip: "197.214.1.2", orderId: "ord_2" },
                },
              ],
            },
          },
        ],
      },
    });

    expect(sanitized.server_name).toBeUndefined();
    const excFrame = sanitized.exception?.values?.[0]?.stacktrace?.frames?.[0];
    expect(excFrame?.filename).toBe(`/app/src/orders.ts?token=${REDACTED_VALUE}`);
    expect(excFrame?.module).toBe(`orders.ts?token=${REDACTED_VALUE}`);
    expect(excFrame?.abs_path).toBe(
      `https://lambano.ga/pay?email=${REDACTED_VALUE}&user_ip=${REDACTED_VALUE}`,
    );
    expect(excFrame?.vars).toEqual({
      payer_name: REDACTED_VALUE,
      payerPhone: REDACTED_VALUE,
      orderId: "ord_1",
    });

    const thread = sanitized.threads?.values?.[0];
    expect(thread?.name).toBe("worker [REDACTED_EMAIL]");
    const threadFrame = thread?.stacktrace?.frames?.[0];
    expect(threadFrame?.filename).toBe("/app/users/[REDACTED_EMAIL]/worker.ts");
    expect(threadFrame?.abs_path).toBe(`https://api.lambano.ga/cb?auth_token=${REDACTED_VALUE}`);
    expect(threadFrame?.vars).toEqual({ client_ip: REDACTED_VALUE, orderId: "ord_2" });
  });
});
