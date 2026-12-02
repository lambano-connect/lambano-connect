import { describe, expect, it } from "vitest";
import {
  ALLOWED_TRANSITIONS,
  type AnyOrderStatus,
  CartItemSchema,
  CartSchema,
  CatalogProductSchema,
  canTransition,
  canTransitionOrderStatus,
  classifyOmniboxInput,
  EUR_TO_FCFA_RATE,
  eurCentsToFcfa,
  fcfaToEurCents,
  formatEurCents,
  formatFcfa,
  formatOrderNumber,
  LAMBANO_MCP_TOOLS,
  ORDER_STATUSES,
  OrderNumberSchema,
  PARALLEL_ORDER_STATUSES,
  QUOTE_STATUS_META,
  QUOTE_STATUSES,
  RECEPTION_MODE_LABELS,
  ReceptionModeSchema,
  SendParcelRequestSchema,
  ShopPurchaseRequestSchema,
  SimulateQuoteToolInputSchema,
  USER_ROLES,
  UserRoleSchema,
} from "./index.js";

describe("@lambano/shared", () => {
  it("convertit et formate les montants EUR <-> FCFA selon le brief (12 500 FCFA <-> 19,06 €)", () => {
    expect(EUR_TO_FCFA_RATE).toBe(655.957);
    expect(eurCentsToFcfa(1906)).toBe(12503);
    expect(fcfaToEurCents(12500)).toBe(1906);

    // Formatage fr-FR avec espace fine insécable (\u202f) et espace insécable (\u00a0)
    expect(formatFcfa(12500)).toBe("12\u202f500\u00a0FCFA");
    expect(formatEurCents(1906)).toBe("19,06\u00a0€");
    expect(formatEurCents(190600)).toBe("1\u202f906,00\u00a0€");

    // Cas limites : 0, -0, négatifs
    expect(formatFcfa(0)).toBe("0\u00a0FCFA");
    expect(formatFcfa(-0)).toBe("0\u00a0FCFA");
    expect(formatFcfa(-12500)).toBe("-12\u202f500\u00a0FCFA");
    expect(formatEurCents(0)).toBe("0,00\u00a0€");
    expect(formatEurCents(-0)).toBe("0,00\u00a0€");
    expect(formatEurCents(-1906)).toBe("-19,06\u00a0€");
  });

  it("valide les 10 statuts, les 4 statuts parallèles, les 5 statuts de devis et les transitions par rôle", () => {
    expect(ORDER_STATUSES).toHaveLength(10);
    expect(PARALLEL_ORDER_STATUSES).toEqual([
      "WEIGHT_TOPUP_REQUESTED",
      "DISPUTE_OPEN",
      "CANCELLED",
      "REFUNDED",
    ]);
    expect(QUOTE_STATUSES).toEqual([
      "PENDING_VALIDATION",
      "SENT",
      "ACCEPTED",
      "EXPIRED",
      "REFUSED",
    ]);
    expect(Object.keys(QUOTE_STATUS_META)).toEqual([...QUOTE_STATUSES]);
    expect(ALLOWED_TRANSITIONS.REFUNDED).toEqual([]);

    expect(canTransition("REQUEST_RECEIVED", "QUOTE_READY", "admin")).toBe(true);
    expect(canTransitionOrderStatus("REQUEST_RECEIVED", "QUOTE_READY", "admin")).toBe(true);
    expect(canTransition("REQUEST_RECEIVED", "DELIVERED", "admin")).toBe(false);
    expect(canTransition("REFUNDED", "DELIVERED", "admin")).toBe(false);
    expect(canTransition("UNKNOWN_STATUS" as AnyOrderStatus, "QUOTE_READY", "admin")).toBe(false);

    // Restrictions par rôle
    expect(canTransition("QUOTE_READY", "PAYMENT_VERIFICATION", "client")).toBe(true);
    expect(canTransition("ORDER_CONFIRMED", "RECEIVED_IN_FRANCE", "client")).toBe(false);
    expect(canTransition("ORDER_CONFIRMED", "RECEIVED_IN_FRANCE", "operator_fr")).toBe(true);
    expect(canTransition("IN_TRANSIT", "ARRIVED_IN_GABON", "operator_fr")).toBe(false);
    expect(canTransition("IN_TRANSIT", "ARRIVED_IN_GABON", "operator_ga")).toBe(true);
    expect(canTransition("REQUEST_RECEIVED", "QUOTE_READY", "operator_ga")).toBe(false);

    expect(USER_ROLES).toEqual(["client", "operator_fr", "operator_ga", "admin"]);
    expect(UserRoleSchema.safeParse("operator_fr").success).toBe(true);
    expect(UserRoleSchema.safeParse("superadmin").success).toBe(false);
  });

  it("valide le format LAM-YYYY-NNNN, les modes de réception et les schémas C3/C4", () => {
    expect(formatOrderNumber(2026, 1)).toBe("LAM-2026-0001");
    expect(OrderNumberSchema.safeParse("LAM-2026-0001").success).toBe(true);
    expect(OrderNumberSchema.safeParse("LAM-26-0001").success).toBe(false);
    expect(OrderNumberSchema.safeParse("ORD-2026-0001").success).toBe(false);

    expect(Object.keys(RECEPTION_MODE_LABELS)).toEqual(ReceptionModeSchema.options);

    expect(
      ShopPurchaseRequestSchema.safeParse({
        productUrl: "https://www.zara.com/fr/fr/robe-p12345.html",
        quantity: 1,
        receptionMode: "RELAY_POINT",
      }).success,
    ).toBe(true);
    expect(
      ShopPurchaseRequestSchema.safeParse({
        quantity: 1,
        receptionMode: "RELAY_POINT",
      }).success,
    ).toBe(false);

    expect(
      SendParcelRequestSchema.safeParse({
        category: "ELECTRICAL",
        estimatedWeightKg: 2.5,
        declaredValueEurCents: 15000,
        contentsDescription: "Ordinateur portable reconditionné",
        recipientName: "Jean Mbadinga",
        recipientPhone: "+24107000000",
        receptionMode: "HOME_DELIVERY_LBV",
      }).success,
    ).toBe(true);
    expect(
      SendParcelRequestSchema.safeParse({
        category: "STANDARD",
        estimatedWeightKg: -1,
        declaredValueEurCents: 1000,
        contentsDescription: "Colis invalide",
        recipientName: "Jean",
        recipientPhone: "+24107000000",
        receptionMode: "RELAY_POINT",
      }).success,
    ).toBe(false);
  });

  it("valide CatalogProductSchema (avec devise marchande) et CartSchema / CartItemSchema", () => {
    const product = CatalogProductSchema.parse({
      id: "prod_1",
      marketplace: "SHEIN",
      externalId: "sh-12345",
      sourceUrl: "https://www.shein.com/robe-p-12345.html",
      title: "Robe midi noire",
      images: ["https://cdn.example.com/robe.jpg"],
      merchantPriceEurCents: 2499,
      lastSyncedAt: "2026-12-02T10:00:00.000Z",
    });
    expect(product.merchantCurrency).toBe("EUR");

    expect(
      CartItemSchema.safeParse({
        id: "ci_1",
        catalogProductId: "prod_1",
        title: "Robe midi noire",
        quantity: 2,
        size: "M",
        unitPriceEurCents: 2499,
        estimatedWeightGrams: 450,
      }).success,
    ).toBe(true);

    expect(
      CartItemSchema.safeParse({
        id: "ci_2",
        sourceUrl: "https://www.zara.com/fr/fr/veste-p99.html",
        title: "Veste Zara",
        unitPriceEurCents: 5990,
      }).success,
    ).toBe(true);

    // Ni catalogProductId ni sourceUrl -> rejeté
    expect(
      CartItemSchema.safeParse({
        id: "ci_invalid",
        title: "Article orphelin",
        unitPriceEurCents: 1000,
      }).success,
    ).toBe(false);

    const cart = CartSchema.parse({
      id: "cart_1",
      userId: "user_1",
      items: [
        {
          id: "ci_1",
          catalogProductId: "prod_1",
          title: "Robe midi noire",
          unitPriceEurCents: 2499,
        },
      ],
      updatedAt: "2026-12-02T10:05:00.000Z",
    });
    expect(cart.receptionMode).toBe("RELAY_POINT");
    expect(cart.items).toHaveLength(1);
  });

  it("expose les 5 outils MCP en lecture seule et route l'Omnibox C3 (URL vs langage naturel)", () => {
    expect(Object.values(LAMBANO_MCP_TOOLS).every((tool) => tool.readOnly === true)).toBe(true);
    expect(classifyOmniboxInput("https://www.shein.com/item-123.html")).toEqual({
      kind: "url",
      url: "https://www.shein.com/item-123.html",
    });
    expect(
      classifyOmniboxInput("Je cherche des baskets Nike pointure 42 livrées à Libreville"),
    ).toEqual({
      kind: "natural_language",
      query: "Je cherche des baskets Nike pointure 42 livrées à Libreville",
    });
    const quoteSim = SimulateQuoteToolInputSchema.safeParse({
      items: [
        {
          title: "Baskets Nike Air Force 1",
          unitPriceEurCents: 11000,
          quantity: 1,
          estimatedWeightGrams: 1100,
          category: "STANDARD",
        },
      ],
      receptionMode: "RELAY_POINT",
    });
    expect(quoteSim.success).toBe(true);
  });
});
