import { Body, Controller, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { type AuthenticatedUser, CurrentUser, Public, Roles } from "../auth/decorators.js";
import { PaymentsService } from "./payments.service.js";

interface WebhookNodeRequest {
  headers: Record<string, string | string[] | undefined>;
  rawBody?: Buffer | string;
  body?: unknown;
}

@Controller("payments")
export class PaymentsController {
  constructor(
    @Inject(PaymentsService)
    private readonly paymentsService: PaymentsService,
  ) {}

  @Public()
  @Post("webhook")
  @HttpCode(200)
  async receiveWebhook(@Req() req: WebhookNodeRequest, @Body() body: unknown) {
    return this.paymentsService.handleWebhook({
      headers: req.headers ?? {},
      rawBody: req.rawBody,
      body,
    });
  }

  @Roles("client", "admin")
  @Post("initiate")
  async initiatePayment(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.paymentsService.initiateActiveGatewayPayment(user, body);
  }
}
