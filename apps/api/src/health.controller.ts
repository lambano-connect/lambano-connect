import { BRAND_NAME, BRAND_PROMISE, EUR_TO_FCFA_RATE } from "@lambano/shared";
import { Controller, Get } from "@nestjs/common";
import { Public } from "./auth/decorators.js";

@Public()
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return {
      status: "ok",
      service: BRAND_NAME,
      promise: BRAND_PROMISE,
      eurToFcfaRate: EUR_TO_FCFA_RATE,
      timestamp: new Date().toISOString(),
    };
  }
}
