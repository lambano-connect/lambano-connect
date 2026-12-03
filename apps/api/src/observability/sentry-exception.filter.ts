import { type ArgumentsHost, Catch, HttpException, Inject, Optional } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { type McpContextType, McpExecutionContext } from "@nestjs/mcp";
import type { AuthenticatedRequest } from "../auth/decorators.js";
import { API_ERROR_REPORTER_TOKEN, type ApiErrorReporter } from "./sentry.js";

@Catch()
export class SentryExceptionFilter extends BaseExceptionFilter {
  constructor(
    @Optional()
    @Inject(API_ERROR_REPORTER_TOKEN)
    private readonly reporter?: ApiErrorReporter,
  ) {
    super();
  }

  override catch(exception: unknown, host: ArgumentsHost): void {
    const hostType = host.getType<string>();
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : getHttpStatusFromUnknown(exception);

    if (hostType === "http") {
      const httpContext = host.switchToHttp();
      const req = httpContext.getRequest<AuthenticatedRequest | undefined>();

      if (statusCode >= 500) {
        this.reporter?.captureException(exception, {
          userId: req?.authUser?.id ?? null,
          method: req?.method,
          route: req?.url,
          statusCode,
        });
      }

      super.catch(exception, host);
      return;
    }

    if (statusCode >= 500) {
      const mcpReq =
        host.getType<McpContextType>() === "mcp"
          ? McpExecutionContext.create(host).getRequest<AuthenticatedRequest>()
          : undefined;
      this.reporter?.captureException(exception, {
        userId: mcpReq?.authUser?.id ?? null,
        method: mcpReq?.method,
        route: mcpReq?.url,
        statusCode,
      });
    }

    throw exception;
  }
}

function getHttpStatusFromUnknown(exception: unknown): number {
  if (
    exception &&
    typeof exception === "object" &&
    "statusCode" in exception &&
    typeof (exception as { statusCode?: unknown }).statusCode === "number"
  ) {
    return (exception as { statusCode: number }).statusCode;
  }
  return 500;
}
