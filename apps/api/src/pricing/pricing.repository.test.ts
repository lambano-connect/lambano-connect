import { describe, expect, it } from "vitest";
import type { Database } from "../db/index.js";
import { commissionTiers, tariffRoutes } from "../db/schema.js";
import { DrizzlePricingRepository } from "./pricing.repository.js";

describe("DrizzlePricingRepository", () => {
  it("does not reactivate inactive or missing database pricing with seed defaults", async () => {
    const disabledRoute = {
      id: "route_fr_ga_solvia",
      code: "FR_GA_SOLVIA",
      originCountry: "FR",
      destinationCountry: "GA",
      destinationZone: "LIBREVILLE",
      partnerName: "Solvia Service",
      active: false,
    };
    const inactiveTier = {
      id: "tier_disabled",
      minAmountEurCents: 0,
      maxAmountEurCents: null,
      rateBp: 0,
      minimumFeeEurCents: 500,
      active: false,
    };
    const db = {
      select: () => ({
        from: (table: unknown) => {
          const rows =
            table === tariffRoutes
              ? [disabledRoute]
              : table === commissionTiers
                ? [inactiveTier]
                : [];
          return Object.assign(Promise.resolve(rows), {
            where: async () => rows,
            orderBy: async () => rows,
          });
        },
      }),
    } as unknown as Database;
    const repository = new DrizzlePricingRepository(db);

    await expect(
      repository.findActiveRoute({
        originCountry: "FR",
        defaultRouteCode: "FR_GA_SOLVIA",
      }),
    ).resolves.toBeNull();
    await expect(repository.listRulesForRoute("route_fr_ga_solvia")).resolves.toEqual([]);
    await expect(repository.listActiveCommissionTiers()).resolves.toEqual([]);
  });
});
