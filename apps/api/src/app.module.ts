import { Module } from "@nestjs/common";
import { AdminModule } from "./admin/admin.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { CatalogModule } from "./catalog/catalog.module.js";
import { HealthController } from "./health.controller.js";
import { LogisticsModule } from "./logistics/logistics.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PaymentsModule } from "./payments/payments.module.js";
import { PricingModule } from "./pricing/pricing.module.js";

@Module({
  imports: [
    AuthModule,
    CatalogModule,
    PricingModule,
    OrdersModule,
    PaymentsModule,
    LogisticsModule,
    NotificationsModule,
    AdminModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
