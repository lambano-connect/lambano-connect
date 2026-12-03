import { type UserRole, UserRoleSchema } from "@lambano/shared";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  setStoredAuthToken,
  type TokenStorageAdapter,
} from "./secure-storage";

export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  cgvAcceptedAt?: string | null;
}

export interface AuthSession {
  user: AuthUser;
  token: string;
}

export interface AuthActionResult<T = AuthSession> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  code?: string;
}

export type SessionRestoreResult =
  | { status: "authenticated"; session: AuthSession; error: null }
  | { status: "unauthenticated"; session: null; error: null }
  | { status: "error"; session: null; error: string };

export interface AuthClientDeps {
  fetchImpl?: typeof fetch;
  storage?: TokenStorageAdapter;
  baseUrl?: string;
  slowThresholdMs?: number;
  timeoutMs?: number;
  onSlowConnection?: (isSlow: boolean) => void;
}

interface RawAuthPayload {
  token?: unknown;
  user?: unknown;
  session?: unknown;
  message?: unknown;
  error?: unknown;
  code?: unknown;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Ton e-mail ou ton mot de passe est incorrect.",
  INVALID_PHONE_OR_PASSWORD: "Ton numéro de téléphone ou ton mot de passe est incorrect.",
  INVALID_IDENTIFIER:
    "Indique un numéro de téléphone gabonais valide ou une adresse e-mail correcte.",
  INVALID_PHONE_NUMBER:
    "Ce numéro de téléphone n'est pas valide. Utilise un numéro local gabonais ou +241...",
  CGV_REQUIRED: "Tu dois accepter les Conditions Générales de Vente pour continuer.",
  PHONE_ALREADY_EXISTS: "Un compte existe déjà avec ce numéro de téléphone.",
  USER_ALREADY_EXISTS: "Un compte existe déjà avec cette adresse e-mail.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cette adresse e-mail.",
  EMAIL_ALREADY_EXISTS: "Un compte existe déjà avec cette adresse e-mail.",
  INVALID_EMAIL: "Indique une adresse e-mail valide.",
  PASSWORD_TOO_SHORT: "Choisis un mot de passe d'au moins 8 caractères.",
  PASSWORD_TOO_LONG: "Ton mot de passe est trop long. Choisis un mot de passe plus court.",
  FAILED_TO_CREATE_USER: "Impossible de créer ton compte pour le moment. Réessaie dans un instant.",
  FAILED_TO_CREATE_SESSION:
    "Impossible d'ouvrir ta session pour le moment. Réessaie de te connecter.",
  TOO_MANY_REQUESTS:
    "Trop de tentatives de connexion. Patiente quelques instants avant de réessayer.",
  INVALID_TOKEN: "Ce lien ou jeton de session est invalide. Reconnecte-toi.",
  TOKEN_EXPIRED: "Ce lien ou jeton a expiré. Demande un nouveau lien ou reconnecte-toi.",
  SESSION_EXPIRED: "Ta session a expiré. Reconnecte-toi pour continuer.",
};

export function mapAuthErrorMessage(code?: string, fallbackMessage?: string): string {
  if (code && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }
  const trimmed = fallbackMessage?.trim();
  if (trimmed) {
    return trimmed;
  }
  return "Une erreur est survenue lors de l'authentification. Réessaie dans un instant.";
}

export function extractBearerToken(
  payload: RawAuthPayload | null,
  headers: Pick<Headers, "get">,
): string | null {
  const payloadToken = typeof payload?.token === "string" ? payload.token.trim() : "";
  if (payloadToken) {
    return payloadToken;
  }
  const headerToken = headers.get("set-auth-token")?.trim() ?? "";
  return headerToken || null;
}

