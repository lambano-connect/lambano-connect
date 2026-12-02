import type { MobileMoneyGatewayMethod, PaymentGatewayKind, PaymentMethod } from "@lambano/shared";

export const PAYMENT_GATEWAY_TOKEN = Symbol("LAMBANO_PAYMENT_GATEWAY");
export const MANUAL_PAYMENT_GATEWAY_TOKEN = Symbol("LAMBANO_MANUAL_PAYMENT_GATEWAY");
export const PAYMENT_GATEWAY_CONFIG_TOKEN = Symbol("LAMBANO_PAYMENT_GATEWAY_CONFIG");

export type GatewayTransactionStatus = "pending_verification" | "succeeded" | "failed" | "timeout";

export interface InitiatePaymentInput {
  amountFcfa: number;
  method: MobileMoneyGatewayMethod;
  msisdn: string;
  reference: string;
  proofObjectKey?: string;
  mediaFileId?: string;
  metadata?: Record<string, string>;
}

export interface InitiatePaymentResult {
  gateway: PaymentGatewayKind;
  gatewayTransactionId: string;
  status: GatewayTransactionStatus;
  requiresManualConfirmation: boolean;
  reference: string;
  amountFcfa: number;
  method: MobileMoneyGatewayMethod;
  proofObjectKey?: string;
  failureReason?: string;
  rawProviderStatus?: string;
}

export interface PaymentGatewayStatusResult {
  gateway: PaymentGatewayKind;
  gatewayTransactionId: string;
  status: GatewayTransactionStatus;
  reference?: string;
  amountFcfa?: number;
  failureReason?: string;
  updatedAtIso: string;
}

export interface WebhookVerificationRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody?: Buffer | string;
  body?: unknown;
}

export interface VerifiedWebhookEvent {
  valid: boolean;
  gateway: PaymentGatewayKind;
  eventId?: string;
  gatewayTransactionId?: string;
  reference?: string;
  status?: GatewayTransactionStatus;
  amountFcfa?: number;
  failureReason?: string;
  reason?: string;
}

export interface PaymentGateway {
  readonly name: string;
  readonly kind: PaymentGatewayKind;
  initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  getStatus(id: string): Promise<PaymentGatewayStatusResult>;
  verifyWebhook(req: WebhookVerificationRequest): Promise<VerifiedWebhookEvent>;
}

export class PaymentGatewayConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentGatewayConfigError";
  }
}

export function toDbPaymentMethod(
  method: "AIRTEL_MONEY" | "MOBICASH" | "airtel" | "mobicash",
): Extract<PaymentMethod, "AIRTEL_MONEY" | "MOBICASH"> {
  if (method === "airtel" || method === "AIRTEL_MONEY") {
    return "AIRTEL_MONEY";
  }
  return "MOBICASH";
}

export function toGatewayMethod(
  method: "AIRTEL_MONEY" | "MOBICASH" | "airtel" | "mobicash",
): MobileMoneyGatewayMethod {
  if (method === "airtel" || method === "AIRTEL_MONEY") {
    return "airtel";
  }
  return "mobicash";
}
