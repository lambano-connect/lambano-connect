import { type ParcelCategory, ParcelCategorySchema } from "@lambano/shared";
import { eq } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { commissionTiers, tariffRoutes, tariffRules } from "../db/schema.js";
import type {
  CommissionTierRecord,
  PricingConfig,
  TariffRouteRecord,
  TariffRuleRecord,
} from "./pricing.types.js";

export interface PricingRepository {
  findActiveRoute(params: {
    originCountry: string;
    destinationZone?: string;
    defaultRouteCode: string;
  }): Promise<TariffRouteRecord | null>;
  listRulesForRoute(routeId: string): Promise<TariffRuleRecord[]>;
  listActiveCommissionTiers(): Promise<CommissionTierRecord[]>;
}

function mapRouteRow(row: typeof tariffRoutes.$inferSelect): TariffRouteRecord {
  return {
    id: row.id,
    code: row.code,
    originCountry: row.originCountry,
    destinationCountry: row.destinationCountry,
    destinationZone: row.destinationZone,
    partnerName: row.partnerName,
    active: row.active,
  };
}

function mapRuleRow(row: typeof tariffRules.$inferSelect): TariffRuleRecord | null {
  const parsedCat = ParcelCategorySchema.safeParse(row.parcelCategory);
  if (!parsedCat.success) {
    return null;
  }
  return {
    id: row.id,
    routeId: row.routeId,
    parcelCategory: parsedCat.data as ParcelCategory,
    forwarderCostPerKgEurCents: row.forwarderCostPerKgEurCents,
    clientPricePerKgEurCents: row.clientPricePerKgEurCents,
    minBillableWeightGrams: row.minBillableWeightGrams,
    weightStepGrams: row.weightStepGrams,
    highValueThresholdEurCents: row.highValueThresholdEurCents,
    highValueSurchargeBp: row.highValueSurchargeBp,
  };
}

function mapTierRow(row: typeof commissionTiers.$inferSelect): CommissionTierRecord {
  return {
    id: row.id,
    minAmountEurCents: row.minAmountEurCents,
    maxAmountEurCents: row.maxAmountEurCents,
    rateBp: row.rateBp,
    minimumFeeEurCents: row.minimumFeeEurCents,
    active: row.active,
  };
}

export class InMemoryPricingRepository implements PricingRepository {
  private routes: TariffRouteRecord[];
  private rules: TariffRuleRecord[];
  private commissionTiers: CommissionTierRecord[];

  constructor(config: PricingConfig) {
    this.routes = structuredClone(config.defaultRoutes);
    this.rules = structuredClone(config.defaultRules);
    this.commissionTiers = structuredClone(config.defaultCommissionTiers);
  }

  setRoutes(routes: TariffRouteRecord[]): void {
    this.routes = structuredClone(routes);
  }

  setRules(rules: TariffRuleRecord[]): void {
    this.rules = structuredClone(rules);
  }

  setCommissionTiers(tiers: CommissionTierRecord[]): void {
    this.commissionTiers = structuredClone(tiers);
  }

  async findActiveRoute(params: {
    originCountry: string;
    destinationZone?: string;
    defaultRouteCode: string;
  }): Promise<TariffRouteRecord | null> {
    const activeRoutes = this.routes.filter(
      (route) =>
        route.active && route.originCountry.toUpperCase() === params.originCountry.toUpperCase(),
    );
    if (activeRoutes.length === 0) {
      return null;
    }

    if (params.destinationZone) {
      const zoneMatch = activeRoutes.find(
        (route) => route.destinationZone.toUpperCase() === params.destinationZone?.toUpperCase(),
      );
      if (zoneMatch) {
        return zoneMatch;
      }
    }

    return (
      activeRoutes.find((route) => route.code === params.defaultRouteCode) ??
      activeRoutes[0] ??
      null
    );
  }

  async listRulesForRoute(routeId: string): Promise<TariffRuleRecord[]> {
    return this.rules.filter((rule) => rule.routeId === routeId);
  }

  async listActiveCommissionTiers(): Promise<CommissionTierRecord[]> {
    return this.commissionTiers
      .filter((tier) => tier.active)
      .sort((a, b) => a.minAmountEurCents - b.minAmountEurCents);
  }
}

export class DrizzlePricingRepository implements PricingRepository {
  constructor(private readonly db: Database) {}

  async findActiveRoute(params: {
    originCountry: string;
    destinationZone?: string;
    defaultRouteCode: string;
  }): Promise<TariffRouteRecord | null> {
    const rows = await this.db
      .select()
      .from(tariffRoutes)
      .where(eq(tariffRoutes.originCountry, params.originCountry.toUpperCase()));

    const mapped = rows.map(mapRouteRow).filter((route) => route.active);
    if (params.destinationZone) {
      const zoneMatch = mapped.find(
        (route) => route.destinationZone.toUpperCase() === params.destinationZone?.toUpperCase(),
      );
      if (zoneMatch) {
        return zoneMatch;
      }
    }

    return mapped.find((route) => route.code === params.defaultRouteCode) ?? mapped[0] ?? null;
  }

  async listRulesForRoute(routeId: string): Promise<TariffRuleRecord[]> {
    const rows = await this.db.select().from(tariffRules).where(eq(tariffRules.routeId, routeId));

    return rows.map(mapRuleRow).filter((rule): rule is TariffRuleRecord => rule !== null);
  }

  async listActiveCommissionTiers(): Promise<CommissionTierRecord[]> {
    const rows = await this.db.select().from(commissionTiers);

    return rows
      .map(mapTierRow)
      .filter((tier) => tier.active)
      .sort((a, b) => a.minAmountEurCents - b.minAmountEurCents);
  }
}
