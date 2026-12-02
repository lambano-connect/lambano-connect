import { Body, Controller, Get, Inject, Param, Post } from "@nestjs/common";
import { type AuthenticatedUser, CurrentUser, Roles } from "../auth/decorators.js";
import { PaymentsService } from "../payments/payments.service.js";

@Controller("orders")
export class OrdersController {
  constructor(
    @Inject(PaymentsService)
    private readonly paymentsService: PaymentsService,
  ) {}

  @Get(":orderId")
  async getOrder(@CurrentUser() user: AuthenticatedUser, @Param("orderId") orderId: string) {
    return this.paymentsService.getOrderDetails(user, orderId);
  }

  @Roles("client", "admin")
  @Post(":orderId/payments/manual")
  async submitManualPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param("orderId") orderId: string,
    @Body() body: unknown,
  ) {
    return this.paymentsService.submitManualPayment(user, orderId, body);
  }
}
