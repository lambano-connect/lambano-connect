import "reflect-metadata";
import { BadRequestException, Controller, ForbiddenException, Get, Req } from "@nestjs/common";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import * as Sentry from "@sentry/nestjs";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../app.module.js";
import { AUDIT_LOG_WRITER_TOKEN, InMemoryAuditLogWriter } from "../auth/audit-log.service.js";
import { AUTH_OPTIONS_TOKEN } from "../auth/auth.service.js";
import { type AuthenticatedRequest, Public } from "../auth/decorators.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "../auth/rate-limiter.service.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import {
  API_ERROR_REPORTER_TOKEN,
  type ApiErrorCaptureContext,
  type ApiErrorReporter,
  captureApiException,
  initApiSentry,
  resetApiSentryStateForTesting,
  resolveApiSentryConfig,
  type SentryLikeClient,
} from "./sentry.js";

@Public()
@Controller("test-observability")
class TestObservabilityController {
  @Get("bad-request")
  badRequest() {
    throw new BadRequestException("Paramètre invalide");
  }

  @Get("forbidden")
  forbidden() {
    throw new ForbiddenException("Accès refusé");
  }

  @Get("crash")
  crash(@Req() req: AuthenticatedRequest) {
    req.authUser = {
      id: "usr_internal_99",
      email: "241062001122@phone.lambano.internal",
      name: "Grace Mba",
      role: "client",
      phone: "+241062001122",
    };
    throw new Error("Crash DB pour +241062001122");
  }
}

