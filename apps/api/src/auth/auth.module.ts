import { Global, Module } from "@nestjs/common";
import { AUDIT_LOG_WRITER_TOKEN, AuditLogService } from "./audit-log.service.js";
import { AuthController } from "./auth.controller.js";
import { AuthGuard } from "./auth.guard.js";
import { AUTH_OPTIONS_TOKEN, AuthService } from "./auth.service.js";
import { LoginRateLimiterService, RATE_LIMIT_STORE_TOKEN } from "./rate-limiter.service.js";
import { RolesGuard } from "./roles.guard.js";

@Global()
@Module({
  controllers: [AuthController],
  providers: [
    { provide: AUTH_OPTIONS_TOKEN, useValue: undefined },
    { provide: AUDIT_LOG_WRITER_TOKEN, useValue: undefined },
    { provide: RATE_LIMIT_STORE_TOKEN, useValue: undefined },
    AuditLogService,
    LoginRateLimiterService,
    AuthService,
    AuthGuard,
    RolesGuard,
  ],
  exports: [AuditLogService, LoginRateLimiterService, AuthService, AuthGuard, RolesGuard],
})
export class AuthModule {}
