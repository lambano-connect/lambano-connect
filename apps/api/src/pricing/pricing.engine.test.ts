import { eurCentsToFcfa, fcfaToEurCents } from "@lambano/shared";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { resolvePricingConfig } from "./pricing.config.js";
import { PricingEngine } from "./pricing.engine.js";
import { InMemoryPricingRepository } from "./pricing.repository.js";

describe("PricingEngine configurable (#17 / A6)", () => {
  it("calcule les tarifs Solvia FR -> GA (paliers poids, >200€ +10%, 5 paliers commission, 4 modes réception, taux 655,957)", async () => {
    const config = resolvePricingConfig({});
    const repo = new InMemoryPricingRepository(config);
    const engine = new PricingEngine(repo, config);

    // 1. Article < 50€ (24,99€), STANDARD 380g -> arrondi min 1000g (18€), commission min 5€, RELAY_POINT (0 FCFA)
    const relayQuote = await engine.simulateQuote({
      items: [
        {
          title: "Robe midi plissée",
          unitPriceEurCents: 2499,
          quantity: 1,
          estimatedWeightGrams: 380,
          category: "STANDARD",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "RELAY_POINT",
    });

    expect(relayQuote.billableWeightGrams).toBe(1000);
    expect(relayQuote.highValueSurchargeEurCents).toBe(0);
    expect(relayQuote.card.merchandiseTotalEurCents).toBe(2499);
    expect(relayQuote.card.serviceCommissionEurCents).toBe(500);
    expect(relayQuote.card.transportFeeEurCents).toBe(1800);
    expect(relayQuote.forwarderCostEurCents).toBe(1500);
    expect(relayQuote.card.handlingFeeEurCents).toBe(fcfaToEurCents(500));
    expect(relayQuote.card.deliveryFeeEurCents).toBe(0);
    expect(relayQuote.card.totalFcfa).toBe(eurCentsToFcfa(relayQuote.card.totalEurCents));

    // 2. Article ELECTRICAL 1100g -> arrondi au palier 0,5 kg supérieur = 1500g (1,5 * 22€ = 33€ = 3300 cents)
    //    Prix 100€ -> palier 50–150€ (8% = 800 cents), HOME_DELIVERY_LBV = 2000 FCFA
    const electricalQuote = await engine.simulateQuote({
      items: [
        {
          title: "Casque Bluetooth",
          unitPriceEurCents: 10000,
          quantity: 1,
          estimatedWeightGrams: 1100,
          category: "ELECTRICAL",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "HOME_DELIVERY_LBV",
    });

    expect(electricalQuote.billableWeightGrams).toBe(1500);
    expect(electricalQuote.card.serviceCommissionEurCents).toBe(800);
    expect(electricalQuote.card.transportFeeEurCents).toBe(3300);
    expect(electricalQuote.forwarderCostEurCents).toBe(2700);
    expect(electricalQuote.card.deliveryFeeEurCents).toBe(fcfaToEurCents(2000));

    // 3. Article > 200€ (250€ = 25000 cents) -> palier 150-300€ (7% = 1750 cents), surcharge 10% = 2500 cents
    //    DOCUMENT 200g -> min 1kg = 35€ (3500 cents) + 2500 surcharge = 6000 cents
    //    HOME_DELIVERY_OWENDO_AKANDA = 3000 FCFA
    const highValueDocQuote = await engine.simulateQuote({
      items: [
        {
          title: "Dossier certifié",
          unitPriceEurCents: 25000,
          quantity: 1,
          estimatedWeightGrams: 200,
          category: "DOCUMENT",
        },
      ],
      originCountry: "FR",
      destinationCity: "OWENDO",
      receptionMode: "HOME_DELIVERY_OWENDO_AKANDA",
    });

    expect(highValueDocQuote.highValueSurchargeEurCents).toBe(2500);
    expect(highValueDocQuote.card.serviceCommissionEurCents).toBe(1750);
    expect(highValueDocQuote.card.transportFeeEurCents).toBe(6000);
    expect(highValueDocQuote.forwarderCostEurCents).toBe(5500);
    expect(highValueDocQuote.estimatedMarginEurCents).toBe(
      highValueDocQuote.card.serviceCommissionEurCents +
        highValueDocQuote.card.handlingFeeEurCents +
        highValueDocQuote.card.transportFeeEurCents -
        highValueDocQuote.forwarderCostEurCents,
    );
    expect(highValueDocQuote.card.deliveryFeeEurCents).toBe(fcfaToEurCents(3000));

    // 4. Palier 301–500€ (6%) et >500€ (5%) + COURIER_MEETING_LBV (1500 FCFA)
    const tier4Quote = await engine.simulateQuote({
      items: [
        {
          title: "Équipement studio",
          unitPriceEurCents: 40000,
          quantity: 1,
          estimatedWeightGrams: 1000,
          category: "BULKY",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "COURIER_MEETING_LBV",
    });
    expect(tier4Quote.card.serviceCommissionEurCents).toBe(2400);
    expect(tier4Quote.card.deliveryFeeEurCents).toBe(fcfaToEurCents(1500));

    const tier5Quote = await engine.simulateQuote({
      items: [
        {
          title: "Station complète",
          unitPriceEurCents: 60000,
          quantity: 1,
          estimatedWeightGrams: 1000,
          category: "STANDARD",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "RELAY_POINT",
    });
    expect(tier5Quote.card.serviceCommissionEurCents).toBe(3000);
  });

  it("applies the high-value surcharge only to each qualifying article, multiplied by quantity", async () => {
    const config = resolvePricingConfig({});
    const engine = new PricingEngine(new InMemoryPricingRepository(config), config);

    const quote = await engine.simulateQuote({
      items: [
        {
          title: "Accessoire électrique",
          unitPriceEurCents: 10000,
          quantity: 3,
          estimatedWeightGrams: 500,
          category: "ELECTRICAL",
        },
        {
          title: "Article de valeur",
          unitPriceEurCents: 25000,
          quantity: 2,
          estimatedWeightGrams: 500,
          category: "STANDARD",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "RELAY_POINT",
    });

    expect(quote.highValueSurchargeEurCents).toBe(5000);
  });

  it("lit les tarifs depuis le dépôt sans valeur codée en dur (mise à jour dynamique + surcharge env)", async () => {
    const config = resolvePricingConfig({
      PRICING_HANDLING_FEE_FCFA: "1000",
      PRICING_DELIVERY_RELAY_POINT_FCFA: "750",
    } as NodeJS.ProcessEnv);
    const repo = new InMemoryPricingRepository(config);
    const engine = new PricingEngine(repo, config);

    const before = await engine.simulateQuote({
      items: [
        {
          title: "Robe test",
          unitPriceEurCents: 3000,
          quantity: 1,
          estimatedWeightGrams: 1000,
          category: "STANDARD",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "RELAY_POINT",
    });
    expect(before.card.transportFeeEurCents).toBe(1800);
    expect(before.card.handlingFeeEurCents).toBe(fcfaToEurCents(1000));
    expect(before.card.deliveryFeeEurCents).toBe(fcfaToEurCents(750));

    // Modification dynamique de la règle STANDARD en base (18€/kg -> 25€/kg)
    repo.setRules([
      {
        id: "rule_custom",
        routeId: "route_fr_ga_solvia",
        parcelCategory: "STANDARD",
        forwarderCostPerKgEurCents: 1500,
        clientPricePerKgEurCents: 2500,
        minBillableWeightGrams: 1000,
        weightStepGrams: 500,
        highValueThresholdEurCents: 20000,
        highValueSurchargeBp: 1000,
      },
    ]);

    const after = await engine.simulateQuote({
      items: [
        {
          title: "Robe test",
          unitPriceEurCents: 3000,
          quantity: 1,
          estimatedWeightGrams: 1000,
          category: "STANDARD",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "RELAY_POINT",
    });
    expect(after.card.transportFeeEurCents).toBe(2500);
    expect(after.card.totalEurCents).toBe(before.card.totalEurCents + 700);
  });

  it("n'applique pas le seuil grande valeur STANDARD à un panier uniquement ELECTRICAL", async () => {
    const config = resolvePricingConfig({});
    const repo = new InMemoryPricingRepository(config);
    repo.setRules([
      {
        id: "rule_std",
        routeId: "route_fr_ga_solvia",
        parcelCategory: "STANDARD",
        forwarderCostPerKgEurCents: 1200,
        clientPricePerKgEurCents: 1800,
        minBillableWeightGrams: 1000,
        weightStepGrams: 500,
        highValueThresholdEurCents: 10000,
        highValueSurchargeBp: 2000,
      },
      {
        id: "rule_elec",
        routeId: "route_fr_ga_solvia",
        parcelCategory: "ELECTRICAL",
        forwarderCostPerKgEurCents: 1500,
        clientPricePerKgEurCents: 2200,
        minBillableWeightGrams: 1000,
        weightStepGrams: 500,
        highValueThresholdEurCents: 30000,
        highValueSurchargeBp: 500,
      },
    ]);
    const engine = new PricingEngine(repo, config);

    const quote = await engine.simulateQuote({
      items: [
        {
          title: "Appareil photo",
          unitPriceEurCents: 15000,
          quantity: 1,
          estimatedWeightGrams: 1000,
          category: "ELECTRICAL",
        },
      ],
      originCountry: "FR",
      destinationCity: "LIBREVILLE",
      receptionMode: "RELAY_POINT",
    });

    expect(quote.highValueSurchargeEurCents).toBe(0);
    expect(quote.card.transportFeeEurCents).toBe(2200);
  });

  it("rejette un devis dont le montant total est nul avec BadRequestException (400)", async () => {
    const config = resolvePricingConfig({
      PRICING_HANDLING_FEE_FCFA: "0",
      PRICING_DELIVERY_RELAY_POINT_FCFA: "0",
    } as NodeJS.ProcessEnv);
    const repo = new InMemoryPricingRepository(config);
    repo.setRules([
      {
        id: "rule_zero",
        routeId: "route_fr_ga_solvia",
        parcelCategory: "STANDARD",
        forwarderCostPerKgEurCents: 0,
        clientPricePerKgEurCents: 0,
        minBillableWeightGrams: 1000,
        weightStepGrams: 500,
        highValueThresholdEurCents: 20000,
        highValueSurchargeBp: 1000,
      },
    ]);
    const engine = new PricingEngine(repo, config);

    await expect(
      engine.simulateQuote({
        items: [
          {
            title: "Échantillon gratuit",
            unitPriceEurCents: 0,
            quantity: 1,
            estimatedWeightGrams: 500,
            category: "STANDARD",
          },
        ],
        originCountry: "FR",
        destinationCity: "LIBREVILLE",
        receptionMode: "RELAY_POINT",
      }),
    ).rejects.toThrowError(
      new BadRequestException("Le montant total du devis doit être strictement positif."),
    );
  });
});
