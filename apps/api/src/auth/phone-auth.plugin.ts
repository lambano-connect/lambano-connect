import {
  APIError,
  BASE_ERROR_CODES,
  type BetterAuthPlugin,
  type StandardSchemaV1,
} from "better-auth";
import { createAuthEndpoint, createAuthMiddleware, formCsrfMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { parseUserOutput } from "better-auth/db";
import type { AuditLogService } from "./audit-log.service.js";

export const PHONE_SYNTHETIC_EMAIL_DOMAIN = "phone.lambano.internal";
const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;
const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizePhoneNumber(raw: string): string | null {
  let cleaned = raw.trim().replace(/[\s().-]/g, "");
  if (!cleaned) return null;
  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  } else if (/^0[1-7]\d{6,7}$/.test(cleaned)) {
    // Numéro local gabonais (ex: 062001122 ou 06200112) -> +241...
    cleaned = `+241${cleaned}`;
  } else if (/^241\d{7,9}$/.test(cleaned)) {
    cleaned = `+${cleaned}`;
  }
  if (!E164_PHONE_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function buildSyntheticPhoneEmail(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, "");
  return `${digits}@${PHONE_SYNTHETIC_EMAIL_DOMAIN}`;
}

export function extractPhoneFromSyntheticEmail(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0) return null;
  const localPart = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (domain !== PHONE_SYNTHETIC_EMAIL_DOMAIN) return null;
  if (!/^\d+$/.test(localPart)) return null;
  return normalizePhoneNumber(localPart) ?? normalizePhoneNumber(`+${localPart}`);
}

function makeStandardSchema<T>(validator: (input: unknown) => T): StandardSchemaV1<unknown, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "lambano",
      validate(value: unknown) {
        try {
          return { value: validator(value) };
        } catch (err) {
          return {
            issues: [
              {
                message: err instanceof Error ? err.message : "Entrée invalide",
              },
            ],
          };
        }
      },
    },
  };
}

interface SignUpPhoneBody {
  name: string;
  phone: string;
  password: string;
  email?: string;
  cgvAccepted: boolean;
  rememberMe?: boolean;
}

interface SignInPhoneBody {
  phone: string;
  password: string;
  rememberMe?: boolean;
}

interface SignInIdentifierBody {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Corps de requête JSON invalide.");
  }
  return input as Record<string, unknown>;
}

const signUpPhoneSchema = makeStandardSchema<SignUpPhoneBody>((input) => {
  const obj = asRecord(input);
  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  const phone = typeof obj.phone === "string" ? obj.phone.trim() : "";
  const password = typeof obj.password === "string" ? obj.password : "";
  const email = typeof obj.email === "string" ? obj.email.trim() : undefined;
  const cgvAccepted = obj.cgvAccepted === true;
  const rememberMe = typeof obj.rememberMe === "boolean" ? obj.rememberMe : undefined;

  if (!name) throw new Error("Le nom est requis.");
  if (!phone) throw new Error("Le numéro de téléphone est requis.");
  if (!password) throw new Error("Le mot de passe est requis.");
  return { name, phone, password, email: email || undefined, cgvAccepted, rememberMe };
});

const signInPhoneSchema = makeStandardSchema<SignInPhoneBody>((input) => {
  const obj = asRecord(input);
  const phone = typeof obj.phone === "string" ? obj.phone.trim() : "";
  const password = typeof obj.password === "string" ? obj.password : "";
  const rememberMe = typeof obj.rememberMe === "boolean" ? obj.rememberMe : undefined;
  if (!phone) throw new Error("Le numéro de téléphone est requis.");
  if (!password) throw new Error("Le mot de passe est requis.");
  return { phone, password, rememberMe };
});

const signInIdentifierSchema = makeStandardSchema<SignInIdentifierBody>((input) => {
  const obj = asRecord(input);
  const identifier = typeof obj.identifier === "string" ? obj.identifier.trim() : "";
  const password = typeof obj.password === "string" ? obj.password : "";
  const rememberMe = typeof obj.rememberMe === "boolean" ? obj.rememberMe : undefined;
  if (!identifier) throw new Error("L'identifiant (e-mail ou téléphone) est requis.");
  if (!password) throw new Error("Le mot de passe est requis.");
  return { identifier, password, rememberMe };
});

export interface LambanoPhoneAuthOptions {
  auditLog?: AuditLogService;
}

