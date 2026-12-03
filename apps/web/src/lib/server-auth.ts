import { type UserRole, UserRoleSchema } from "@lambano/shared";

export interface ServerSessionUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
}

export interface ServerSessionData {
  session: {
    id: string;
    userId: string;
    expiresAt: string;
  };
  user: ServerSessionUser;
}

export type SessionLookupResult =
  | { status: "authenticated"; data: ServerSessionData }
  | { status: "unauthenticated" }
  | { status: "unavailable"; reason: string };

const SESSION_COOKIE_NAMES = ["better-auth.session_token", "__Secure-better-auth.session_token"];

export function resolveInternalApiUrl(): string {
  const raw =
    process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  return raw.replace(/\/+$/, "");
}

export function hasSessionCookie(cookieHeader: string | null | undefined): boolean {
  if (!cookieHeader) {
    return false;
  }
  return SESSION_COOKIE_NAMES.some((cookieName) =>
    cookieHeader
      .split(";")
      .some(
        (part) =>
          part.trim().startsWith(`${cookieName}=`) && part.trim().length > cookieName.length + 1,
      ),
  );
}

function parseServerSessionPayload(raw: unknown): ServerSessionData | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const candidate = raw as {
    session?: { id?: unknown; userId?: unknown; expiresAt?: unknown };
    user?: {
      id?: unknown;
      name?: unknown;
      email?: unknown;
      phone?: unknown;
      role?: unknown;
    };
  };

  if (!candidate.session || !candidate.user) {
    return null;
  }

  const parsedRole = UserRoleSchema.safeParse(candidate.user.role);
  if (
    typeof candidate.user.id !== "string" ||
    typeof candidate.user.name !== "string" ||
    !parsedRole.success
  ) {
    return null;
  }

  return {
    session: {
      id: typeof candidate.session.id === "string" ? candidate.session.id : "",
      userId:
        typeof candidate.session.userId === "string" ? candidate.session.userId : candidate.user.id,
      expiresAt: typeof candidate.session.expiresAt === "string" ? candidate.session.expiresAt : "",
    },
    user: {
      id: candidate.user.id,
      name: candidate.user.name,
      email: typeof candidate.user.email === "string" ? candidate.user.email : null,
      phone: typeof candidate.user.phone === "string" ? candidate.user.phone : null,
      role: parsedRole.data,
    },
  };
}

export async function getSessionFromCookieHeader(
  cookieHeader: string | null | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<SessionLookupResult> {
  if (!hasSessionCookie(cookieHeader)) {
    return { status: "unauthenticated" };
  }

  try {
    const response = await fetchImpl(`${resolveInternalApiUrl()}/api/auth/get-session`, {
      method: "GET",
      headers: {
        cookie: cookieHeader ?? "",
        accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });

    if (response.status === 401 || response.status === 403) {
      return { status: "unauthenticated" };
    }

    if (!response.ok) {
      return {
        status: "unavailable",
        reason: `Le service d'authentification a répondu avec le statut HTTP ${response.status}.`,
      };
    }

    const payload: unknown = await response.json();
    const parsed = parseServerSessionPayload(payload);
    if (!parsed) {
      return { status: "unauthenticated" };
    }

    return { status: "authenticated", data: parsed };
  } catch {
    return {
      status: "unavailable",
      reason: "Le service d'authentification est temporairement inaccessible.",
    };
  }
}

export async function getServerSession(): Promise<SessionLookupResult> {
  const { headers } = await import("next/headers");
  const requestHeaders = await headers();
  return getSessionFromCookieHeader(requestHeaders.get("cookie"));
}
