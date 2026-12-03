import type { UserRole } from "@lambano/shared";

export type AppLandingRoute = "/(operator)" | "/(client)/(tabs)";

export function isOperatorRole(role?: UserRole | string | null): boolean {
  return role === "operator_fr" || role === "operator_ga";
}

export function resolveLandingRoute(role?: UserRole | string | null): AppLandingRoute {
  return isOperatorRole(role) ? "/(operator)" : "/(client)/(tabs)";
}

export function isRouteAllowedForRole(
  role: UserRole | string | null | undefined,
  segments: readonly string[],
): boolean {
  const rootSegment = segments[0];
  if (isOperatorRole(role)) {
    return rootSegment === "(operator)";
  }
  return rootSegment !== "(operator)";
}

export function getOperatorScopeLabel(role?: UserRole | string | null): string {
  if (role === "operator_fr") {
    return "Opérateur France";
  }
  if (role === "operator_ga") {
    return "Opérateur Gabon";
  }
  if (role === "admin") {
    return "Administrateur";
  }
  return "Opérateur";
}