function parseAuthUser(rawUser: unknown): AuthUser | null {
  if (!rawUser || typeof rawUser !== "object") {
    return null;
  }
  const record = rawUser as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  if (!id) {
    return null;
  }
  const roleParsed = UserRoleSchema.safeParse(record.role ?? "client");
  const role: UserRole = roleParsed.success ? roleParsed.data : "client";

  return {
    id,
    name:
      typeof record.name === "string" && record.name.trim() ? record.name.trim() : "Client Lambano",
    email: typeof record.email === "string" && record.email.trim() ? record.email.trim() : null,
    phone: typeof record.phone === "string" && record.phone.trim() ? record.phone.trim() : null,
    role,
    cgvAcceptedAt: typeof record.cgvAcceptedAt === "string" ? record.cgvAcceptedAt : null,
  };
}

async function performAuthMutation(
  path: string,
  body: Record<string, unknown>,
  deps: AuthClientDeps = {},
): Promise<AuthActionResult<AuthSession>> {
  try {
    const { response } = await apiFetchRaw(`/api/auth${path}`, {
      method: "POST",
      body,
      includeAuth: false,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      storage: deps.storage,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    const payload = await parseJsonSafely<RawAuthPayload>(response);

    if (!response.ok) {
      const code = typeof payload?.code === "string" ? payload.code : undefined;
      const rawMessage =
        typeof payload?.message === "string"
          ? payload.message
          : typeof payload?.error === "string"
            ? payload.error
            : undefined;
      return {
        ok: false,
        status: response.status,
        data: null,
        code,
        error: mapAuthErrorMessage(code, rawMessage),
      };
    }

    const token = extractBearerToken(payload, response.headers);
    const user = parseAuthUser(payload?.user);

    if (!token || !user) {
      return {
        ok: false,
        status: response.status,
        data: null,
        error: "Réponse de session incomplète. Réessaie de te connecter.",
      };
    }

    await setStoredAuthToken(token, deps.storage);
    return {
      ok: true,
      status: response.status,
      data: { token, user },
      error: null,
    };
  } catch (error) {
    const message =
      error instanceof ApiHttpError
        ? error.message
        : "Impossible de joindre le serveur Lambano. Vérifie ta connexion et réessaie.";
    return {
      ok: false,
      status: 0,
      data: null,
      error: message,
    };
  }
}

export function signInWithIdentifier(
  input: { identifier: string; password: string; rememberMe?: boolean },
  deps?: AuthClientDeps,
): Promise<AuthActionResult<AuthSession>> {
  return performAuthMutation(
    "/sign-in/identifier",
    {
      identifier: input.identifier,
      password: input.password,
      rememberMe: input.rememberMe ?? true,
    },
    deps,
  );
}

export function signUpWithPhone(
  input: {
    name: string;
    phone: string;
    password: string;
    email?: string;
    cgvAccepted: true;
    rememberMe?: boolean;
  },
  deps?: AuthClientDeps,
): Promise<AuthActionResult<AuthSession>> {
  return performAuthMutation(
    "/sign-up/phone",
    {
      name: input.name,
      phone: input.phone,
      password: input.password,
      ...(input.email ? { email: input.email } : {}),
      cgvAccepted: input.cgvAccepted,
      rememberMe: input.rememberMe ?? true,
    },
    deps,
  );
}

export function signUpWithEmail(
  input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    cgvAccepted: true;
    rememberMe?: boolean;
  },
  deps?: AuthClientDeps,
): Promise<AuthActionResult<AuthSession>> {
  return performAuthMutation(
    "/sign-up/email",
    {
      name: input.name,
      email: input.email,
      password: input.password,
      ...(input.phone ? { phone: input.phone } : {}),
      cgvAccepted: input.cgvAccepted,
      rememberMe: input.rememberMe ?? true,
    },
    deps,
  );
}

export async function requestPasswordReset(
  input: { email: string; redirectTo?: string },
  deps: AuthClientDeps = {},
): Promise<AuthActionResult<{ requested: boolean }>> {
  try {
    const { response } = await apiFetchRaw("/api/auth/request-password-reset", {
      method: "POST",
      body: {
        email: input.email,
        ...(input.redirectTo ? { redirectTo: input.redirectTo } : {}),
      },
      includeAuth: false,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      storage: deps.storage,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    const payload = await parseJsonSafely<RawAuthPayload>(response);

    if (!response.ok) {
      const code = typeof payload?.code === "string" ? payload.code : undefined;
      const rawMessage =
        typeof payload?.message === "string"
          ? payload.message
          : typeof payload?.error === "string"
            ? payload.error
            : undefined;
      return {
        ok: false,
        status: response.status,
        data: null,
        code,
        error: mapAuthErrorMessage(code, rawMessage),
      };
    }

    return {
      ok: true,
      status: response.status,
      data: { requested: true },
      error: null,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: null,
      error:
        error instanceof ApiHttpError
          ? error.message
          : "Impossible d'envoyer ta demande pour le moment. Vérifie ta connexion.",
    };
  }
}

export async function fetchCurrentSession(
  deps: AuthClientDeps = {},
): Promise<SessionRestoreResult> {
  const token = await getStoredAuthToken(deps.storage);
  if (!token) {
    return { status: "unauthenticated", session: null, error: null };
  }

  try {
    const { response, parsedJson, isValidJson } = await apiFetchRaw("/api/auth/get-session", {
      method: "GET",
      token,
      includeAuth: false,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      storage: deps.storage,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    if (response.status === 401 || response.status === 403) {
      await clearStoredAuthToken(deps.storage);
      return { status: "unauthenticated", session: null, error: null };
    }

    if (!response.ok) {
      // Préserve le jeton sur erreur serveur transitoire (5xx) pour ne pas déconnecter sur 3G instable
      return {
        status: "error",
        session: null,
        error: "Impossible de vérifier ta session pour le moment. Réessaie dans un instant.",
      };
    }

    if (!isValidJson) {
      // Corps non-JSON sur 200 OK (ex. portail captif HTML Wi-Fi/3G) :
      // préserve impérativement le jeton SecureStore.
      return {
        status: "error",
        session: null,
        error: "Réponse serveur invalide (possible portail captif). Réessaie dans un instant.",
      };
    }

    if (parsedJson === null || typeof parsedJson !== "object" || Array.isArray(parsedJson)) {
      await clearStoredAuthToken(deps.storage);
      return { status: "unauthenticated", session: null, error: null };
    }

    const payload = parsedJson as RawAuthPayload;
    const user = parseAuthUser(payload.user);

    if (!payload.session || !user) {
      await clearStoredAuthToken(deps.storage);
      return { status: "unauthenticated", session: null, error: null };
    }

    const refreshedToken = extractBearerToken(payload, response.headers) ?? token;
    if (refreshedToken !== token) {
      await setStoredAuthToken(refreshedToken, deps.storage);
    }

    return {
      status: "authenticated",
      session: { token: refreshedToken, user },
      error: null,
    };
  } catch (error) {
    // Préserve le jeton sur coupure réseau / timeout
    return {
      status: "error",
      session: null,
      error:
        error instanceof ApiHttpError
          ? error.message
          : "Connexion interrompue lors de la vérification de ta session.",
    };
  }
}

export async function signOutSession(deps: AuthClientDeps = {}): Promise<void> {
  const token = await getStoredAuthToken(deps.storage);
  try {
    if (token) {
      await apiFetchRaw("/api/auth/sign-out", {
        method: "POST",
        body: {},
        token,
        includeAuth: false,
        baseUrl: deps.baseUrl,
        fetchImpl: deps.fetchImpl,
        storage: deps.storage,
        timeoutMs: 5000,
      });
    }
  } catch {
    // Meilleur effort côté serveur ; le jeton local est toujours purgé ci-dessous
  } finally {
    await clearStoredAuthToken(deps.storage);
  }
}
