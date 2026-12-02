import { ManualPaymentGateway } from "./manual-payment.gateway.js";
import { MockPaymentGateway, type MockPaymentScenario } from "./mock-payment.gateway.js";
import { type PaymentGateway, PaymentGatewayConfigError } from "./payment-gateway.interface.js";

export type SupportedPaymentGatewayName = "manual" | "mock";

export interface PaymentGatewayRuntimeConfig {
  gatewayName: SupportedPaymentGatewayName;
  manualPaymentEnabled: boolean;
  webhookSecret: string;
  mockScenario: MockPaymentScenario;
}

const DEFAULT_DEV_WEBHOOK_SECRET = "dev-mock-webhook-secret-change-me";

export function resolvePaymentGatewayConfig(
  env: NodeJS.ProcessEnv = process.env,
): PaymentGatewayRuntimeConfig {
  const rawGateway = (env.PAYMENT_GATEWAY ?? "manual").trim().toLowerCase() || "manual";

  if (rawGateway === "pawapay" || rawGateway === "cinetpay" || rawGateway === "notchpay") {
    throw new PaymentGatewayConfigError(
      `La passerelle PSP « ${rawGateway} » est réservée pour la Phase post-décision PO (#15) et n'est pas encore configurée.`,
    );
  }

  if (rawGateway !== "manual" && rawGateway !== "mock") {
    throw new PaymentGatewayConfigError(
      `Passerelle de paiement inconnue : « ${rawGateway} ». Valeurs supportées : manual, mock.`,
    );
  }

  const rawManualFlag = env.MANUAL_PAYMENT_ENABLED?.trim().toLowerCase();
  let manualPaymentEnabled: boolean;
  if (rawManualFlag === "true" || rawManualFlag === "1") {
    manualPaymentEnabled = true;
  } else if (rawManualFlag === "false" || rawManualFlag === "0") {
    manualPaymentEnabled = false;
  } else if (!rawManualFlag) {
    manualPaymentEnabled = rawGateway === "manual";
  } else {
    throw new PaymentGatewayConfigError(
      `Valeur invalide pour MANUAL_PAYMENT_ENABLED : « ${env.MANUAL_PAYMENT_ENABLED} ».`,
    );
  }

  const rawScenario = (env.MOCK_PAYMENT_SCENARIO ?? "success").trim().toLowerCase() || "success";
  if (rawScenario !== "success" && rawScenario !== "failure" && rawScenario !== "timeout") {
    throw new PaymentGatewayConfigError(
      `Scénario mock invalide : « ${rawScenario} ». Valeurs supportées : success, failure, timeout.`,
    );
  }

  const configuredSecret = env.PAYMENT_WEBHOOK_SECRET?.trim() ?? "";
  if (env.NODE_ENV === "production" && rawGateway !== "manual" && !configuredSecret) {
    throw new PaymentGatewayConfigError(
      "PAYMENT_WEBHOOK_SECRET est requis en production lorsque PAYMENT_GATEWAY != manual.",
    );
  }

  return {
    gatewayName: rawGateway,
    manualPaymentEnabled,
    webhookSecret:
      configuredSecret || (env.NODE_ENV === "production" ? "" : DEFAULT_DEV_WEBHOOK_SECRET),
    mockScenario: rawScenario,
  };
}

export function createPaymentGateway(config: PaymentGatewayRuntimeConfig): PaymentGateway {
  if (config.gatewayName === "manual") {
    return new ManualPaymentGateway(config.manualPaymentEnabled);
  }
  return new MockPaymentGateway({
    defaultScenario: config.mockScenario,
    webhookSecret: config.webhookSecret,
  });
}

export function createManualPaymentGateway(
  config: PaymentGatewayRuntimeConfig,
): ManualPaymentGateway {
  return new ManualPaymentGateway(config.manualPaymentEnabled);
}
