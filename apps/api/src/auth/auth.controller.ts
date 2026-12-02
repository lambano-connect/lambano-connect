import type { IncomingMessage, ServerResponse } from "node:http";
import { All, Controller, Inject, Req, Res } from "@nestjs/common";
import { AuditLogService } from "./audit-log.service.js";
import { AuthService } from "./auth.service.js";
import { Public } from "./decorators.js";
import { LoginRateLimiterService } from "./rate-limiter.service.js";

const SIGN_IN_PATHS = new Set([
  "/api/auth/sign-in/email",
  "/api/auth/sign-in/phone",
  "/api/auth/sign-in/identifier",
]);

interface RequestWithParsedBody extends IncomingMessage {
  body?: unknown;
}

function extractClientIp(req: IncomingMessage): string | undefined {
  const xff = req.headers["x-forwarded-for"];
  if (Array.isArray(xff) && xff.length > 0) {
    return xff[0]?.split(",")[0]?.trim();
  }
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0]?.trim();
  }
  return req.socket?.remoteAddress;
}

function extractLoginIdentifier(pathname: string, body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const record = body as Record<string, unknown>;
  if (pathname.endsWith("/email")) {
    return typeof record.email === "string" ? record.email : "";
  }
  if (pathname.endsWith("/phone")) {
    return typeof record.phone === "string" ? record.phone : "";
  }
  return typeof record.identifier === "string" ? record.identifier : "";
}

@Public()
@Controller("api/auth")
export class AuthController {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService,
    @Inject(LoginRateLimiterService)
    private readonly rateLimiter: LoginRateLimiterService,
    @Inject(AuditLogService)
    private readonly auditLog: AuditLogService,
  ) {}

  @All("{*path}")
  async handleAuth(@Req() req: RequestWithParsedBody, @Res() res: ServerResponse): Promise<void> {
    const pathname = new URL(req.url ?? "/api/auth", "http://localhost").pathname;
    const isSignIn = req.method === "POST" && SIGN_IN_PATHS.has(pathname);

    if (!isSignIn) {
      await this.authService.handler(req, res);
      return;
    }

    const identifier = extractLoginIdentifier(pathname, req.body);
    const ip = extractClientIp(req);

    const preCheck = await this.rateLimiter.checkAllowed(identifier, ip);
    if (!preCheck.allowed) {
      await this.auditLog.record({
        actorUserId: null,
        action: "auth.login_blocked",
        entityType: "auth",
        entityId: identifier || ip || "unknown",
        after: {
          ip: ip ?? null,
          failures: preCheck.failures,
          retryAfterSeconds: preCheck.retryAfterSeconds,
        },
      });
      res.statusCode = 429;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Retry-After", String(preCheck.retryAfterSeconds));
      res.end(
        JSON.stringify({
          code: "TOO_MANY_REQUESTS",
          message: "Trop de tentatives de connexion échouées. Compte temporairement bloqué.",
          retryAfterSeconds: preCheck.retryAfterSeconds,
        }),
      );
      return;
    }

    await this.authService.handler(req, res);

    if (res.statusCode >= 200 && res.statusCode < 300) {
      await this.rateLimiter.reset(identifier, ip);
    } else if (res.statusCode === 401) {
      const updated = await this.rateLimiter.recordFailure(identifier, ip);
      if (!updated.allowed) {
        await this.auditLog.record({
          actorUserId: null,
          action: "auth.login_blocked",
          entityType: "auth",
          entityId: identifier || ip || "unknown",
          after: {
            ip: ip ?? null,
            failures: updated.failures,
            retryAfterSeconds: updated.retryAfterSeconds,
          },
        });
      }
    }
  }
}
