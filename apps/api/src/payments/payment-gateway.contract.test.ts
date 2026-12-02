import crypto from "node:crypto";
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { ManualPaymentGateway } from "./manual-payment.gateway.js";
import { MockPaymentGateway } from "./mock-payment.gateway.js";
import { createPaymentGateway, resolvePaymentGatewayConfig } from "./payment-gateway.factory.js";
import { PaymentGatewayConfigError } from "./payment-gateway.interface.js";

function signPayload(secret: string, body: string): string {
  return `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;
}

describe("PaymentGateway Contract Suite (Mock & Manual + Env Factory, #11)", () => {
  it("MockPaymentGateway couvre les scénarios success, failure et timeout", async () => {
    const successGateway = new MockPaymentGateway({ defaultScenario: "success" });
    const ok = await successGateway.initiate({
      amountFcfa: 45_000,
      method: "airtel",
      msisdn: "+24107000011",
      reference: "LAM-2026-0001",
    });
    expect(ok.gateway).toBe("MOCK");
    expect(ok.status).toBe("succeeded");
    expect(ok.requiresManualConfirmation).toBe(false);
    expect((await successGateway.getStatus(ok.gatewayTransactionId)).status).toBe("succeeded");

    const failureGateway = new MockPaymentGateway({ defaultScenario: "failure" });
    const failed = await failureGateway.initiate({
      amountFcfa: 45_000,
      method: "mobicash",
      msisdn: "+24106000011",
      reference: "LAM-2026-0002",
    });
    expect(failed.status).toBe("failed");
    expect(failed.failureReason).toBeTruthy();
    expect((await failureGateway.getStatus(failed.gatewayTransactionId)).status).toBe("failed");

    const timeoutGateway = new MockPaymentGateway({ defaultScenario: "timeout" });
    const timedOut = await timeoutGateway.initiate({
      amountFcfa: 45_000,
      method: "airtel",
      msisdn: "+24107000012",
      reference: "LAM-2026-0003",
    });
    expect(timedOut.status).toBe("timeout");
    expect(timedOut.failureReason).toBeTruthy();
    expect((await timeoutGateway.getStatus(timedOut.gatewayTransactionId)).status).toBe("timeout");

    // Overrides déterministes par requête
    const forcedFail = await successGateway.initiate({
      amountFcfa: 12_000,
      method: "airtel",
      msisdn: "+24107000000",
      reference: "REF-100",
    });
    expect(forcedFail.status).toBe("failed");

    const forcedTimeout = await successGateway.initiate({
      amountFcfa: 12_000,
      method: "mobicash",
      msisdn: "+24106009999",
      reference: "REF-101",
    });
    expect(forcedTimeout.status).toBe("timeout");

    await expect(successGateway.getStatus("mock_tx_unknown")).rejects.toThrow(NotFoundException);
  });

  it("MockPaymentGateway.verifyWebhook vérifie la signature HMAC-SHA256 sur rawBody", async () => {
    const secret = "super-secret-webhook-key-32-chars";
    const gateway = new MockPaymentGateway({ webhookSecret: secret });

    const payloadObj = {
      eventId: "evt_001",
      gatewayTransactionId: "mock_tx_123",
      reference: "LAM-2026-0010",
      status: "succeeded",
      amountFcfa: 32_500,
    };
    const rawBody = Buffer.from(JSON.stringify(payloadObj), "utf8");
    const validSignature = signPayload(secret, rawBody.toString("utf8"));

    const verified = await gateway.verifyWebhook({
      headers: { "x-lambano-signature": validSignature },
      rawBody,
      body: payloadObj,
    });
    expect(verified).toMatchObject({
      valid: true,
      gateway: "MOCK",
      eventId: "evt_001",
      reference: "LAM-2026-0010",
      status: "succeeded",
      amountFcfa: 32_500,
    });

    // Signature invalide
    const invalidSig = await gateway.verifyWebhook({
      headers: { "x-lambano-signature": `sha256=${"0".repeat(64)}` },
      rawBody,
      body: payloadObj,
    });
    expect(invalidSig.valid).toBe(false);

    // Corps altéré après signature
    const tampered = await gateway.verifyWebhook({
      headers: { "x-lambano-signature": validSignature },
      rawBody: Buffer.from(JSON.stringify({ ...payloadObj, amountFcfa: 100 }), "utf8"),
      body: { ...payloadObj, amountFcfa: 100 },
    });
    expect(tampered.valid).toBe(false);

    // En-tête manquant
    const missingHeader = await gateway.verifyWebhook({
      headers: {},
      rawBody,
      body: payloadObj,
    });
    expect(missingHeader.valid).toBe(false);
  });

  it("ManualPaymentGateway exige tx reference + preuve R2, reste pending_verification et respecte le feature flag", async () => {
    const enabledGateway = new ManualPaymentGateway(true);

    await expect(
      enabledGateway.initiate({
        amountFcfa: 25_000,
        method: "airtel",
        msisdn: "+24107000001",
        reference: "AM-2026-555",
      }),
    ).rejects.toThrow(BadRequestException);

    const initiated = await enabledGateway.initiate({
      amountFcfa: 25_000,
      method: "airtel",
      msisdn: "+24107000001",
      reference: "AM-2026-555",
      proofObjectKey: "payment-proofs/ord_1/proof.webp",
    });
    expect(initiated.gateway).toBe("MANUAL");
    expect(initiated.status).toBe("pending_verification");
    expect(initiated.requiresManualConfirmation).toBe(true);
    expect((await enabledGateway.getStatus(initiated.gatewayTransactionId)).status).toBe(
      "pending_verification",
    );

    enabledGateway.markConfirmed(initiated.gatewayTransactionId);
    expect((await enabledGateway.getStatus(initiated.gatewayTransactionId)).status).toBe(
      "succeeded",
    );

    const webhookRes = await enabledGateway.verifyWebhook({ headers: {}, body: {} });
    expect(webhookRes.valid).toBe(false);

    const disabledGateway = new ManualPaymentGateway(false);
    await expect(
      disabledGateway.initiate({
        amountFcfa: 25_000,
        method: "mobicash",
        msisdn: "+24106000001",
        reference: "MC-2026-555",
        proofObjectKey: "payment-proofs/ord_1/proof.webp",
      }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it("resolvePaymentGatewayConfig sélectionne la passerelle via env et échoue de façon sûre en production", () => {
    const defaultCfg = resolvePaymentGatewayConfig({});
    expect(defaultCfg.gatewayName).toBe("manual");
    expect(defaultCfg.manualPaymentEnabled).toBe(true);
    expect(createPaymentGateway(defaultCfg).name).toBe("manual");

    const mockCfg = resolvePaymentGatewayConfig({
      PAYMENT_GATEWAY: "mock",
      MANUAL_PAYMENT_ENABLED: "false",
      MOCK_PAYMENT_SCENARIO: "timeout",
      PAYMENT_WEBHOOK_SECRET: "ci-webhook-secret",
    });
    expect(mockCfg.gatewayName).toBe("mock");
    expect(mockCfg.manualPaymentEnabled).toBe(false);
    expect(mockCfg.mockScenario).toBe("timeout");
    expect(createPaymentGateway(mockCfg).name).toBe("mock");

    expect(() =>
      resolvePaymentGatewayConfig({
        NODE_ENV: "production",
        PAYMENT_GATEWAY: "mock",
      }),
    ).toThrow(PaymentGatewayConfigError);

    expect(() => resolvePaymentGatewayConfig({ PAYMENT_GATEWAY: "pawapay" })).toThrow(
      PaymentGatewayConfigError,
    );
    expect(() => resolvePaymentGatewayConfig({ PAYMENT_GATEWAY: "unknown_psp" })).toThrow(
      PaymentGatewayConfigError,
    );
  });
});
