import { type BetterAuthOptions, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import type { Database } from "../db/index.js";
import * as schema from "../db/schema.js";
import type { AuditLogService } from "./audit-log.service.js";
import { lambanoPhoneAuth } from "./phone-auth.plugin.js";

export interface ResetPasswordPayload {
  user: {
    id: string;
    email: string;
    name: string;
  };
  url: string;
  token: string;
}

export type SendResetPasswordFn = (payload: ResetPasswordPayload) => Promise<void> | void;

export interface CreateAuthDependencies {
  db?: Database | null;
  databaseAdapter?: BetterAuthOptions["database"];
  auditLog?: AuditLogService;
  sendResetPassword?: SendResetPasswordFn;
  secret?: string;
  baseURL?: string;
  trustedOrigins?: string[];
}

async function sendViaResend(payload: ResetPasswordPayload, apiKey: string): Promise<void> {
  const from = process.env.RESEND_FROM_EMAIL ?? "Lambano Connect <no-reply@lambano.ga>";
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [payload.user.email],
      subject: "Réinitialisation de votre mot de passe Lambano Connect",
      text: `Bonjour ${payload.user.name},\n\nRéinitialisez votre mot de passe via ce lien : ${payload.url}\n\nCe lien expire dans 1 heure.`,
    }),
    signal: AbortSignal.timeout(5000),
  });
}

export function resolveTrustedOrigins(baseURL: string, extra?: string[]): string[] {
  const origins = new Set<string>();
  const addOrigin = (candidate?: string) => {
    const trimmed = candidate?.trim();
    if (!trimmed) return;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      origins.add(trimmed);
    }
  };

  addOrigin(baseURL);
  for (const item of process.env.CORS_ORIGIN?.split(",") ?? []) {
    addOrigin(item);
  }
  for (const item of extra ?? []) {
    addOrigin(item);
  }
  return Array.from(origins);
}

const DEV_FALLBACK_AUTH_SECRET = "lambano-dev-secret-change-me-at-least-32-chars";
const MIN_AUTH_SECRET_LENGTH = 32;

export function createAuth(deps: CreateAuthDependencies | Database) {
  const normalizedDeps: CreateAuthDependencies =
    "db" in deps || "databaseAdapter" in deps
      ? (deps as CreateAuthDependencies)
      : { db: deps as Database };

  const database: BetterAuthOptions["database"] = normalizedDeps.databaseAdapter
    ? normalizedDeps.databaseAdapter
    : normalizedDeps.db
      ? drizzleAdapter(normalizedDeps.db, {
          provider: "pg",
          schema: {
            user: schema.users,
            session: schema.sessions,
            account: schema.accounts,
            verification: schema.verifications,
          },
        })
      : (() => {
          throw new Error("createAuth nécessite db ou databaseAdapter");
        })();

  const baseURL = normalizedDeps.baseURL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:4000";
  const configuredSecret =
    normalizedDeps.secret?.trim() || process.env.BETTER_AUTH_SECRET?.trim() || undefined;
  if (process.env.NODE_ENV === "production") {
    if (!configuredSecret || configuredSecret.length < MIN_AUTH_SECRET_LENGTH) {
      throw new Error(
        `BETTER_AUTH_SECRET doit être défini avec au moins ${MIN_AUTH_SECRET_LENGTH} caractères en production.`,
      );
    }
  }
  const secret = configuredSecret ?? DEV_FALLBACK_AUTH_SECRET;

  return betterAuth({
    database,
    secret,
    baseURL,
    trustedOrigins: resolveTrustedOrigins(baseURL, normalizedDeps.trustedOrigins),
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword(data) {
        if (normalizedDeps.auditLog) {
          await normalizedDeps.auditLog.record({
            actorUserId: data.user.id,
            action: "auth.password_reset_requested",
            entityType: "user",
            entityId: data.user.id,
            after: { email: data.user.email },
          });
        }
        if (normalizedDeps.sendResetPassword) {
          await normalizedDeps.sendResetPassword(data);
          return;
        }
        const resendKey = process.env.RESEND_API_KEY;
        if (resendKey) {
          await sendViaResend(data, resendKey);
        }
      },
      async onPasswordReset({ user }) {
        if (normalizedDeps.auditLog) {
          await normalizedDeps.auditLog.record({
            actorUserId: user.id,
            action: "auth.password_reset_completed",
            entityType: "user",
            entityId: user.id,
            after: { email: user.email, sessionsRevoked: true },
          });
        }
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          defaultValue: "client",
          input: false,
        },
        phone: {
          type: "string",
          required: false,
        },
        cgvAcceptedAt: {
          type: "date",
          required: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        create: {
          async before(data, ctx) {
            const isSignupPath = ctx?.path === "/sign-up/email" || ctx?.path === "/sign-up/phone";
            const nextData: Record<string, unknown> = {
              ...data,
              cgvAcceptedAt: data.cgvAcceptedAt ?? new Date(),
            };
            if (isSignupPath) {
              nextData.role = "client";
            }
            return { data: nextData };
          },
        },
      },
    },
    rateLimit: {
      customRules: {
        "/sign-in/*": false,
      },
    },
    plugins: [
      /** Support des jetons Bearer (Expo SecureStore) en plus des cookies HTTP-only (Next.js) */
      bearer(),
      lambanoPhoneAuth({ auditLog: normalizedDeps.auditLog }),
    ],
  });
}

export type LambanoAuthInstance = ReturnType<typeof createAuth>;
