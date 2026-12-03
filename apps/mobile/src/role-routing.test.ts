import { describe, expect, it } from "vitest";
import {
  getOperatorScopeLabel,
  isOperatorRole,
  isRouteAllowedForRole,
  resolveLandingRoute,
} from "./lib/role-routing";

describe("role-routing", () => {
  it("isole strictement operator_fr et operator_ga sur la vue O1 sans onglets client", () => {
    for (const role of ["operator_fr", "operator_ga"] as const) {
      expect(isOperatorRole(role)).toBe(true);
      expect(resolveLandingRoute(role)).toBe("/(operator)");
      expect(isRouteAllowedForRole(role, ["(operator)"])).toBe(true);
      expect(isRouteAllowedForRole(role, ["(client)", "(tabs)"])).toBe(false);
      expect(isRouteAllowedForRole(role, ["connexion"])).toBe(false);
    }
    expect(getOperatorScopeLabel("operator_fr")).toBe("Opérateur France");
    expect(getOperatorScopeLabel("operator_ga")).toBe("Opérateur Gabon");
  });

  it("dirige client, invité et admin vers l'accueil client et bloque /(operator)", () => {
    for (const role of ["client", "admin", null, undefined] as const) {
      expect(isOperatorRole(role)).toBe(false);
      expect(resolveLandingRoute(role)).toBe("/(client)/(tabs)");
      expect(isRouteAllowedForRole(role, ["(client)", "(tabs)"])).toBe(true);
      expect(isRouteAllowedForRole(role, ["(operator)"])).toBe(false);
    }
  });
});
