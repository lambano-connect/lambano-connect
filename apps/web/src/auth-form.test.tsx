import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/app/(client)/connexion/auth-form";
import ConnexionPage from "@/app/(client)/connexion/page";
import {
  mapWebAuthErrorMessage,
  resetPassword,
  signInWithIdentifier,
  WEB_AUTH_ERROR_MESSAGES,
} from "@/lib/auth-client";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("@lambano/web — M5 Better-Auth French error mapping (auth-form.tsx & page.tsx)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("traduit INVALID_TOKEN, TOKEN_EXPIRED et les codes Better-Auth en français (tutoiement)", () => {
    expect(mapWebAuthErrorMessage("INVALID_TOKEN", "Invalid token")).toBe(
      WEB_AUTH_ERROR_MESSAGES.INVALID_TOKEN,
    );
    expect(mapWebAuthErrorMessage("TOKEN_EXPIRED", "Token expired")).toBe(
      WEB_AUTH_ERROR_MESSAGES.TOKEN_EXPIRED,
    );
    expect(mapWebAuthErrorMessage("invalid_token", "Invalid token")).toBe(
      WEB_AUTH_ERROR_MESSAGES.INVALID_TOKEN,
    );
    expect(mapWebAuthErrorMessage("INVALID_EMAIL_OR_PASSWORD", "Invalid email or password")).toBe(
      "Ton e-mail ou ton mot de passe est incorrect.",
    );
    expect(mapWebAuthErrorMessage("TOO_MANY_REQUESTS", "Too many requests")).toContain(
      "Trop de tentatives",
    );
    expect(mapWebAuthErrorMessage("UNKNOWN_CODE", "Message personnalisé")).toBe(
      "Message personnalisé",
    );
  });

  it("mappe les réponses JSON Better-Auth (INVALID_TOKEN / TOKEN_EXPIRED / 401) côté client", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(JSON.stringify({ code: "TOKEN_EXPIRED", message: "Token expired" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    const expiredRes = await resetPassword({
      newPassword: "NewPassword123!",
      token: "tok_expired",
    });
    expect(expiredRes.ok).toBe(false);
    expect(expiredRes.code).toBe("TOKEN_EXPIRED");
    expect(expiredRes.error).toBe(WEB_AUTH_ERROR_MESSAGES.TOKEN_EXPIRED);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({ code: "INVALID_EMAIL_OR_PASSWORD", message: "Invalid credentials" }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }),
    );

    const loginRes = await signInWithIdentifier({
      identifier: "062001122",
      password: "wrong",
    });
    expect(loginRes.ok).toBe(false);
    expect(loginRes.error).toBe("Ton e-mail ou ton mot de passe est incorrect.");
  });

  it("affiche les erreurs françaises sur ConnexionPage et AuthForm pour ?error=INVALID_TOKEN et ?error=TOKEN_EXPIRED", async () => {
    const invalidPageEl = await ConnexionPage({
      searchParams: Promise.resolve({ error: "INVALID_TOKEN" }),
    });
    const invalidHtml = renderToStaticMarkup(invalidPageEl);
    expect(invalidHtml).toContain("Ce lien de réinitialisation est invalide.");
    expect(invalidHtml).not.toContain("Invalid token");

    const expiredPageEl = await ConnexionPage({
      searchParams: Promise.resolve({ error: "TOKEN_EXPIRED" }),
    });
    const expiredHtml = renderToStaticMarkup(expiredPageEl);
    expect(expiredHtml).toContain("Ce lien de réinitialisation a expiré.");
    expect(expiredHtml).not.toContain("Token expired");

    const formWithCodeHtml = renderToStaticMarkup(
      React.createElement(AuthForm, { initialErrorCode: "TOKEN_EXPIRED" }),
    );
    expect(formWithCodeHtml).toContain(WEB_AUTH_ERROR_MESSAGES.TOKEN_EXPIRED);

    const formWithEmptyErrorAndCodeHtml = renderToStaticMarkup(
      React.createElement(AuthForm, { initialError: "", initialErrorCode: "TOKEN_EXPIRED" }),
    );
    expect(formWithEmptyErrorAndCodeHtml).toContain(WEB_AUTH_ERROR_MESSAGES.TOKEN_EXPIRED);
  });
});
