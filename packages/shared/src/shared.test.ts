import { describe, expect, it } from "vitest";
import {
  canTransitionOrderStatus,
  classifyOmniboxInput,
  eurCentsToFcfa,
  fcfaToEurCents,
  formatEurCents,
  formatFcfa,
  formatOrderNumber,
  LAMBANO_MCP_TOOLS,
  ORDER_STATUSES,
  ShopPurchaseRequestSchema,
  SimulateQuoteToolInputSchema,
} from "./index";

describe("@lambano/shared", () => {
  it("convertit et formate les montants EUR <-> FCFA selon le brief (12 500 FCFA <-> 19,06 €)", () => {
    expect(eurCentsToFcfa(1906)).toBe(12503);
    expect(fcfaToEurCents(12500)).toBe(1906);
    expect(formatFcfa(12500)).toBe("12 500 FCFA");
    expect(formatEurCents(1906)).toBe("19,06 €");
  });

  it("valide les 10 statuts de commande et bloque les transitions illégales", () => {
    expect(ORDER_STATUSES).toHaveLength(10);
    expect(canTransitionOrderStatus("REQUEST_RECEIVED", "QUOTE_READY", "admin")).toBe(true);
    expect(canTransitionOrderStatus("REQUEST_RECEIVED", "DELIVERED", "admin")).toBe(false);
    expect(canTransitionOrderStatus("ORDER_CONFIRMED", "RECEIVED_IN_FRANCE", "operator_fr")).toBe(
      true,
    );
    expect(canTransitionOrderStatus("ORDER_CONFIRMED", "RECEIVED_IN_FRANCE", "client")).toBe(false);
  });

  it("formate les numéros de commande LAM-YYYY-NNNN et valide le schéma C3", () => {
    expect(formatOrderNumber(2026, 1)).toBe("LAM-2026-0001");
    const parsed = ShopPurchaseRequestSchema.safeParse({
      productUrl: "https://www.zara.com/fr/fr/robe-p12345.html",
      quantity: 1,
      receptionMode: "RELAY_POINT",
    });
    expect(parsed.success).toBe(true);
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
