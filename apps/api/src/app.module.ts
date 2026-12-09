import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { McpModule } from "@nestjs/mcp";
import { AdminModule } from "./admin/admin.module.js";
import { AssistantModule } from "./assistant/assistant.module.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AuthModule } from "./auth/auth.module.js";
import { RolesGuard } from "./auth/roles.guard.js";
import { CatalogModule } from "./catalog/catalog.module.js";
import { DatabaseModule } from "./db/database.module.js";
import { API_ENV_FILE_PATHS } from "./env.js";
import { HealthController } from "./health.controller.js";
import { LogisticsModule } from "./logistics/logistics.module.js";
import { resolveMcpAllowedOrigins } from "./mcp/mcp.config.js";
import { NotificationsModule } from "./notifications/notifications.module.js";
import { ObservabilityModule } from "./observability/observability.module.js";
import { SentryExceptionFilter } from "./observability/sentry-exception.filter.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PaymentsModule } from "./payments/payments.module.js";
import { PricingModule } from "./pricing/pricing.module.js";
import { UploadsModule } from "./uploads/uploads.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [...API_ENV_FILE_PATHS],
    }),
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
    AssistantModule,
    McpModule.forRoot({
      name: "lambano-connect",
      version: "0.1.0",
      title: "Lambano Connect MCP Server",
      instructions:
        "Serveur MCP Lambano Connect en lecture seule (readOnly: true) pour le catalogue, la simulation de devis A6 et le suivi de commande.",
      http: {
        legacy: "stateless",
        allowedOrigins: resolveMcpAllowedOrigins(process.env),
      },
    }),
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
