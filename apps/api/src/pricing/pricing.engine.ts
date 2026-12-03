import {
  eurCentsToFcfa,
  fcfaToEurCents,
  LAMBANO_MCP_TOOLS,
  type ParcelCategory,
  ProvisionalQuoteCardSchema,
  type SimulateQuoteToolInput,
  SimulateQuoteToolInputSchema,
} from "@lambano/shared";
import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { type McpContext, Tool } from "@nestjs/mcp";
import {
  McpProvisionalQuoteCardSchema,
  McpSimulateQuoteInputSchema,
} from "../mcp/mcp-tool-schemas.js";
import { type PricingRepository } from "./pricing.repository.js";
import {
  PRICING_CONFIG_TOKEN,
  PRICING_REPOSITORY_TOKEN,
  type PricingConfig,
  type SimulatedQuoteBreakdown,
  type TariffRuleRecord,
} from "./pricing.types.js";

@Injectable()
export class PricingEngine {
  constructor(
    @Inject(PRICING_REPOSITORY_TOKEN)
    private readonly repository: PricingRepository,
    @Inject(PRICING_CONFIG_TOKEN)
    private readonly config: PricingConfig,
  ) {}

  async simulateQuote(rawInput: SimulateQuoteToolInput): Promise<SimulatedQuoteBreakdown> {
    const parsedInput = SimulateQuoteToolInputSchema.safeParse(rawInput);
    if (!parsedInput.success) {
      const issue = parsedInput.error.issues[0]?.message ?? "Paramètres de simulation invalides.";
      throw new BadRequestException(issue);
    }
    const input = parsedInput.data;

    const route = await this.repository.findActiveRoute({
      originCountry: input.originCountry,
      destinationZone: input.destinationCity,
      defaultRouteCode: this.config.defaultRouteCode,
    });
    if (!route) {
      throw new BadRequestException("Aucune route tarifaire active pour cette destination.");
    }

    const rules = await this.repository.listRulesForRoute(route.id);
    const rulesByCategory = new Map<ParcelCategory, TariffRuleRecord>(
      rules.map((rule) => [rule.parcelCategory, rule]),
    );
    const fallbackRule = rulesByCategory.get("STANDARD") ?? rules[0];
    if (!fallbackRule) {
      throw new BadRequestException("Aucune règle tarifaire configurée pour cette route.");
    }

    let merchandiseTotalEurCents = 0;
    const gramsByCategory = new Map<ParcelCategory, number>();

    for (const item of input.items) {
      merchandiseTotalEurCents += item.unitPriceEurCents * item.quantity;
      const existingGrams = gramsByCategory.get(item.category) ?? 0;
      gramsByCategory.set(item.category, existingGrams + item.estimatedWeightGrams * item.quantity);
    }

    let billableWeightGrams = 0;
    let baseTransportEurCents = 0;
    let forwarderCostEurCents = 0;
    let highValueThresholdEurCents = Number.POSITIVE_INFINITY;
    let highValueSurchargeBp = 0;
    let hasAppliedRule = false;

    for (const [category, rawGrams] of gramsByCategory.entries()) {
      if (rawGrams <= 0) continue;
      const rule = rulesByCategory.get(category) ?? fallbackRule;
      hasAppliedRule = true;
      const step = Math.max(1, rule.weightStepGrams);
      const minBillable = Math.max(step, rule.minBillableWeightGrams);
      const categoryBillableGrams = Math.max(minBillable, Math.ceil(rawGrams / step) * step);

      billableWeightGrams += categoryBillableGrams;
      baseTransportEurCents += Math.round(
        (categoryBillableGrams * rule.clientPricePerKgEurCents) / 1000,
      );
      forwarderCostEurCents += Math.round(
        (categoryBillableGrams * rule.forwarderCostPerKgEurCents) / 1000,
      );
      highValueThresholdEurCents = Math.min(
        highValueThresholdEurCents,
        rule.highValueThresholdEurCents,
      );
      highValueSurchargeBp = Math.max(highValueSurchargeBp, rule.highValueSurchargeBp);
    }

    if (!hasAppliedRule) {
      highValueThresholdEurCents = fallbackRule.highValueThresholdEurCents;
      highValueSurchargeBp = fallbackRule.highValueSurchargeBp;
    }

    const highValueSurchargeEurCents =
      merchandiseTotalEurCents > highValueThresholdEurCents
        ? Math.round((merchandiseTotalEurCents * highValueSurchargeBp) / 10_000)
        : 0;
    const transportFeeEurCents = baseTransportEurCents + highValueSurchargeEurCents;

    const commissionTiers = await this.repository.listActiveCommissionTiers();
    let serviceCommissionEurCents = 0;
    if (merchandiseTotalEurCents > 0) {
      const matchedTier =
        commissionTiers.find(
          (tier) =>
            merchandiseTotalEurCents >= tier.minAmountEurCents &&
            (tier.maxAmountEurCents === null || merchandiseTotalEurCents <= tier.maxAmountEurCents),
        ) ?? commissionTiers[commissionTiers.length - 1];

      if (!matchedTier) {
        throw new BadRequestException("Aucun palier de commission configuré.");
      }

      const percentFee = Math.round((merchandiseTotalEurCents * matchedTier.rateBp) / 10_000);
      serviceCommissionEurCents = Math.max(matchedTier.minimumFeeEurCents, percentFee);
    }

    const handlingFeeEurCents =
      this.config.handlingFeeFcfa > 0 ? fcfaToEurCents(this.config.handlingFeeFcfa) : 0;
    const deliveryFeeFcfa = this.config.deliveryFeesFcfa[input.receptionMode] ?? 0;
    const deliveryFeeEurCents = deliveryFeeFcfa > 0 ? fcfaToEurCents(deliveryFeeFcfa) : 0;

    const totalEurCents =
      merchandiseTotalEurCents +
      serviceCommissionEurCents +
      transportFeeEurCents +
      handlingFeeEurCents +
      deliveryFeeEurCents;
    const totalFcfa = eurCentsToFcfa(totalEurCents);

    if (totalEurCents <= 0 || totalFcfa <= 0) {
      throw new BadRequestException("Le montant total du devis doit être strictement positif.");
    }

    const card = ProvisionalQuoteCardSchema.parse({
      cardType: "provisional_quote_card",
      merchandiseTotalEurCents,
      serviceCommissionEurCents,
      transportFeeEurCents,
      handlingFeeEurCents,
      deliveryFeeEurCents,
      totalEurCents,
      totalFcfa,
      receptionMode: input.receptionMode,
    });

    const estimatedMarginEurCents =
      serviceCommissionEurCents +
      handlingFeeEurCents +
      (baseTransportEurCents - forwarderCostEurCents);

    return {
      card,
      routeCode: route.code,
      billableWeightGrams,
      highValueSurchargeEurCents,
      forwarderCostEurCents,
      estimatedMarginEurCents,
    };
  }

  @Tool({
    name: LAMBANO_MCP_TOOLS.simulate_quote.name,
    description: LAMBANO_MCP_TOOLS.simulate_quote.descriptionFr,
    inputSchema: McpSimulateQuoteInputSchema,
    outputSchema: McpProvisionalQuoteCardSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
  })
  async simulateQuoteTool(input: SimulateQuoteToolInput, _ctx: McpContext) {
    const breakdown = await this.simulateQuote(input);
    return breakdown.card;
  }
}
