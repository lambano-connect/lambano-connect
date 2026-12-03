import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { AdminModule } from "./admin/admin.module.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AuthModule } from "./auth/auth.module.js";
import { RolesGuard } from "./auth/roles.guard.js";
import { CatalogModule } from "./catalog/catalog.module.js";
import { DatabaseModule } from "./db/database.module.js";
import { HealthController } from "./health.controller.js";
import { LogisticsModule } from "./logistics/logistics.module.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { ObservabilityModule } from "./observability/observability.module.js";
import { SentryExceptionFilter } from "./observability/sentry-exception.filter.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PaymentsModule } from "./payments/payments.module.js";
import { PricingModule } from "./pricing/pricing.module.js";
import { UploadsModule } from "./uploads/uploads.module.js";

@Module({
  imports: [
    ObservabilityModule,
    DatabaseModule,
    AuthModule,
    CatalogModule,
    PricingModule,
    OrdersModule,
    PaymentsModule,
    LogisticsModule,
    NotificationsModule,
    AdminModule,
    UploadsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: SentryExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
