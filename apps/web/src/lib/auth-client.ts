import { createAuthClient } from "better-auth/react";

const resolvedClientBaseURL =
  typeof window !== "undefined" ? `${window.location.origin}/api/auth` : undefined;

export const authClient = createAuthClient(
  resolvedClientBaseURL ? { baseURL: resolvedClientBaseURL } : undefined,
);

export interface AuthActionResult<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  code?: string;
}

interface BetterAuthErrorPayload {
  message?: string;
  error?: string;
  code?: string;
}

async function callAuthEndpoint<T>(
  path: string,
  body?: Record<string, unknown>,
): Promise<AuthActionResult<T>> {
  try {
    const response = await fetch(`/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      credentials: "include",
      body: body ? JSON.stringify(body) : undefined,
    });

    let payload: (T & BetterAuthErrorPayload) | null = null;
    try {
      payload = (await response.json()) as T & BetterAuthErrorPayload;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: null,
        error:
          payload?.message ??
          payload?.error ??
          "Une erreur est survenue lors de l'authentification. Réessaie dans un instant.",
        code: payload?.code,
      };
    }

    try {
      authClient.$store.notify("$sessionSignal");
    } catch {
      // Ignore outside React store lifecycle
    }

    return {
      ok: true,
      status: response.status,
      data: payload,
      error: null,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      error: "Impossible de joindre le serveur Lambano. Vérifie ta connexion et réessaie.",
    };
  }
}

export function signInWithIdentifier(input: {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}) {
  return callAuthEndpoint("/sign-in/identifier", input);
}

export function signInWithPhone(input: { phone: string; password: string; rememberMe?: boolean }) {
  return callAuthEndpoint("/sign-in/phone", input);
}

export function signUpWithEmail(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  cgvAccepted: true;
  rememberMe?: boolean;
}) {
  return callAuthEndpoint("/sign-up/email", input);
}

export function signUpWithPhone(input: {
  name: string;
  phone: string;
  password: string;
  email?: string;
  cgvAccepted: true;
  rememberMe?: boolean;
}) {
  return callAuthEndpoint("/sign-up/phone", input);
}

export function requestPasswordReset(input: { email: string; redirectTo?: string }) {
  return callAuthEndpoint("/request-password-reset", input);
}

export function resetPassword(input: { newPassword: string; token: string }) {
  return callAuthEndpoint("/reset-password", input);
}

export function signOutSession() {
  return callAuthEndpoint("/sign-out", {});
}
