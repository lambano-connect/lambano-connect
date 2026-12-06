import type { ReceptionMode } from "@lambano/shared";
import type {
  CommissionTierRecord,
  PricingConfig,
  TariffRouteRecord,
  TariffRuleRecord,
} from "./pricing.types.js";

const DEFAULT_ROUTE_ID = "route_fr_ga_solvia";

const DEFAULT_ROUTES: TariffRouteRecord[] = [
  {
    id: DEFAULT_ROUTE_ID,
    code: "FR_GA_SOLVIA",
    originCountry: "FR",
    destinationCountry: "GA",
    destinationZone: "LIBREVILLE",
    partnerName: "Solvia Service",
    active: true,
  },
];

const DEFAULT_RULES: TariffRuleRecord[] = [
  {
    id: "rule_fr_ga_standard",
    routeId: DEFAULT_ROUTE_ID,
    parcelCategory: "STANDARD",
    forwarderCostPerKgEurCents: 1500,
    clientPricePerKgEurCents: 1800,
    minBillableWeightGrams: 1000,
    weightStepGrams: 500,
    highValueThresholdEurCents: 20000,
    highValueSurchargeBp: 1000,
  },
  {
    id: "rule_fr_ga_electrical",
    routeId: DEFAULT_ROUTE_ID,
    parcelCategory: "ELECTRICAL",
    forwarderCostPerKgEurCents: 1800,
    clientPricePerKgEurCents: 2200,
    minBillableWeightGrams: 1000,
    weightStepGrams: 500,
    highValueThresholdEurCents: 20000,
    highValueSurchargeBp: 1000,
  },
  {
    id: "rule_fr_ga_bulky",
    routeId: DEFAULT_ROUTE_ID,
    parcelCategory: "BULKY",
    forwarderCostPerKgEurCents: 1800,
    clientPricePerKgEurCents: 2200,
    minBillableWeightGrams: 1000,
    weightStepGrams: 500,
    highValueThresholdEurCents: 20000,
    highValueSurchargeBp: 1000,
  },
  {
    id: "rule_fr_ga_document",
    routeId: DEFAULT_ROUTE_ID,
    parcelCategory: "DOCUMENT",
    forwarderCostPerKgEurCents: 3000,
    clientPricePerKgEurCents: 3500,
    minBillableWeightGrams: 1000,
    weightStepGrams: 500,
    highValueThresholdEurCents: 20000,
    highValueSurchargeBp: 1000,
  },
];

const DEFAULT_COMMISSION_TIERS: CommissionTierRecord[] = [
  {
    id: "tier_lt_50",
    minAmountEurCents: 0,
    maxAmountEurCents: 4999,
    rateBp: 0,
    minimumFeeEurCents: 500,
    active: true,
  },
  {
    id: "tier_50_150",
    minAmountEurCents: 5000,
    maxAmountEurCents: 15000,
    rateBp: 800,
    minimumFeeEurCents: 500,
    active: true,
  },
  {
    id: "tier_150_300",
    minAmountEurCents: 15001,
    maxAmountEurCents: 30000,
    rateBp: 700,
    minimumFeeEurCents: 500,
    active: true,
  },
  {
    id: "tier_300_500",
    minAmountEurCents: 30001,
    maxAmountEurCents: 50000,
    rateBp: 600,
    minimumFeeEurCents: 500,
    active: true,
  },
  {
    id: "tier_gt_500",
    minAmountEurCents: 50001,
    maxAmountEurCents: null,
    rateBp: 500,
    minimumFeeEurCents: 500,
    active: true,
  },
];

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (!raw?.trim()) {
    return fallback;
  }
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 0) {
    return fallback;
  }
  return parsed;
}

interface SeedOverridePayload {
  routes?: TariffRouteRecord[];
  rules?: TariffRuleRecord[];
  commissionTiers?: CommissionTierRecord[];
}

function parseSeedOverride(rawJson: string | undefined): SeedOverridePayload | null {
  if (!rawJson?.trim()) {
    return null;
  }
  try {
    const parsed = JSON.parse(rawJson) as SeedOverridePayload;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function resolvePricingConfig(env: NodeJS.ProcessEnv = process.env): PricingConfig {
  const seedOverride = parseSeedOverride(env.PRICING_SEED_OVERRIDE_JSON);
  const deliveryFeesFcfa: Record<ReceptionMode, number> = {
    RELAY_POINT: parseNonNegativeInt(env.PRICING_DELIVERY_RELAY_POINT_FCFA, 0),
    COURIER_MEETING_LBV: parseNonNegativeInt(env.PRICING_DELIVERY_COURIER_MEETING_LBV_FCFA, 1500),
    HOME_DELIVERY_LBV: parseNonNegativeInt(env.PRICING_DELIVERY_HOME_LBV_FCFA, 2000),
    HOME_DELIVERY_OWENDO_AKANDA: parseNonNegativeInt(
      env.PRICING_DELIVERY_HOME_OWENDO_AKANDA_FCFA,
      3000,
    ),
  };

  return {
    defaultRouteCode: env.PRICING_DEFAULT_ROUTE_CODE?.trim() || "FR_GA_SOLVIA",
    handlingFeeFcfa: parseNonNegativeInt(env.PRICING_HANDLING_FEE_FCFA, 500),
    deliveryFeesFcfa,
    defaultRoutes: seedOverride?.routes ?? structuredClone(DEFAULT_ROUTES),
    defaultRules: seedOverride?.rules ?? structuredClone(DEFAULT_RULES),
    defaultCommissionTiers:
      seedOverride?.commissionTiers ?? structuredClone(DEFAULT_COMMISSION_TIERS),
  };
}
