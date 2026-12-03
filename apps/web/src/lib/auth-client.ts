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

export const WEB_AUTH_ERROR_MESSAGES: Record<string, string> = {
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
  INVALID_TOKEN: "Ce lien de réinitialisation est invalide. Demande un nouveau lien.",
  TOKEN_EXPIRED: "Ce lien de réinitialisation a expiré. Demande un nouveau lien.",
  SESSION_EXPIRED: "Ta session a expiré. Reconnecte-toi pour continuer.",
};

export function mapWebAuthErrorMessage(
  code?: string | null,
  fallbackMessage?: string | null,
  defaultMessage = "Une erreur est survenue lors de l'authentification. Réessaie dans un instant.",
): string {
  const normalizedCode = code?.trim().toUpperCase();
  if (normalizedCode && WEB_AUTH_ERROR_MESSAGES[normalizedCode]) {
    return WEB_AUTH_ERROR_MESSAGES[normalizedCode];
  }
  const trimmed = fallbackMessage?.trim();
  if (trimmed) {
    return trimmed;
  }
  return defaultMessage;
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
        error: mapWebAuthErrorMessage(payload?.code, payload?.message ?? payload?.error),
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
