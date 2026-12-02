import crypto from "node:crypto";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import type {
  GatewayTransactionStatus,
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGateway,
  PaymentGatewayStatusResult,
  VerifiedWebhookEvent,
  WebhookVerificationRequest,
} from "./payment-gateway.interface.js";

export type MockPaymentScenario = "success" | "failure" | "timeout";

interface MockGatewayRecord {
  gatewayTransactionId: string;
  reference: string;
  amountFcfa: number;
  method: "airtel" | "mobicash";
  status: GatewayTransactionStatus;
  failureReason?: string;
  updatedAtIso: string;
}

export interface MockPaymentGatewayOptions {
  defaultScenario?: MockPaymentScenario;
  webhookSecret?: string;
}

function readHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | null {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== lower) continue;
    if (Array.isArray(value)) {
      return value[0]?.trim() ?? null;
    }
    return value?.trim() ?? null;
  }
  return null;
}

function normalizeSignatureHex(rawSignature: string): string | null {
  const trimmed = rawSignature.trim();
  const withoutPrefix = trimmed.startsWith("sha256=") ? trimmed.slice("sha256=".length) : trimmed;
  if (!/^[0-9a-f]{64}$/i.test(withoutPrefix)) {
    return null;
  }
  return withoutPrefix.toLowerCase();
}

export class MockPaymentGateway implements PaymentGateway {
  readonly name = "mock";
  readonly kind = "MOCK" as const;
  private readonly defaultScenario: MockPaymentScenario;
  private readonly webhookSecret: string;
  private readonly records = new Map<string, MockGatewayRecord>();

  constructor(options?: MockPaymentGatewayOptions) {
    this.defaultScenario = options?.defaultScenario ?? "success";
    this.webhookSecret = options?.webhookSecret ?? "dev-mock-webhook-secret-change-me";
  }

  private resolveScenario(input: InitiatePaymentInput): MockPaymentScenario {
    const metadataScenario = input.metadata?.mockScenario?.trim().toLowerCase();
    if (
      metadataScenario === "success" ||
      metadataScenario === "failure" ||
      metadataScenario === "timeout"
    ) {
      return metadataScenario;
    }

    const upperRef = input.reference.toUpperCase();
    if (upperRef.includes("TIMEOUT") || input.msisdn.trim().endsWith("9999")) {
      return "timeout";
    }
    if (upperRef.includes("FAIL") || input.msisdn.trim().endsWith("0000")) {
      return "failure";
    }

    return this.defaultScenario;
  }

  async initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    if (!Number.isInteger(input.amountFcfa) || input.amountFcfa <= 0) {
      throw new BadRequestException("Le montant en FCFA doit être un entier positif.");
    }
    if (input.method !== "airtel" && input.method !== "mobicash") {
      throw new BadRequestException("Méthode de paiement non supportée (airtel | mobicash).");
    }
    const reference = input.reference.trim();
    if (reference.length < 3) {
      throw new BadRequestException("La référence de paiement est invalide.");
    }

    const scenario = this.resolveScenario(input);
    const gatewayTransactionId = `mock_tx_${crypto.randomUUID()}`;

    let status: GatewayTransactionStatus;
    let failureReason: string | undefined;
    let rawProviderStatus: string;

    if (scenario === "success") {
      status = "succeeded";
      rawProviderStatus = "MOCK_COMPLETED";
    } else if (scenario === "failure") {
      status = "failed";
      failureReason = "Paiement refusé par l'opérateur mobile money (mock).";
      rawProviderStatus = "MOCK_DECLINED";
    } else {
      status = "timeout";
      failureReason = "Délai d'attente dépassé auprès du PSP (mock).";
      rawProviderStatus = "MOCK_TIMEOUT";
    }

    const record: MockGatewayRecord = {
      gatewayTransactionId,
      reference,
      amountFcfa: input.amountFcfa,
      method: input.method,
      status,
      failureReason,
      updatedAtIso: new Date().toISOString(),
    };
    this.records.set(gatewayTransactionId, record);