describe("@lambano/api — Sentry observability & RGPD scrubbing", () => {
  beforeEach(() => {
    resetApiSentryStateForTesting();
  });

  it("désactive Sentry par défaut en développement/test ou sans DSN", () => {
    const devResult = initApiSentry({
      NODE_ENV: "development",
      SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
    } as NodeJS.ProcessEnv);
    expect(devResult.initialized).toBe(false);
    expect(devResult.config.enabled).toBe(false);
    expect(devResult.config.environment).toBe("development");

    const testResult = initApiSentry({
      NODE_ENV: "test",
      SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
    } as NodeJS.ProcessEnv);
    expect(testResult.initialized).toBe(false);

    const missingDsn = resolveApiSentryConfig({
      NODE_ENV: "production",
      SENTRY_DSN: "",
    } as NodeJS.ProcessEnv);
    expect(missingDsn.enabled).toBe(false);

    const sharedFlagOnly = resolveApiSentryConfig({
      NODE_ENV: "production",
      SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
      OBSERVABILITY_ENABLED: "true",
    } as NodeJS.ProcessEnv);
    expect(sharedFlagOnly.enabled).toBe(false);

    for (const SENTRY_ENABLED of ["", " ", "unexpected"]) {
      expect(
        resolveApiSentryConfig({
          NODE_ENV: "production",
          SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
          SENTRY_ENABLED,
        } as NodeJS.ProcessEnv).enabled,
      ).toBe(false);
    }

    for (const SENTRY_ENABLED of ["true", "1", "on"]) {
      expect(
        resolveApiSentryConfig({
          NODE_ENV: "production",
          SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
          SENTRY_ENABLED,
        } as NodeJS.ProcessEnv).enabled,
      ).toBe(true);
    }
  });

  it("initialise Sentry en production avec sendDefaultPii=false, release, environment et beforeSend RGPD", () => {
    const initSpy = vi.fn();
    const mockClient: SentryLikeClient = {
      init: initSpy,
      withScope: vi.fn(),
      captureException: vi.fn(),
    };

    const result = initApiSentry(
      {
        NODE_ENV: "production",
        SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
        SENTRY_ENABLED: "true",
        SENTRY_ENVIRONMENT: "staging",
        SENTRY_RELEASE: "api@1.2.3",
      } as NodeJS.ProcessEnv,
      mockClient,
    );

    expect(result.initialized).toBe(true);
    expect(initSpy).toHaveBeenCalledTimes(1);

    const initOptions = initSpy.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(initOptions.environment).toBe("staging");
    expect(initOptions.release).toBe("api@1.2.3");
    expect(initOptions.sendDefaultPii).toBe(false);

    const beforeSend = initOptions.beforeSend as (
      event: Record<string, unknown>,
    ) => Record<string, unknown>;
    const scrubbedEvent = beforeSend({
      user: {
        id: "usr_42",
        email: "alice@example.com",
        phone: "+241062001122",
        name: "Alice",
      },
      request: {
        headers: {
          authorization: "Bearer secret-jwt",
          cookie: "sid=abc",
          "content-type": "application/json",
        },
        url: "https://api.lambano.test/payments?token=secret123",
        data: { payerPhone: "+241062001122", orderId: "ord_42" },
      },
    });

    const serialized = JSON.stringify(scrubbedEvent);
    expect(serialized).not.toContain("alice@example.com");
    expect(serialized).not.toContain("+241062001122");
    expect(serialized).not.toContain("secret-jwt");
    expect(serialized).not.toContain("secret123");
    expect(scrubbedEvent.user).toEqual({ id: "usr_42" });
  });

  it("attache uniquement user.id dans captureApiException et reste un no-op quand désactivé", () => {
    const scopeMock = {
      setUser: vi.fn(),
      setTag: vi.fn(),
      setExtras: vi.fn(),
    };
    const captureSpy = vi.fn();
    const mockClient: SentryLikeClient = {
      init: vi.fn(),
      withScope: (cb) => cb(scopeMock),
      captureException: captureSpy,
    };

    const skipped = captureApiException(
      new Error("Dev error"),
      { userId: "usr_1", route: "/orders?token=secret" },
      mockClient,
      { NODE_ENV: "development", SENTRY_DSN: "https://public@sentry.io/1" } as NodeJS.ProcessEnv,
    );
    expect(skipped).toBe(false);
    expect(captureSpy).not.toHaveBeenCalled();

    const captured = captureApiException(
      new Error("Prod crash"),
      {
        userId: "usr_42",
        method: "post",
        route: "/orders/ord_1?token=secret&phone=+241062001122",
        statusCode: 500,
        extra: { email: "user@example.com", orderId: "ord_1" },
      },
      mockClient,
      {
        NODE_ENV: "production",
        SENTRY_DSN: "https://public@sentry.io/1",
        SENTRY_ENABLED: "true",
      } as NodeJS.ProcessEnv,
    );

    expect(captured).toBe(true);
    expect(scopeMock.setUser).toHaveBeenCalledWith({ id: "usr_42" });
    expect(scopeMock.setTag).toHaveBeenCalledWith("http.method", "POST");
    expect(scopeMock.setTag).toHaveBeenCalledWith("http.route", "/orders/ord_1");
    expect(scopeMock.setTag).toHaveBeenCalledWith("http.status_code", "500");
    expect(scopeMock.setExtras).toHaveBeenCalledWith({
      email: "[REDACTED]",
      orderId: "ord_1",
    });
    expect(captureSpy).toHaveBeenCalledTimes(1);
  });

  describe("Intégration NodeAdapter + SentryExceptionFilter", () => {
    let app: NestNodeApplication;
    const capturedCalls: Array<{ error: unknown; context?: ApiErrorCaptureContext }> = [];

    beforeAll(async () => {
      const memoryDb: MemoryDB = { user: [], session: [], account: [], verification: [] };
      const spyReporter: ApiErrorReporter = {
        captureException(error, context) {
          capturedCalls.push({ error, context });
        },
      };

      const moduleRef = await Test.createTestingModule({
        imports: [AppModule],
        controllers: [TestObservabilityController],
      })
        .overrideProvider(DB_CONNECTION_TOKEN)
        .useValue(null)
        .overrideProvider(DB_TOKEN)
        .useValue(null)
        .overrideProvider(AUDIT_LOG_WRITER_TOKEN)
        .useValue(new InMemoryAuditLogWriter())
        .overrideProvider(RATE_LIMIT_STORE_TOKEN)
        .useValue(new InMemoryRateLimitStore())
        .overrideProvider(AUTH_OPTIONS_TOKEN)
        .useValue({
          databaseAdapter: memoryAdapter(memoryDb),
          secret: "test-secret-lambano-connect-32-chars-minimum",
          baseURL: "http://localhost:4000",
          trustedOrigins: ["http://localhost:3000"],
        })
        .overrideProvider(API_ERROR_REPORTER_TOKEN)
        .useValue(spyReporter)
        .compile();

      app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    beforeEach(() => {
      capturedCalls.length = 0;
    });

    it("ignore les erreurs HTTP 4xx et capture uniquement les erreurs 5xx avec userId sans PII", async () => {
      const res400 = await app.inject({
        method: "GET",
        url: "/test-observability/bad-request",
      });
      expect(res400.statusCode).toBe(400);
      expect(capturedCalls).toHaveLength(0);

      const res403 = await app.inject({
        method: "GET",
        url: "/test-observability/forbidden",
      });
      expect(res403.statusCode).toBe(403);
      expect(capturedCalls).toHaveLength(0);

      const res500 = await app.inject({
        method: "GET",
        url: "/test-observability/crash?token=secret&phone=+241062001122",
      });
      expect(res500.statusCode).toBe(500);
      expect(capturedCalls).toHaveLength(1);
      expect(capturedCalls[0]?.context?.userId).toBe("usr_internal_99");
      expect(capturedCalls[0]?.context?.statusCode).toBe(500);

      const serializedContext = JSON.stringify(capturedCalls[0]?.context);
      expect(serializedContext).not.toContain("Grace Mba");
      expect(serializedContext).not.toContain("@phone.lambano.internal");
    });
  });

  it("scrubbe server_name, extra.payer_name et stacktrace.frames dans de véritables enveloppes @sentry/nestjs", async () => {
    const capturedEvents: Array<Record<string, unknown>> = [];
    const prodEnv = {
      NODE_ENV: "production",
      SENTRY_DSN: "https://public@sentry.ingest.sentry.io/123",
      SENTRY_ENVIRONMENT: "production",
      SENTRY_RELEASE: "api@test-r2",
      SENTRY_ENABLED: "true",
    } as NodeJS.ProcessEnv;

    const initResult = initApiSentry(prodEnv);
    expect(initResult.initialized).toBe(true);

    const client = Sentry.getClient();
    const transport = client?.getTransport();
    if (!transport) {
      throw new Error("Expected @sentry/nestjs client transport to be initialized");
    }

    const originalSend = transport.send.bind(transport);
    transport.send = vi.fn(async (envelope: Parameters<typeof originalSend>[0]) => {
      const items = envelope[1];
      for (const item of items) {
        const [header, payload] = item as [{ type?: string }, Record<string, unknown>];
        if (header?.type === "event") {
          capturedEvents.push(payload);
        }
      }
      return { statusCode: 200 };
    });

    try {
      const error = new Error("Crash pour alice@example.com +24106123456");
      error.stack = [
        "Error: Crash pour alice@example.com +24106123456",
        "    at processOrder (/app/users/alice%40example.com/orders.ts?auth_token=secret123:10:5)",
      ].join("\n");

      const sent = captureApiException(
        error,
        {
          userId: "usr_probe_77",
          method: "POST",
          route: "/orders/alice@example.com?auth_token=secret999",
          statusCode: 500,
          extra: {
            payer_name: "Grace Mba",
            proof_url: "https://r2.ga/proof.webp",
            client_ip: "197.214.1.2",
            orderId: "ord_probe_1",
          },
        },
        undefined,
        prodEnv,
      );
      expect(sent).toBe(true);

      await Sentry.flush(2000);
      expect(capturedEvents).toHaveLength(1);

      const event = capturedEvents[0];
      if (!event) {
        throw new Error("Expected captured Sentry event");
      }
      expect(event.server_name).toBeUndefined();
      expect(event.user).toEqual({ id: "usr_probe_77" });
      expect(event.extra).toEqual({
        payer_name: "[REDACTED]",
        proof_url: "[REDACTED]",
        client_ip: "[REDACTED]",
        orderId: "ord_probe_1",
      });

      const exceptionValues = (
        event.exception as {
          values?: Array<{
            value?: string;
            stacktrace?: { frames?: Array<{ filename?: string; abs_path?: string }> };
          }>;
        }
      )?.values;
      expect(exceptionValues?.[0]?.value).not.toContain("alice@example.com");
      expect(exceptionValues?.[0]?.value).not.toContain("+24106123456");

      const serialized = JSON.stringify(event);
      expect(serialized).not.toContain("Grace Mba");
      expect(serialized).not.toContain("alice@example.com");
      expect(serialized).not.toContain("alice%40example.com");
      expect(serialized).not.toContain("+24106123456");
      expect(serialized).not.toContain("secret123");
      expect(serialized).not.toContain("secret999");
      expect(serialized).not.toContain("https://r2.ga/proof.webp");
      expect(serialized).not.toContain("197.214.1.2");
    } finally {
      transport.send = originalSend;
      await Sentry.close(0);
      resetApiSentryStateForTesting();
    }
  });
});
