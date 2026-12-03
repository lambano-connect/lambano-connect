import { type NextRequest, NextResponse } from "next/server";
import { getSessionFromCookieHeader, type SessionLookupResult } from "./lib/server-auth";

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

function wantsJsonResponse(request: NextRequest): boolean {
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("application/json") && !accept.includes("text/html");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildForbiddenHtml(role: string): string {
  const safeRole = escapeHtml(role);
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Accès refusé (403) — Lambano Connect</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: #fff; color: #09090b; margin: 0; padding: 2rem 1.25rem; }
    main { max-width: 32rem; margin: 3rem auto; border: 1px solid #e4e4e7; border-radius: 1rem; padding: 1.5rem; }
    .badge { display: inline-block; background: #fef2f2; color: #991b1b; font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.625rem; border-radius: 9999px; }
    h1 { font-size: 1.5rem; margin: 0.75rem 0 0.5rem; }
    p { color: #52525b; line-height: 1.5; margin: 0 0 1.25rem; }
    a { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; background: #a00f48; color: #fff; text-decoration: none; font-weight: 600; padding: 0 1rem; border-radius: 0.5rem; }
  </style>
</head>
<body>
  <main>
    <span class="badge">Erreur 403 · Accès refusé</span>
    <h1>Espace réservé à l'administration</h1>
    <p>Ton compte actuel (rôle : <strong>${safeRole}</strong>) n'autorise pas l'accès au back-office Lambano Connect.</p>
    <a href="/">Retourner à l'accueil</a>
  </main>
</body>
</html>`;
}

function buildUnavailableHtml(): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Vérification indisponible (503) — Lambano Connect</title>
</head>
<body style="font-family: ui-sans-serif, system-ui, sans-serif; padding: 2rem; color: #09090b;">
  <main style="max-width: 32rem; margin: 2rem auto;">
    <h1>Vérification de session temporairement indisponible</h1>
    <p>Impossible de confirmer tes droits d'administration pour le moment. Réessaie dans quelques instants.</p>
    <a href="/connexion" style="color: #a00f48; font-weight: 600;">Aller à la connexion</a>
  </main>
</body>
</html>`;
}

export async function handleAdminMiddleware(
  request: NextRequest,
  lookupSession: (cookieHeader: string | null) => Promise<SessionLookupResult> = (cookieHeader) =>
    getSessionFromCookieHeader(cookieHeader),
): Promise<NextResponse> {
  const sessionResult = await lookupSession(request.headers.get("cookie"));

  if (sessionResult.status === "unauthenticated") {
    if (wantsJsonResponse(request)) {
      return NextResponse.json(
        { error: "Authentification requise.", code: "UNAUTHORIZED" },
        { status: 401, headers: { "cache-control": "no-store" } },
      );
    }

    const nextTarget = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    const loginUrl = new URL(`/connexion?next=${encodeURIComponent(nextTarget)}`, request.url);
    return NextResponse.redirect(loginUrl, { status: 307 });
  }

  if (sessionResult.status === "unavailable") {
    if (wantsJsonResponse(request)) {
      return NextResponse.json(
        { error: sessionResult.reason, code: "AUTH_UNAVAILABLE" },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
    return new NextResponse(buildUnavailableHtml(), {
      status: 503,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  if (sessionResult.data.user.role !== "admin") {
    if (wantsJsonResponse(request)) {
      return NextResponse.json(
        { error: "Accès réservé aux administrateurs.", code: "FORBIDDEN" },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
    return new NextResponse(buildForbiddenHtml(sessionResult.data.user.role), {
      status: 403,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  return NextResponse.next();
}

export function middleware(request: NextRequest): Promise<NextResponse> {
  return handleAdminMiddleware(request);
}
