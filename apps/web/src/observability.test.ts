import { FUNNEL_EVENT_NAMES } from "@lambano/shared";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RouteError from "@/app/error";
import GlobalError from "@/app/global-error";
import { ProductViewTracker } from "@/components/observability/product-view-tracker";
import { WebUserIdentifier } from "@/components/observability/web-user-identifier";
import {
  identifyWebUser,
  initPostHogWeb,
  type PostHogWebClientLike,
  resetWebPostHogStateForTesting,
  resetWebUser,
  resolveWebPostHogConfig,
  trackCatalogProductViewed,
  trackPaymentConfirmed,
  trackPaymentSubmitted,
  trackQuoteAccepted,
  trackQuoteRequested,
  trackQuoteViewed,
  trackWebPageview,
} from "@/lib/observability/posthog-web";
import {
  buildWebSentryInitOptions,
  initWebSentryIfEnabled,
  resolveWebClientSentryConfig,
  resolveWebServerSentryConfig,
  type WebSentryClientLike,
} from "@/lib/observability/sentry-shared";

describe("@lambano/web — Sentry & PostHog observability", () => {
  beforeEach(() => {
    resetWebPostHogStateForTesting();
  });

  it("désactive Sentry en dev/test ou sans DSN et scrubbe toute PII via beforeSend", () => {
    const devClientConfig = resolveWebClientSentryConfig({
      nodeEnv: "development",
      dsn: "https://public@sentry.io/1",
    });
    expect(devClientConfig.enabled).toBe(false);

    const noDsnServerConfig = resolveWebServerSentryConfig({
      nodeEnv: "production",
      dsn: "",
    });
    expect(noDsnServerConfig.enabled).toBe(false);

    const initSpy = vi.fn();
    const sentryMock: WebSentryClientLike = {
      init: initSpy,
    };
    expect(initWebSentryIfEnabled(sentryMock, devClientConfig)).toBe(false);
    expect(initSpy).not.toHaveBeenCalled();

    const prodConfig = resolveWebClientSentryConfig({
      nodeEnv: "production",
      dsn: "https://public@sentry.io/1",
      environment: "preview",
      release: "web@2.0.0",
      sentryEnabled: "true",
    });
    expect(initWebSentryIfEnabled(sentryMock, prodConfig)).toBe(true);
    expect(initSpy).toHaveBeenCalledTimes(1);

    const options = buildWebSentryInitOptions(prodConfig);
    expect(options.sendDefaultPii).toBe(false);
    expect(options.replaysSessionSampleRate).toBe(0);
    expect(options.replaysOnErrorSampleRate).toBe(0);
    expect(options.environment).toBe("preview");
    expect(options.release).toBe("web@2.0.0");

    const scrubbed = options.beforeSend({
      user: {
        id: "usr_web_1",
        email: "client@example.com",
        phone: "+241062001122",
        username: "client",
      },
      request: {
        headers: {
          cookie: "better-auth.session=xyz",
          authorization: "Bearer secret",
          accept: "application/json",
        },
        data: {
          email: "client@example.com",
          phone: "062001122",
          productId: "prod_1",
        },
      },
    });

    const serialized = JSON.stringify(scrubbed);
    expect(serialized).not.toContain("client@example.com");
    expect(serialized).not.toContain("+241062001122");
    expect(serialized).not.toContain("062001122");
    expect(serialized).not.toContain("better-auth.session");
    expect(serialized).not.toContain("Bearer secret");
    expect(scrubbed.user).toEqual({ id: "usr_web_1" });
  });

  it("can disable Sentry without disabling PostHog", () => {
    const sentryConfig = resolveWebClientSentryConfig({
      nodeEnv: "production",
      dsn: "https://public@sentry.io/1",
      explicitFlag: "true",
      sentryEnabled: "false",
    });

    expect(sentryConfig.enabled).toBe(false);
    expect(
      resolveWebPostHogConfig({
        nodeEnv: "production",
        key: "phc_test",
        explicitFlag: "true",
      }).enabled,
    ).toBe(true);
  });

  it("only enables Sentry for explicit affirmative flags", () => {
    for (const sentryEnabled of ["", " ", "unexpected"]) {
      expect(
        resolveWebClientSentryConfig({
          nodeEnv: "production",
          dsn: "https://public@sentry.io/1",
          sentryEnabled,
        }).enabled,
      ).toBe(false);
      expect(
        resolveWebServerSentryConfig({
          nodeEnv: "production",
          dsn: "https://public@sentry.io/1",
          explicitFlag: sentryEnabled,
        }).enabled,
      ).toBe(false);
    }

    for (const sentryEnabled of ["true", "1", "on"]) {
      expect(
        resolveWebClientSentryConfig({
          nodeEnv: "production",
          dsn: "https://public@sentry.io/1",
          sentryEnabled,
        }).enabled,
      ).toBe(true);
      expect(
        resolveWebServerSentryConfig({
          nodeEnv: "production",
          dsn: "https://public@sentry.io/1",
          explicitFlag: sentryEnabled,
        }).enabled,
      ).toBe(true);
    }
  });

  it("laisse PostHog strictement inactif en dev/test ou sans clé et configure EU + sans autocapture en prod", () => {
    const posthogMock: PostHogWebClientLike = {
      init: vi.fn(),
      identify: vi.fn(),
      reset: vi.fn(),
      capture: vi.fn(),
    };

    expect(
      initPostHogWeb({
        posthogClient: posthogMock,
        env: { nodeEnv: "development", key: "phc_test" },
      }),
    ).toBe(false);
    expect(
      trackCatalogProductViewed(
        { productId: "prod_1", marketplace: "shein" },
        { posthogClient: posthogMock, env: { nodeEnv: "test", key: "phc_test" } },
      ),
    ).toBe(false);
    expect(resolveWebPostHogConfig({ nodeEnv: "production", key: "" }).enabled).toBe(false);
    expect(posthogMock.init).not.toHaveBeenCalled();
    expect(posthogMock.capture).not.toHaveBeenCalled();

    const initialized = initPostHogWeb({
      posthogClient: posthogMock,
      env: { nodeEnv: "production", key: "phc_live_123", environment: "production" },
    });
    expect(initialized).toBe(true);
    expect(posthogMock.init).toHaveBeenCalledWith(
      "phc_live_123",
      expect.objectContaining({
        api_host: "https://eu.i.posthog.com",
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        person_profiles: "identified_only",
      }),
    );
  });

  it("identifie uniquement user.id, nettoie les URLs pageview et émet les 6 événements de l'entonnoir sans PII", () => {
    const posthogMock: PostHogWebClientLike = {
      init: vi.fn(),
      identify: vi.fn(),
      reset: vi.fn(),
      capture: vi.fn(),
    };
    const sentryMock: WebSentryClientLike = {
      init: vi.fn(),
      setUser: vi.fn(),
    };
    const prodEnv = {
      nodeEnv: "production",
      key: "phc_live_123",
      environment: "production",
      release: "web@1.0.0",
    };

    // Mock client env for Sentry check via explicitFlag + dsn won't affect process.env unless set,
    // so verify PostHog identify & reset directly + Sentry user sanitization when env enabled
    process.env.NEXT_PUBLIC_SENTRY_DSN = "https://public@sentry.io/1";
    process.env.NEXT_PUBLIC_OBSERVABILITY_ENABLED = "true";
    try {
      expect(
        identifyWebUser("usr_web_99", {
          posthogClient: posthogMock,
          sentryClient: sentryMock,
          env: { ...prodEnv, explicitFlag: "true" },
        }),
      ).toBe(true);

      expect(sentryMock.setUser).toHaveBeenCalledWith({ id: "usr_web_99" });
      expect(posthogMock.identify).toHaveBeenCalledWith("usr_web_99");

      trackWebPageview("/connexion?token=secret123&phone=+241062001122", {
        posthogClient: posthogMock,
        env: prodEnv,
        origin: "https://lambano.ga",
      });
      expect(posthogMock.capture).toHaveBeenLastCalledWith(
        "$pageview",
        expect.objectContaining({
          $current_url: "https://lambano.ga/connexion",
          $pathname: "/connexion",
        }),
      );

      const deps = { posthogClient: posthogMock, env: prodEnv };
      trackCatalogProductViewed(
        { productId: "p1", marketplace: "shein", email: "bad@example.com" },
        deps,
      );
      trackQuoteRequested(
        { productId: "p1", quantity: 2, payerPhone: "+241062001122", channel: "cart" },
        deps,
      );
      trackQuoteViewed({ orderId: "ord_1", orderNumber: "LMB-2026-0001" }, deps);
      trackQuoteAccepted({ orderId: "ord_1", amountFcfa: 25000 }, deps);
      trackPaymentSubmitted(
        { orderId: "ord_1", paymentMethod: "AIRTEL_MONEY", r2ObjectKey: "secret/proof.webp" },
        deps,
      );
      trackPaymentConfirmed({ orderId: "ord_1", amountFcfa: 25000 }, deps);

      const funnelCalls = (posthogMock.capture as ReturnType<typeof vi.fn>).mock.calls.slice(1);
      expect(funnelCalls.map((call) => call[0])).toEqual([...FUNNEL_EVENT_NAMES]);

      const serialized = JSON.stringify(funnelCalls);
      expect(serialized).not.toContain("bad@example.com");
      expect(serialized).not.toContain("+241062001122");
      expect(serialized).not.toContain("secret/proof.webp");

      resetWebUser({
        posthogClient: posthogMock,
        sentryClient: sentryMock,
        env: { ...prodEnv, explicitFlag: "true" },
      });
      expect(sentryMock.setUser).toHaveBeenLastCalledWith(null);
      expect(posthogMock.reset).toHaveBeenCalledTimes(1);
    } finally {
      delete process.env.NEXT_PUBLIC_SENTRY_DSN;
      delete process.env.NEXT_PUBLIC_OBSERVABILITY_ENABLED;
    }
  });

  it("rend GlobalError, RouteError, ProductViewTracker et WebUserIdentifier proprement en SSR Node", () => {
    const globalHtml = renderToStaticMarkup(
      React.createElement(GlobalError, {
        error: new Error("Boom"),
        reset: () => {},
      }),
    );
    expect(globalHtml).toContain("Service momentanément perturbé");
    expect(globalHtml).toContain("Recharger la page");

    const routeHtml = renderToStaticMarkup(
      React.createElement(RouteError, {
        error: new Error("Boom"),
        reset: () => {},
      }),
    );
    expect(routeHtml).toContain("Une erreur inattendue est survenue");
    expect(routeHtml).toContain("Réessayer");

    const trackerHtml = renderToStaticMarkup(
      React.createElement(ProductViewTracker, {
        productId: "prod_1",
        marketplace: "zara",
      }),
    );
    expect(trackerHtml).toBe("");

    const identifierHtml = renderToStaticMarkup(
      React.createElement(WebUserIdentifier, { userId: "usr_1" }),
    );
    expect(identifierHtml).toBe("");
  });
});