    return {
      gateway: this.kind,
      gatewayTransactionId,
      status,
      requiresManualConfirmation: false,
      reference,
      amountFcfa: input.amountFcfa,
      method: input.method,
      failureReason,
      rawProviderStatus,
    };
  }

  async getStatus(id: string): Promise<PaymentGatewayStatusResult> {
    const record = this.records.get(id);
    if (!record) {
      throw new NotFoundException(`Transaction mock introuvable : ${id}`);
    }
    return {
      gateway: this.kind,
      gatewayTransactionId: record.gatewayTransactionId,
      status: record.status,
      reference: record.reference,
      amountFcfa: record.amountFcfa,
      failureReason: record.failureReason,
      updatedAtIso: record.updatedAtIso,
    };
  }

  async verifyWebhook(req: WebhookVerificationRequest): Promise<VerifiedWebhookEvent> {
    if (!this.webhookSecret) {
      return {
        valid: false,
        gateway: this.kind,
        reason: "Secret webhook PSP non configuré.",
      };
    }

    const rawSignature =
      readHeader(req.headers, "x-lambano-signature") ??
      readHeader(req.headers, "x-webhook-signature");
    if (!rawSignature) {
      return {
        valid: false,
        gateway: this.kind,
        reason: "En-tête de signature webhook manquant.",
      };
    }

    const providedHex = normalizeSignatureHex(rawSignature);
    if (!providedHex) {
      return {
        valid: false,
        gateway: this.kind,
        reason: "Format de signature webhook invalide.",
      };
    }

    const payloadBuffer =
      req.rawBody !== undefined
        ? Buffer.isBuffer(req.rawBody)
          ? req.rawBody
          : Buffer.from(req.rawBody, "utf8")
        : Buffer.from(JSON.stringify(req.body ?? {}), "utf8");

    const expectedHex = crypto
      .createHmac("sha256", this.webhookSecret)
      .update(payloadBuffer)
      .digest("hex");

    const providedBuf = Buffer.from(providedHex, "hex");
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return {
        valid: false,
        gateway: this.kind,
        reason: "Signature HMAC-SHA256 webhook invalide.",
      };
    }

    let parsedBody: Record<string, unknown>;
    try {
      parsedBody =
        req.body && typeof req.body === "object"
          ? (req.body as Record<string, unknown>)
          : (JSON.parse(payloadBuffer.toString("utf8")) as Record<string, unknown>);
    } catch {
      return {
        valid: false,
        gateway: this.kind,
        reason: "Corps JSON webhook invalide.",
      };
    }

    const rawStatus = typeof parsedBody.status === "string" ? parsedBody.status : undefined;
    if (
      rawStatus !== "succeeded" &&
      rawStatus !== "failed" &&
      rawStatus !== "timeout" &&
      rawStatus !== "pending_verification"
    ) {
      return {
        valid: false,
        gateway: this.kind,
        reason: "Statut webhook inconnu ou manquant.",
      };
    }

    const gatewayTransactionId =
      typeof parsedBody.gatewayTransactionId === "string"
        ? parsedBody.gatewayTransactionId
        : undefined;
    const reference = typeof parsedBody.reference === "string" ? parsedBody.reference : undefined;

    if (gatewayTransactionId && this.records.has(gatewayTransactionId)) {
      const existing = this.records.get(gatewayTransactionId);
      if (existing) {
        existing.status = rawStatus;
        existing.failureReason =
          typeof parsedBody.failureReason === "string" ? parsedBody.failureReason : undefined;
        existing.updatedAtIso = new Date().toISOString();
      }
    }

    return {
      valid: true,
      gateway: this.kind,
      eventId: typeof parsedBody.eventId === "string" ? parsedBody.eventId : undefined,
      gatewayTransactionId,
      reference,
      status: rawStatus,
      amountFcfa: typeof parsedBody.amountFcfa === "number" ? parsedBody.amountFcfa : undefined,
      failureReason:
        typeof parsedBody.failureReason === "string" ? parsedBody.failureReason : undefined,
    };
  }
}
