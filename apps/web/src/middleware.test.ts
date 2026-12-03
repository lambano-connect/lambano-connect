import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { proxyAuthRequest } from "@/lib/auth-proxy";
import { getSessionFromCookieHeader, hasSessionCookie } from "@/lib/server-auth";
import { handleAdminMiddleware } from "@/middleware";

describe("server-auth & middleware /admin/* (AC 7)", () => {
  it("détecte les cookies Better-Auth HTTP et HTTPS", () => {
    expect(hasSessionCookie(null)).toBe(false);
    expect(hasSessionCookie("foo=bar")).toBe(false);
    expect(hasSessionCookie("better-auth.session_token=")).toBe(false);
    expect(hasSessionCookie("better-auth.session_token=tok_123")).toBe(true);
    expect(hasSessionCookie("__Secure-better-auth.session_token=tok_456")).toBe(true);
  });

  it("redirige (307) un visiteur non connecté vers /connexion?next=...", async () => {
    const request = new NextRequest("http://localhost:3000/admin/paiements");
    const response = await handleAdminMiddleware(request, async () => ({
      status: "unauthenticated",
    }));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/connexion?next=%2Fadmin%2Fpaiements",
    );
  });

  it("retourne HTTP 401 JSON pour un client API non authentifié", async () => {
    const request = new NextRequest("http://localhost:3000/admin", {
      headers: { accept: "application/json" },
    });
    const response = await handleAdminMiddleware(request, async () => ({
      status: "unauthenticated",
    }));

    expect(response.status).toBe(401);
  });

  it("retourne HTTP 403 pour un utilisateur authentifié non-admin (client, operator_fr, operator_ga)", async () => {
    for (const role of ["client", "operator_fr", "operator_ga"] as const) {
      const request = new NextRequest("http://localhost:3000/admin/devis");
      const response = await handleAdminMiddleware(request, async () => ({
        status: "authenticated",
        data: {
          session: { id: "s1", userId: "u1", expiresAt: "2026-12-31T00:00:00Z" },
          user: {
            id: "u1",
            name: "Client Test",
            email: "client@lambano.ga",
            phone: null,
            role,
          },
        },
      }));

      expect(response.status).toBe(403);
      const html = await response.text();
      expect(html).toContain("Accès refusé");
      expect(html).toContain(role);
    }
  });

  it("retourne HTTP 403 JSON quand Accept est application/json", async () => {
    const request = new NextRequest("http://localhost:3000/admin", {
      headers: { accept: "application/json" },
    });
    const response = await handleAdminMiddleware(request, async () => ({
      status: "authenticated",
      data: {
        session: { id: "s1", userId: "u1", expiresAt: "2026-12-31T00:00:00Z" },
        user: { id: "u1", name: "Client", email: "c@lambano.ga", phone: null, role: "client" },
      },
    }));

    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("FORBIDDEN");
  });

  it("échappe le rôle HTML dans la page 403 par défense en profondeur", async () => {
    const request = new NextRequest("http://localhost:3000/admin");
    const response = await handleAdminMiddleware(request, async () => ({
      status: "authenticated",
      data: {
        session: { id: "s1", userId: "u1", expiresAt: "2026-12-31T00:00:00Z" },
        user: {
          id: "u1",
          name: "Client",
          email: "c@lambano.ga",
          phone: null,
          role: '<script>alert("xss")</script>' as unknown as "client",
        },
      },
    }));

    expect(response.status).toBe(403);
    const html = await response.text();
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
  });

  it("laisse passer un administrateur authentifié (role === admin)", async () => {
    const request = new NextRequest("http://localhost:3000/admin");
    const response = await handleAdminMiddleware(request, async () => ({
      status: "authenticated",
      data: {
        session: { id: "s2", userId: "u2", expiresAt: "2026-12-31T00:00:00Z" },
        user: {
          id: "u2",
          name: "Admin Lambano",
          email: "admin@lambano.ga",
          phone: null,
          role: "admin",
        },
      },
    }));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("échoue fermé (HTTP 503) si l'API d'authentification est indisponible", async () => {
    const request = new NextRequest("http://localhost:3000/admin");
    const response = await handleAdminMiddleware(request, async () => ({
      status: "unavailable",
      reason: "timeout",
    }));

    expect(response.status).toBe(503);
  });

  it("parse la session retournée par /api/auth/get-session et gère les erreurs réseau", async () => {
    const okFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            session: { id: "s1", userId: "u1", expiresAt: "2026-12-31T00:00:00Z" },
            user: { id: "u1", name: "Grace", email: "grace@lambano.ga", role: "client" },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );

    const authResult = await getSessionFromCookieHeader(
      "better-auth.session_token=abc",
      okFetch as unknown as typeof fetch,
    );
    expect(authResult.status).toBe("authenticated");
    if (authResult.status === "authenticated") {
      expect(authResult.data.user.role).toBe("client");
    }

    const downFetch = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });
    const downResult = await getSessionFromCookieHeader(
      "better-auth.session_token=abc",
      downFetch as unknown as typeof fetch,
    );
    expect(downResult.status).toBe("unavailable");
  });
});

