import crypto from "node:crypto";
import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type {
  GatewayTransactionStatus,
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentGateway,
  PaymentGatewayStatusResult,
  VerifiedWebhookEvent,
  WebhookVerificationRequest,
} from "./payment-gateway.interface.js";

interface ManualGatewayRecord {
  gatewayTransactionId: string;
  reference: string;
  amountFcfa: number;
  method: "airtel" | "mobicash";
  msisdn: string;
  proofObjectKey: string;
  status: GatewayTransactionStatus;
  failureReason?: string;
  updatedAtIso: string;
}

export class ManualPaymentGateway implements PaymentGateway {
  readonly name = "manual";
  readonly kind = "MANUAL" as const;
  private readonly records = new Map<string, ManualGatewayRecord>();

  constructor(private readonly manualPaymentEnabled = true) {}

  isEnabled(): boolean {
    return this.manualPaymentEnabled;
  }

  async initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    if (!this.manualPaymentEnabled) {
      throw new ServiceUnavailableException(
        "Le paiement manuel par preuve est actuellement désactivé.",
      );
    }

    if (!Number.isInteger(input.amountFcfa) || input.amountFcfa <= 0) {
      throw new BadRequestException("Le montant en FCFA doit être un entier positif.");
    }
    if (input.method !== "airtel" && input.method !== "mobicash") {
      throw new BadRequestException("Méthode de paiement non supportée (airtel | mobicash).");
    }

    const reference = input.reference.trim();
    if (reference.length < 3) {
      throw new BadRequestException(
        "La référence de transaction Mobile Money doit contenir au moins 3 caractères.",
      );
    }

    const proofObjectKey = input.proofObjectKey?.trim() ?? "";
    if (!proofObjectKey) {
      throw new BadRequestException(
        "La clé d'objet R2 de la capture d'écran justificative est requise.",
      );
    }

    const gatewayTransactionId = `man_${crypto.randomUUID()}`;
    const record: ManualGatewayRecord = {
      gatewayTransactionId,
      reference,
      amountFcfa: input.amountFcfa,
      method: input.method,
      msisdn: input.msisdn.trim(),
      proofObjectKey,
      status: "pending_verification",
      updatedAtIso: new Date().toISOString(),
    };
    this.records.set(gatewayTransactionId, record);

    return {
      gateway: this.kind,
      gatewayTransactionId,
      status: "pending_verification",
      requiresManualConfirmation: true,
      reference,
      amountFcfa: input.amountFcfa,
      method: input.method,
      proofObjectKey,
      rawProviderStatus: "PENDING_ADMIN_VERIFICATION",
    };
  }

  async getStatus(id: string): Promise<PaymentGatewayStatusResult> {
    const record = this.records.get(id);
    if (!record) {
      throw new NotFoundException(`Transaction manuelle introuvable : ${id}`);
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

  markConfirmed(id: string): void {
    const record = this.records.get(id);
    if (!record) return;
    record.status = "succeeded";
    record.failureReason = undefined;
    record.updatedAtIso = new Date().toISOString();
  }

  markRejected(id: string, reason?: string): void {
    const record = this.records.get(id);
    if (!record) return;
    record.status = "failed";
    record.failureReason = reason;
    record.updatedAtIso = new Date().toISOString();
  }

  async verifyWebhook(_req: WebhookVerificationRequest): Promise<VerifiedWebhookEvent> {
    return {
      valid: false,
      gateway: this.kind,
      reason: "La passerelle manuelle n'accepte pas de webhooks PSP.",
    };
  }
}
