import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { type AuthenticatedUser, CurrentUser, Roles } from "../auth/decorators.js";
import { PaymentsService } from "../payments/payments.service.js";
import { AdminService } from "./admin.service.js";

@Roles("admin")
@Controller("admin")
export class AdminController {
  constructor(
    @Inject(AdminService)
    private readonly adminService: AdminService,
    @Inject(PaymentsService)
    private readonly paymentsService: PaymentsService,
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

  @Get("payments")
  async listPayments(@Query("status") status?: string) {
    return this.paymentsService.listPaymentsForAdmin(status);
  }

  @Post("payments/:paymentId/confirm")
  @HttpCode(200)
  async confirmPayment(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("paymentId") paymentId: string,
    @Body() body: unknown,
  ) {
    return this.paymentsService.confirmManualPayment(actor.id, paymentId, body);
  }

  @Post("payments/:paymentId/reject")
  @HttpCode(200)
  async rejectPayment(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("paymentId") paymentId: string,
    @Body() body: unknown,
  ) {
    return this.paymentsService.rejectManualPayment(actor.id, paymentId, body);
  }
}
