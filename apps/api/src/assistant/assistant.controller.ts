import { Body, Controller, Get, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { AuthService } from "../auth/auth.service.js";
import { type AuthenticatedRequest, Public } from "../auth/decorators.js";
import { AssistantService } from "./assistant.service.js";

@Controller("assistant")
export class AssistantController {
  constructor(
    @Inject(AssistantService)
    private readonly assistantService: AssistantService,
    @Inject(AuthService)
    private readonly authService: AuthService,
  ) {}

  @Public()
  @Get("config")
  getConfig() {
    return this.assistantService.getPublicConfig();
  }

  @Public()
  @Post("query")
  @HttpCode(200)
  async queryOmnibox(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    let actor = req.authUser ?? null;
    if (!actor) {
      try {
        const session = await this.authService.getSessionFromHeaders(req.headers);
        actor = session?.user ?? null;
      } catch {
        actor = null;
      }
    }
    return this.assistantService.queryOmnibox(actor, body);
  }
}
