import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClientAuthNavigation } from "@/components/layout/client-auth-navigation";

const authMocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  signOutSession: vi.fn(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: authMocks.useSession },
  signOutSession: authMocks.signOutSession,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

describe("ClientAuthNavigation", () => {
  beforeEach(() => {
    authMocks.useSession.mockReset();
  });

  it("shows the sign-in link when the visitor is unauthenticated", () => {
    authMocks.useSession.mockReturnValue({ data: null, isPending: false, error: null });

    const html = renderToStaticMarkup(
      React.createElement(ClientAuthNavigation, { variant: "header" }),
    );

    expect(html).toContain('href="/connexion"');
    expect(html).toContain("Connexion");
  });

  it("shows the account name and sign-out action for an authenticated user", () => {
    authMocks.useSession.mockReturnValue({
      data: { user: { name: "Awa Ndong" } },
      isPending: false,
      error: null,
    });

    const html = renderToStaticMarkup(
      React.createElement(ClientAuthNavigation, { variant: "header" }),
    );

    expect(html).toContain("Awa Ndong");
    expect(html).toContain("Se déconnecter");
    expect(html).not.toContain("Connexion");
  });

  it("does not show the sign-in link while checking the session", () => {
    authMocks.useSession.mockReturnValue({ data: null, isPending: true, error: null });

    const html = renderToStaticMarkup(
      React.createElement(ClientAuthNavigation, { variant: "header" }),
    );

    expect(html).toContain("Vérification du compte");
    expect(html).not.toContain("Connexion");
  });
});
