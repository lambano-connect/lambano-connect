import type { UserRole } from "@lambano/shared";
import { Controller, Get } from "@nestjs/common";
import { type AuthenticatedUser, CurrentUser, Roles } from "../auth/decorators.js";

const OPERATOR_ACTIONS_BY_ROLE: Record<Exclude<UserRole, "client">, readonly string[]> = {
  operator_fr: ["receive_france", "weigh_parcel", "ship_transit"],
  operator_ga: ["receive_gabon", "mark_available", "deliver_parcel"],
  admin: [
    "receive_france",
    "weigh_parcel",
    "ship_transit",
    "receive_gabon",
    "mark_available",
    "deliver_parcel",
  ],
};

@Roles("operator_fr", "operator_ga", "admin")
@Controller("operator")
export class LogisticsController {
  @Get("parcels")
  listParcels(@CurrentUser() user: AuthenticatedUser) {
    const role = user.role === "client" ? "operator_fr" : user.role;
    return {
      ok: true,
      scope: user.role,
      allowedActions: OPERATOR_ACTIONS_BY_ROLE[role],
      parcels: [],
    };
  }
}
