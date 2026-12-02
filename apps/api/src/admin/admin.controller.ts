import { Body, Controller, Get, Inject, Param, Patch } from "@nestjs/common";
import { type AuthenticatedUser, CurrentUser, Roles } from "../auth/decorators.js";
import { AdminService } from "./admin.service.js";

@Roles("admin")
@Controller("admin")
export class AdminController {
  constructor(
    @Inject(AdminService)
    private readonly adminService: AdminService,
  ) {}

  @Get("overview")
  getOverview(@CurrentUser() user: AuthenticatedUser) {
    return {
      ok: true,
      scope: "admin",
      actor: {
        id: user.id,
        role: user.role,
      },
      modules: ["orders", "quotes", "payments", "tariffs", "users", "disputes"],
    };
  }

  @Patch("users/:id/role")
  async updateUserRole(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") targetUserId: string,
    @Body() body: { role?: unknown },
  ) {
    return this.adminService.updateUserRole(actor.id, targetUserId, body?.role);
  }
}
