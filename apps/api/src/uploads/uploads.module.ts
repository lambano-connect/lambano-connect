import { Module } from "@nestjs/common";
import {
  R2_PRESIGN_FN_TOKEN,
  R2_STORAGE_CONFIG_TOKEN,
  R2StorageService,
} from "./r2-storage.service.js";
import { UploadsController } from "./uploads.controller.js";
import { UPLOADS_REPOSITORY_TOKEN } from "./uploads.repository.js";
import { UploadsService } from "./uploads.service.js";

@Module({
  controllers: [UploadsController],
  providers: [
    { provide: R2_STORAGE_CONFIG_TOKEN, useValue: undefined },
    { provide: R2_PRESIGN_FN_TOKEN, useValue: undefined },
    { provide: UPLOADS_REPOSITORY_TOKEN, useValue: undefined },
    R2StorageService,
    UploadsService,
  ],
  exports: [R2StorageService, UploadsService],
})
export class UploadsModule {}
