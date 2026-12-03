import { Global, Module } from "@nestjs/common";
import { API_ERROR_REPORTER_TOKEN, SentryApiErrorReporter } from "./sentry.js";
import { SentryExceptionFilter } from "./sentry-exception.filter.js";

@Global()
@Module({
  providers: [
    {
      provide: API_ERROR_REPORTER_TOKEN,
      useClass: SentryApiErrorReporter,
    },
    SentryExceptionFilter,
  ],
  exports: [API_ERROR_REPORTER_TOKEN, SentryExceptionFilter],
})
export class ObservabilityModule {}
