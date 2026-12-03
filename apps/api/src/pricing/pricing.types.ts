import type { AiUiCardPayload, ParcelCategory, ReceptionMode } from "@lambano/shared";

export type ProvisionalQuoteCard = Extract<AiUiCardPayload, { cardType: "provisional_quote_card" }>;

export const PRICING_REPOSITORY_TOKEN = Symbol("LAMBANO_PRICING_REPOSITORY");
export const PRICING_CONFIG_TOKEN = Symbol("LAMBANO_PRICING_CONFIG");

export interface TariffRouteRecord {
  id: string;
  code: string;
  originCountry: string;
  destinationCountry: string;
  destinationZone: string;
  partnerName: string;
  active: boolean;
}

export interface TariffRuleRecord {
  id: string;
  routeId: string;
  parcelCategory: ParcelCategory;
  forwarderCostPerKgEurCents: number;
  clientPricePerKgEurCents: number;
  minBillableWeightGrams: number;
  weightStepGrams: number;
  highValueThresholdEurCents: number;
  highValueSurchargeBp: number;
}

export interface CommissionTierRecord {
  id: string;
  minAmountEurCents: number;
  maxAmountEurCents: number | null;
  rateBp: number;
  minimumFeeEurCents: number;
  active: boolean;
}

export interface PricingConfig {
  defaultRouteCode: string;
  handlingFeeFcfa: number;
  deliveryFeesFcfa: Record<ReceptionMode, number>;
  defaultRoutes: TariffRouteRecord[];
  defaultRules: TariffRuleRecord[];
  defaultCommissionTiers: CommissionTierRecord[];
}

export interface SimulatedQuoteBreakdown {
  card: ProvisionalQuoteCard;
  routeCode: string;
  billableWeightGrams: number;
  highValueSurchargeEurCents: number;
  forwarderCostEurCents: number;
  estimatedMarginEurCents: number;
}