describe("proxy Better-Auth /api/auth/[...all]", () => {
  it("transmet les en-têtes Set-Cookie et le statut depuis l'API", async () => {
    const upstreamHeaders = new Headers({
      "content-type": "application/json",
    });
    upstreamHeaders.append(
      "set-cookie",
      "better-auth.session_token=tok_xyz; Path=/; HttpOnly; SameSite=Lax",
    );

    const mockFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ token: "tok_xyz" }), {
          status: 200,
          headers: upstreamHeaders,
        }),
    );

    const request = new NextRequest("http://localhost:3000/api/auth/sign-in/identifier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ identifier: "062001122", password: "secret" }),
    });

    const response = await proxyAuthRequest(
      request,
      ["sign-in", "identifier"],
      mockFetch as unknown as typeof fetch,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("better-auth.session_token=tok_xyz");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("retourne HTTP 502 si l'API amont est injoignable", async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });

    const request = new NextRequest("http://localhost:3000/api/auth/get-session", {
      method: "GET",
    });

    const response = await proxyAuthRequest(
      request,
      ["get-session"],
      failingFetch as unknown as typeof fetch,
    );

    expect(response.status).toBe(502);
  });

  it("propage HTTP 204 No Content (OPTIONS) sans erreur 502 et conserve les en-têtes CORS", async () => {
    const mockFetch = vi.fn(
      async () =>
        new Response(null, {
          status: 204,
          headers: {
            "access-control-allow-origin": "http://127.0.0.1:3010",
            "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
            "access-control-allow-headers": "Content-Type,Authorization",
            "access-control-allow-credentials": "true",
            vary: "Origin",
          },
        }),
    );

    const request = new NextRequest("http://127.0.0.1:3010/api/auth/get-session", {
      method: "OPTIONS",
      headers: {
        origin: "http://127.0.0.1:3010",
        "access-control-request-method": "GET",
      },
    });

    const response = await proxyAuthRequest(
      request,
      ["get-session"],
      mockFetch as unknown as typeof fetch,
    );

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:3010");
    expect(response.headers.get("access-control-allow-methods")).toBe(
      "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    );
    expect(response.headers.get("access-control-allow-headers")).toBe("Content-Type,Authorization");
    expect(response.headers.get("access-control-allow-credentials")).toBe("true");
    expect(response.headers.get("vary")).toBe("Origin");
    expect(await response.text()).toBe("");
  });

  it("transmet PUT, PATCH et DELETE proprement (avec ou sans corps)", async () => {
    for (const method of ["PUT", "PATCH", "DELETE"] as const) {
      const mockFetch = vi.fn(
        async () =>
          new Response(method === "DELETE" ? null : JSON.stringify({ ok: true }), {
            status: method === "DELETE" ? 204 : 200,
            headers: method === "DELETE" ? undefined : { "content-type": "application/json" },
          }),
      );

      const request = new NextRequest("http://localhost:3000/api/auth/update-user", {
        method,
        headers: method === "DELETE" ? undefined : { "content-type": "application/json" },
        body: method === "DELETE" ? undefined : JSON.stringify({ name: "Grace" }),
      });

      const response = await proxyAuthRequest(
        request,
        ["update-user"],
        mockFetch as unknown as typeof fetch,
      );

      expect(response.status).toBe(method === "DELETE" ? 204 : 200);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const callArgs = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
      expect(callArgs[1]?.method).toBe(method);
      if (method === "DELETE") {
        expect(callArgs[1]?.body).toBeUndefined();
      } else {
        expect(callArgs[1]?.body).toBeInstanceOf(ArrayBuffer);
      }
    }
  });
});
