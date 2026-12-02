import { Body, Controller, Get, Inject, Param, Post } from "@nestjs/common";
import { type AuthenticatedUser, CurrentUser } from "../auth/decorators.js";
import { UploadsService } from "./uploads.service.js";

@Controller("uploads")
export class UploadsController {
  constructor(
    @Inject(UploadsService)
    private readonly uploadsService: UploadsService,
  ) {}

  @Post("presign")
  async presignUpload(@CurrentUser() user: AuthenticatedUser, @Body() body: unknown) {
    return this.uploadsService.createPresignedUpload(user, body);
  }

  @Get(":id/presign")
  async presignDownload(@CurrentUser() user: AuthenticatedUser, @Param("id") mediaFileId: string) {
    return this.uploadsService.createPresignedDownload(user, mediaFileId);
  }
}
