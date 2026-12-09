import { Module } from "@nestjs/common";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import { PaymentsModule } from "../payments/payments.module.js";
import { resolveWeightAnomalyConfig } from "./orders.config.js";
import { OrdersController } from "./orders.controller.js";
import { DrizzleOrdersRepository, InMemoryOrdersRepository } from "./orders.repository.js";
import { OrderService } from "./orders.service.js";
import { ORDERS_REPOSITORY_TOKEN, WEIGHT_ANOMALY_CONFIG_TOKEN } from "./orders.types.js";

@Module({
  imports: [PaymentsModule],
  controllers: [OrdersController],
  providers: [
    {
      provide: WEIGHT_ANOMALY_CONFIG_TOKEN,
      useFactory: () => resolveWeightAnomalyConfig(process.env),
    },
    {
      provide: ORDERS_REPOSITORY_TOKEN,
      inject: [DB_TOKEN],
      useFactory: (db: Database | null) => {
        if (db) {
          return new DrizzleOrdersRepository(db);
        }
        return new InMemoryOrdersRepository();
      },
    },
    OrderService,
  ],
  exports: [ORDERS_REPOSITORY_TOKEN, WEIGHT_ANOMALY_CONFIG_TOKEN, OrderService],
})
export class OrdersModule {}