export function lambanoPhoneAuth(options: LambanoPhoneAuthOptions = {}): BetterAuthPlugin {
  return {
    id: "lambano-phone-auth",
    endpoints: {
      signUpPhone: createAuthEndpoint(
        "/sign-up/phone",
        {
          method: "POST",
          use: [formCsrfMiddleware],
          body: signUpPhoneSchema,
          metadata: { noStore: true },
        },
        async (ctx) => {
          const { name, phone, password, email, cgvAccepted, rememberMe } = ctx.body;
          if (!cgvAccepted) {
            throw APIError.from("BAD_REQUEST", {
              code: "CGV_REQUIRED",
              message: "L'acceptation des CGV est obligatoire pour créer un compte.",
            });
          }

          const normalizedPhone = normalizePhoneNumber(phone);
          if (!normalizedPhone) {
            throw APIError.from("BAD_REQUEST", {
              code: "INVALID_PHONE_NUMBER",
              message:
                "Format de numéro de téléphone invalide (attendu : format international E.164, ex: +24106000000).",
            });
          }

          const minLen = ctx.context.password.config.minPasswordLength;
          const maxLen = ctx.context.password.config.maxPasswordLength;
          if (password.length < minLen) {
            throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.PASSWORD_TOO_SHORT);
          }
          if (password.length > maxLen) {
            throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.PASSWORD_TOO_LONG);
          }

          const existingByPhone = await ctx.context.adapter.findOne<Record<string, unknown>>({
            model: "user",
            where: [{ field: "phone", value: normalizedPhone }],
          });
          if (existingByPhone) {
            throw APIError.from("UNPROCESSABLE_ENTITY", {
              code: "PHONE_ALREADY_EXISTS",
              message: "Ce numéro de téléphone est déjà associé à un compte.",
            });
          }

          let resolvedEmail: string;
          if (email) {
            const lowerEmail = email.toLowerCase();
            if (!SIMPLE_EMAIL_REGEX.test(lowerEmail)) {
              throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.INVALID_EMAIL);
            }
            const existingByEmail = await ctx.context.internalAdapter.findUserByEmail(lowerEmail);
            if (existingByEmail?.user) {
              throw APIError.from(
                "UNPROCESSABLE_ENTITY",
                BASE_ERROR_CODES.USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL,
              );
            }
            resolvedEmail = lowerEmail;
          } else {
            resolvedEmail = buildSyntheticPhoneEmail(normalizedPhone);
            const existingSynthetic =
              await ctx.context.internalAdapter.findUserByEmail(resolvedEmail);
            if (existingSynthetic?.user) {
              throw APIError.from("UNPROCESSABLE_ENTITY", {
                code: "PHONE_ALREADY_EXISTS",
                message: "Ce numéro de téléphone est déjà associé à un compte.",
              });
            }
          }

          const passwordHash = await ctx.context.password.hash(password);
          const now = new Date();

          const createdUser = await ctx.context.internalAdapter.createUser(
            {
              email: resolvedEmail,
              name,
              phone: normalizedPhone,
              role: "client",
              cgvAcceptedAt: now,
              emailVerified: false,
            },
            { method: "phone-password" },
          );

          if (!createdUser) {
            throw APIError.from("UNPROCESSABLE_ENTITY", BASE_ERROR_CODES.FAILED_TO_CREATE_USER);
          }

          await ctx.context.internalAdapter.linkAccount({
            userId: createdUser.id,
            providerId: "credential",
            accountId: createdUser.id,
            password: passwordHash,
          });

          const session = await ctx.context.internalAdapter.createSession(
            createdUser.id,
            rememberMe === false,
          );
          if (!session) {
            throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.FAILED_TO_CREATE_SESSION);
          }

          await setSessionCookie(ctx, { session, user: createdUser }, rememberMe === false);

          return ctx.json({
            token: session.token,
            user: parseUserOutput(ctx.context.options, createdUser),
          });
        },
      ),

      signInPhone: createAuthEndpoint(
        "/sign-in/phone",
        {
          method: "POST",
          use: [formCsrfMiddleware],
          body: signInPhoneSchema,
          metadata: { noStore: true },
        },
        async (ctx) => {
          const { phone, password, rememberMe } = ctx.body;
          const normalizedPhone = normalizePhoneNumber(phone);
          if (!normalizedPhone) {
            throw APIError.from("BAD_REQUEST", {
              code: "INVALID_PHONE_NUMBER",
              message: "Format de numéro de téléphone invalide.",
            });
          }
          if (password.length > ctx.context.password.config.maxPasswordLength) {
            throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.PASSWORD_TOO_LONG);
          }

          const user = await ctx.context.adapter.findOne<
            Record<string, unknown> & {
              id: string;
              email: string;
              name: string;
              emailVerified: boolean;
              createdAt: Date;
              updatedAt: Date;
            }
          >({
            model: "user",
            where: [{ field: "phone", value: normalizedPhone }],
          });

          const credentialAccount = user
            ? await ctx.context.internalAdapter.findCredentialAccount(user.id)
            : null;
          if (!user || !credentialAccount?.password) {
            await ctx.context.password.hash(password);
            throw APIError.from("UNAUTHORIZED", {
              code: "INVALID_PHONE_OR_PASSWORD",
              message: "Numéro de téléphone ou mot de passe incorrect.",
            });
          }

          const valid = await ctx.context.password.verify({
            hash: credentialAccount.password,
            password,
          });
          if (!valid) {
            throw APIError.from("UNAUTHORIZED", {
              code: "INVALID_PHONE_OR_PASSWORD",
              message: "Numéro de téléphone ou mot de passe incorrect.",
            });
          }

          const session = await ctx.context.internalAdapter.createSession(
            user.id,
            rememberMe === false,
          );
          if (!session) {
            throw APIError.from("UNAUTHORIZED", BASE_ERROR_CODES.FAILED_TO_CREATE_SESSION);
          }

          await setSessionCookie(ctx, { session, user }, rememberMe === false);

          return ctx.json({
            redirect: false,
            token: session.token,
            user: parseUserOutput(ctx.context.options, user),
          });
        },
      ),

      signInIdentifier: createAuthEndpoint(
        "/sign-in/identifier",
        {
          method: "POST",
          use: [formCsrfMiddleware],
          body: signInIdentifierSchema,
          metadata: { noStore: true },
        },
        async (ctx) => {
          const { identifier, password, rememberMe } = ctx.body;
          if (password.length > ctx.context.password.config.maxPasswordLength) {
            throw APIError.from("BAD_REQUEST", BASE_ERROR_CODES.PASSWORD_TOO_LONG);
          }

          type AuthUserRow = Record<string, unknown> & {
            id: string;
            email: string;
            name: string;
            emailVerified: boolean;
            createdAt: Date;
            updatedAt: Date;
          };

          let user: AuthUserRow | null = null;
          if (identifier.includes("@")) {
            const record = await ctx.context.internalAdapter.findUserByEmail(
              identifier.toLowerCase(),
              { includeAccounts: true },
            );
            user = (record?.user as AuthUserRow | undefined) ?? null;
          } else {
            const normalizedPhone = normalizePhoneNumber(identifier);
            if (!normalizedPhone) {
              throw APIError.from("BAD_REQUEST", {
                code: "INVALID_IDENTIFIER",
                message: "Identifiant e-mail ou téléphone invalide.",
              });
            }
            user = await ctx.context.adapter.findOne<AuthUserRow>({
              model: "user",
              where: [{ field: "phone", value: normalizedPhone }],
            });
          }

          const credentialAccount = user
            ? await ctx.context.internalAdapter.findCredentialAccount(user.id)
            : null;
          if (!user || !credentialAccount?.password) {
            await ctx.context.password.hash(password);
            throw APIError.from("UNAUTHORIZED", BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD);
          }

          const valid = await ctx.context.password.verify({
            hash: credentialAccount.password,
            password,
          });
          if (!valid) {
            throw APIError.from("UNAUTHORIZED", BASE_ERROR_CODES.INVALID_EMAIL_OR_PASSWORD);
          }

          const session = await ctx.context.internalAdapter.createSession(
            user.id,
            rememberMe === false,
          );
          if (!session) {
            throw APIError.from("UNAUTHORIZED", BASE_ERROR_CODES.FAILED_TO_CREATE_SESSION);
          }

          await setSessionCookie(ctx, { session, user }, rememberMe === false);

          return ctx.json({
            redirect: false,
            token: session.token,
            user: parseUserOutput(ctx.context.options, user),
          });
        },
      ),
    },
    hooks: {
      before: [
        {
          matcher: (ctx) => ctx.path === "/sign-up/email",
          handler: createAuthMiddleware(async (ctx) => {
            const body = (ctx.body ?? {}) as Record<string, unknown>;
            if (body.cgvAccepted !== true) {
              throw APIError.from("BAD_REQUEST", {
                code: "CGV_REQUIRED",
                message: "L'acceptation des CGV est obligatoire pour créer un compte.",
              });
            }

            const sanitizedBody: Record<string, unknown> = { ...body };
            delete sanitizedBody.role;
            delete sanitizedBody.cgvAcceptedAt;

            if (typeof sanitizedBody.phone === "string" && sanitizedBody.phone.trim()) {
              const normalizedPhone = normalizePhoneNumber(sanitizedBody.phone);
              if (!normalizedPhone) {
                throw APIError.from("BAD_REQUEST", {
                  code: "INVALID_PHONE_NUMBER",
                  message: "Format de numéro de téléphone invalide.",
                });
              }
              const existingByPhone = await ctx.context.adapter.findOne<Record<string, unknown>>({
                model: "user",
                where: [{ field: "phone", value: normalizedPhone }],
              });
              if (existingByPhone) {
                throw APIError.from("UNPROCESSABLE_ENTITY", {
                  code: "PHONE_ALREADY_EXISTS",
                  message: "Ce numéro de téléphone est déjà associé à un compte.",
                });
              }
              sanitizedBody.phone = normalizedPhone;
            } else {
              delete sanitizedBody.phone;
            }

            return {
              context: {
                body: sanitizedBody,
              },
            };
          }),
        },
      ],
      after: [
        {
          matcher: (ctx) =>
            ctx.path === "/sign-in/email" ||
            ctx.path === "/sign-in/phone" ||
            ctx.path === "/sign-in/identifier",
          handler: createAuthMiddleware(async (ctx) => {
            const created = ctx.context.newSession;
            if (!created?.user || !options.auditLog) return;
            await options.auditLog.record({
              actorUserId: created.user.id,
              action: "auth.login",
              entityType: "session",
              entityId: created.session.id,
              after: {
                path: ctx.path,
                email: created.user.email,
                phone: (created.user as Record<string, unknown>).phone ?? null,
              },
            });
          }),
        },
      ],
    },
  };
}
