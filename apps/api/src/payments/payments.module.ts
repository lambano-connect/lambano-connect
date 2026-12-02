import { Module } from "@nestjs/common";
import { ManualPaymentGateway } from "./manual-payment.gateway.js";
import {
  createManualPaymentGateway,
  createPaymentGateway,
  type PaymentGatewayRuntimeConfig,
  resolvePaymentGatewayConfig,
} from "./payment-gateway.factory.js";
import {
  MANUAL_PAYMENT_GATEWAY_TOKEN,
  PAYMENT_GATEWAY_CONFIG_TOKEN,
  PAYMENT_GATEWAY_TOKEN,
} from "./payment-gateway.interface.js";
import { PaymentsController } from "./payments.controller.js";
import { PAYMENTS_REPOSITORY_TOKEN } from "./payments.repository.js";
import { PaymentsService } from "./payments.service.js";

@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PAYMENT_GATEWAY_CONFIG_TOKEN,
      useFactory: () => resolvePaymentGatewayConfig(process.env),
    },
    {
      provide: PAYMENT_GATEWAY_TOKEN,
      inject: [PAYMENT_GATEWAY_CONFIG_TOKEN],
      useFactory: (config: PaymentGatewayRuntimeConfig) => createPaymentGateway(config),
    },
    {
      provide: MANUAL_PAYMENT_GATEWAY_TOKEN,
      inject: [PAYMENT_GATEWAY_CONFIG_TOKEN],
      useFactory: (config: PaymentGatewayRuntimeConfig): ManualPaymentGateway =>
        createManualPaymentGateway(config),
    },
    {
      provide: PAYMENTS_REPOSITORY_TOKEN,
      useValue: undefined,
    },
    PaymentsService,
  ],
  exports: [
    PAYMENT_GATEWAY_CONFIG_TOKEN,
    PAYMENT_GATEWAY_TOKEN,
    MANUAL_PAYMENT_GATEWAY_TOKEN,
    PAYMENTS_REPOSITORY_TOKEN,
    PaymentsService,
  ],
})
export class PaymentsModule {}
