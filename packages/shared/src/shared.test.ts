import { describe, expect, it } from "vitest";
import {
  canTransitionOrderStatus,
  eurCentsToFcfa,
  fcfaToEurCents,
  formatEurCents,
  formatFcfa,
  formatOrderNumber,
  ORDER_STATUSES,
  ShopPurchaseRequestSchema,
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
});
