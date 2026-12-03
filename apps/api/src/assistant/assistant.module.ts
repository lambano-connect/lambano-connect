import { Module } from "@nestjs/common";
import { CatalogModule } from "../catalog/catalog.module.js";
import { OrdersModule } from "../orders/orders.module.js";
import { PricingModule } from "../pricing/pricing.module.js";
import { AssistantController } from "./assistant.controller.js";
import { AssistantService } from "./assistant.service.js";
import { EU_LLM_FETCH_TOKEN, EuLlmClient } from "./eu-llm.client.js";
import { EU_LLM_CONFIG_TOKEN, resolveEuLlmConfig } from "./eu-llm.config.js";

@Module({
  imports: [CatalogModule, PricingModule, OrdersModule],
  controllers: [AssistantController],
  providers: [
    {
      provide: EU_LLM_CONFIG_TOKEN,
      useFactory: () => resolveEuLlmConfig(process.env),
    },
    {
      provide: EU_LLM_FETCH_TOKEN,
      useValue: undefined,
    },
    EuLlmClient,
    AssistantService,
  ],
  exports: [EU_LLM_CONFIG_TOKEN, EuLlmClient, AssistantService],
})
export class AssistantModule {}
