import { Module } from "@nestjs/common";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import { resolvePricingConfig } from "./pricing.config.js";
import { PricingEngine } from "./pricing.engine.js";
import { DrizzlePricingRepository, InMemoryPricingRepository } from "./pricing.repository.js";
import {
  PRICING_CONFIG_TOKEN,
  PRICING_REPOSITORY_TOKEN,
  type PricingConfig,
} from "./pricing.types.js";

@Module({
  providers: [
    {
      provide: PRICING_CONFIG_TOKEN,
      useFactory: () => resolvePricingConfig(process.env),
    },
    {
      provide: PRICING_REPOSITORY_TOKEN,
      inject: [DB_TOKEN, PRICING_CONFIG_TOKEN],
      useFactory: (db: Database | null, config: PricingConfig) => {
        if (db) {
          return new DrizzlePricingRepository(db, config);
        }
        return new InMemoryPricingRepository(config);
      },
    },
    PricingEngine,
  ],
  exports: [PRICING_CONFIG_TOKEN, PRICING_REPOSITORY_TOKEN, PricingEngine],
})
export class PricingModule {}
