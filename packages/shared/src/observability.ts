import { z } from "zod";

export const DEFAULT_POSTHOG_HOST = "https://eu.i.posthog.com" as const;

export const FUNNEL_EVENTS = {
  CATALOG_PRODUCT_VIEWED: "catalog_product_viewed",
  QUOTE_REQUESTED: "quote_requested",
  QUOTE_VIEWED: "quote_viewed",
  QUOTE_ACCEPTED: "quote_accepted",
  PAYMENT_SUBMITTED: "payment_submitted",
  PAYMENT_CONFIRMED: "payment_confirmed",
} as const;

export const FUNNEL_EVENT_NAMES = [
  FUNNEL_EVENTS.CATALOG_PRODUCT_VIEWED,
  FUNNEL_EVENTS.QUOTE_REQUESTED,
  FUNNEL_EVENTS.QUOTE_VIEWED,
  FUNNEL_EVENTS.QUOTE_ACCEPTED,
  FUNNEL_EVENTS.PAYMENT_SUBMITTED,
  FUNNEL_EVENTS.PAYMENT_CONFIRMED,
] as const;

export type FunnelEventName = (typeof FUNNEL_EVENT_NAMES)[number];

export const FunnelEventNameSchema = z.enum(FUNNEL_EVENT_NAMES);

export const ObservabilityEnvironmentSchema = z.enum([
  "development",
  "preview",
  "staging",
  "production",
]);

export type ObservabilityEnvironment = z.infer<typeof ObservabilityEnvironmentSchema>;

export const FunnelEventPropertiesSchema = z
  .object({
    productId: z.string().min(1).optional(),
    marketplace: z.string().min(1).optional(),
    category: z.string().min(1).optional(),
    categorySlug: z.string().min(1).optional(),
    orderId: z.string().min(1).optional(),
    orderNumber: z.string().min(1).optional(),
    quoteId: z.string().min(1).optional(),
    paymentMethod: z.string().min(1).optional(),
    receptionMode: z.string().min(1).optional(),
    amountFcfa: z.number().finite().nonnegative().optional(),
    amountEurCents: z.number().finite().nonnegative().optional(),
    currency: z.string().min(1).optional(),
    platform: z.enum(["web", "mobile", "api"]).optional(),
    channel: z.enum(["web", "mobile", "whatsapp", "cart"]).optional(),
    source: z.enum(["catalog", "search", "url_paste", "order_detail", "home"]).optional(),
    status: z.string().min(1).optional(),
    toStatus: z.string().min(1).optional(),
    itemCount: z.number().int().nonnegative().optional(),
    quantity: z.number().int().positive().optional(),
    environment: ObservabilityEnvironmentSchema.optional(),
    release: z.string().min(1).optional(),
  })
  .strict();

export type FunnelEventProperties = z.infer<typeof FunnelEventPropertiesSchema>;

export const REDACTED_VALUE = "[REDACTED]" as const;
const REDACTED_EMAIL = "[REDACTED_EMAIL]" as const;
const REDACTED_PHONE = "[REDACTED_PHONE]" as const;
const REDACTED_TOKEN = "[REDACTED_TOKEN]" as const;

const MAX_SANITIZE_DEPTH = 6;

const NORMALIZED_SENSITIVE_KEYS = new Set<string>([
  "email",
  "phone",
  "telephone",
  "tel",
  "mobile",
  "msisdn",
  "payerphone",
  "recipientphone",
  "payername",
  "customername",
  "buyername",
  "sendername",
  "recipientname",
  "clientname",
  "name",
  "username",
  "fullname",
  "firstname",
  "lastname",
  "displayname",
  "nickname",
  "surname",
  "givenname",
  "familyname",
  "middlename",
  "address",
  "addressdetails",
  "neighborhood",
  "street",
  "postal",
  "postalcode",
  "zipcode",
  "password",
  "passwd",
  "pwd",
  "token",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "sessiontoken",
  "authtoken",
  "csrftoken",
  "xsrftoken",
  "secret",
  "authorization",
  "proxyauthorization",
  "cookie",
  "setcookie",
  "jwt",
  "session",
  "sessionid",
  "xsessionid",
  "payer",
  "transactionreference",
  "proof",
  "proofurl",
  "proofkey",
  "proofobjectkey",
  "r2objectkey",
  "objectkey",
  "mediafileid",
  "uploadurl",
  "downloadurl",
  "signedurl",
  "presignedurl",
  "ip",
  "ipaddress",
  "clientip",
  "userip",
  "remoteip",
  "sourceip",
  "realip",
  "remoteaddress",
  "xforwardedfor",
  "xoriginalforwardedfor",
  "xforwardedhost",
  "xrealip",
  "cfconnectingip",
  "trueclientip",
  "xclientip",
  "forwarded",
  "xapikey",
  "apikey",
  "xauthtoken",
  "xcsrftoken",
  "xxsrftoken",
]);

const SENSITIVE_KEY_TOKENS = new Set<string>([
  "email",
  "mail",
  "phone",
  "telephone",
  "tel",
  "msisdn",
  "whatsapp",
  "name",
  "username",
  "address",
  "street",
  "neighborhood",
  "postal",
  "zipcode",
  "password",
  "passwd",
  "pwd",
  "secret",
  "token",
  "jwt",
  "bearer",
  "authorization",
  "cookie",
  "cookies",
  "credential",
  "credentials",
  "signature",
  "session",
  "proof",
  "presigned",
  "ip",
  "ipaddress",
  "forwarded",
  "csrf",
  "xsrf",
]);

const SENSITIVE_KEY_SUBSTRINGS = [
  "email",
  "phone",
  "telephone",
  "msisdn",
  "password",
  "passwd",
  "token",
  "secret",
  "authorization",
  "cookie",
  "address",
  "proofobjectkey",
  "r2objectkey",
  "mediafileid",
  "uploadurl",
  "downloadurl",
  "signedurl",
  "presignedurl",
  "transactionreference",
] as const;

const SENSITIVE_HEADER_KEYS = new Set<string>([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "x-forwarded-for",
  "x-original-forwarded-for",
  "x-forwarded-host",
  "x-real-ip",
  "x-client-ip",
  "cf-connecting-ip",
  "true-client-ip",
  "forwarded",
  "via",
  "x-api-key",
  "x-auth-token",
  "x-csrf-token",
  "x-xsrf-token",
  "x-session-id",
]);

function tokenizeKey(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isSensitiveObservabilityKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (!normalized) {
    return false;
  }
  if (NORMALIZED_SENSITIVE_KEYS.has(normalized)) {
    return true;
  }
  if (SENSITIVE_KEY_SUBSTRINGS.some((fragment) => normalized.includes(fragment))) {
    return true;
  }

  const tokens = tokenizeKey(key);
  if (tokens.some((token) => SENSITIVE_KEY_TOKENS.has(token))) {
    return true;
  }

  const tokenSet = new Set(tokens);
  const hasUrlOrLink = tokenSet.has("url") || tokenSet.has("uri") || tokenSet.has("link");
  if (
    hasUrlOrLink &&
    (tokenSet.has("proof") ||
      tokenSet.has("signed") ||
      tokenSet.has("presigned") ||
      tokenSet.has("upload") ||
      tokenSet.has("download"))
  ) {
    return true;
  }

  if (
    tokenSet.has("key") &&
    (tokenSet.has("proof") ||
      tokenSet.has("r2") ||
      tokenSet.has("s3") ||
      tokenSet.has("object") ||
      tokenSet.has("storage") ||
      tokenSet.has("media") ||
      tokenSet.has("upload") ||
      tokenSet.has("api") ||
      tokenSet.has("auth") ||
      tokenSet.has("secret") ||
      tokenSet.has("private") ||
      tokenSet.has("signing") ||
      tokenSet.has("access") ||
      tokenSet.has("encryption"))
  ) {
    return true;
  }

  if (
    tokenSet.has("mobile") &&
    (tokenSet.has("number") ||
      tokenSet.has("payer") ||
      tokenSet.has("client") ||
      tokenSet.has("user") ||
      tokenSet.has("customer") ||
      tokenSet.has("recipient") ||
      tokenSet.has("sender") ||
      tokenSet.has("buyer") ||
      tokenSet.has("contact"))
  ) {
    return true;
  }

  return false;
}

export function resolveObservabilityEnvironment(
  rawEnv?: string | null,
  nodeEnv?: string | null,
): ObservabilityEnvironment {
  const candidate = (rawEnv?.trim() || nodeEnv?.trim() || "development").toLowerCase();
  if (candidate === "production" || candidate === "prod") {
    return "production";
  }
  if (candidate === "preview") {
    return "preview";
  }
  if (candidate === "staging" || candidate === "stage") {
    return "staging";
  }
  return "development";
}

export interface ObservabilityEnableOptions {
  nodeEnv?: string | null;
  dsnOrKey?: string | null;
  explicitFlag?: string | null;
}

export function isObservabilityEnabled(options: ObservabilityEnableOptions): boolean {
  const credential = options.dsnOrKey?.trim();
  if (!credential) {
    return false;
  }

  const normalizedFlag = options.explicitFlag?.trim().toLowerCase();
  if (normalizedFlag === "false" || normalizedFlag === "0" || normalizedFlag === "off") {
    return false;
  }
  if (normalizedFlag === "true" || normalizedFlag === "1" || normalizedFlag === "on") {
    return true;
  }

  const normalizedNodeEnv = options.nodeEnv?.trim().toLowerCase();
  return normalizedNodeEnv === "production";
}

export function scrubPiiText(text: string): string {
  if (!text) {
    return text;
  }

  let result = text;

  // Mask sensitive query-string parameters (including prefixed/compound keys and X-Amz-*) first
  result = result.replace(
    /([?&])([A-Za-z0-9_.-]+)=([^&#\s]+)/g,
    (fullMatch, prefix: string, paramName: string) => {
      const lowerParam = paramName.toLowerCase();
      if (
        lowerParam === "code" ||
        lowerParam === "sig" ||
        lowerParam.startsWith("x-amz-") ||
        isSensitiveObservabilityKey(paramName)
      ) {
        return `${prefix}${paramName}=${REDACTED_VALUE}`;
      }
      return fullMatch;
    },
  );

  // Mask Bearer tokens (including URL-encoded spaces) and JWTs
  result = result.replace(/Bearer(?:\s+|%20)+[A-Za-z0-9\-._~+/]+=*/gi, `Bearer ${REDACTED_TOKEN}`);
  result = result.replace(
    /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    REDACTED_TOKEN,
  );

  // Mask email addresses (including synthetic @phone.lambano.internal and URL-encoded %40)
  result = result.replace(
    /[A-Za-z0-9._%+-]+(?:@|%40)[A-Za-z0-9-]+(?:(?:\.|%2[Ee])[A-Za-z0-9-]+)*(?:\.|%2[Ee])[A-Za-z]{2,}/gi,
    REDACTED_EMAIL,
  );

  // Mask international E.164 / 00-prefixed / URL-encoded (%2B) phone numbers (e.g., +241062001122, 00241 06 20 01 12 2, %2B33%206%2012%2034%2056%2078)
  result = result.replace(
    /(?<![A-Za-z0-9_])(?:\+|%2[Bb]|00)\d{1,3}(?:(?:[\s.-]|%20|%2[Dd])?(?:\(|%28)?\d{1,4}(?:\)|%29)?){2,6}(?![A-Za-z0-9_])/g,
    (match) => {
      const digitsOnly = match.replace(/%2[0BbDd]|%2[89]/gi, "").replace(/\D/g, "");
      return digitsOnly.length >= 8 ? REDACTED_PHONE : match;
    },
  );

  // Mask Gabon international phone numbers without +/00 prefix (241 + 8 to 9 digits)
  result = result.replace(
    /(?<![A-Za-z0-9_])241(?:(?:[\s./-]|%20|%2[DdFf])?\d){8,9}(?![A-Za-z0-9_])/g,
    REDACTED_PHONE,
  );

  // Mask Gabon local phone numbers (01..., 02..., 06..., 07... with 8 to 10 digits)
  result = result.replace(
    /(?<![A-Za-z0-9_])0[1267](?:(?:[\s./-]|%20|%2[DdFf])?\d){6,8}(?![A-Za-z0-9_])/g,
    (match) => {
      const digitsOnly = match.replace(/%20|%2[DdFf]/gi, "").replace(/\D/g, "");
      return digitsOnly.length >= 8 && digitsOnly.length <= 10 ? REDACTED_PHONE : match;
    },
  );

  return result;
}

export interface ObservabilityUserInput {
  id?: string | null;
  email?: string | null;
  phone?: string | null;
  name?: string | null;
  username?: string | null;
  ip_address?: string | null;
  [key: string]: unknown;
}

export function sanitizeObservabilityUser(
  user?: ObservabilityUserInput | null,
): { id: string } | undefined {
  if (!user || typeof user.id !== "string") {
    return undefined;
  }
  const trimmedId = user.id.trim();
  if (!trimmedId) {
    return undefined;
  }
  return { id: trimmedId };
}

export function sanitizeObservabilityHeaders(
  headers?: Record<string, unknown> | null,
): Record<string, unknown> | undefined {
  if (!headers || typeof headers !== "object") {
    return undefined;
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_HEADER_KEYS.has(lowerKey) || isSensitiveObservabilityKey(key)) {
      continue;
    }
    if (typeof value === "string") {
      sanitized[key] = scrubPiiText(value);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map((entry) =>
        typeof entry === "string" ? scrubPiiText(entry) : entry,
      );
    } else if (value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

function sanitizeValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return scrubPiiText(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value !== "object") {
    return undefined;
  }
  if (seen.has(value)) {
    return "[CIRCULAR]";
  }
  if (depth >= MAX_SANITIZE_DEPTH) {
    return "[TRUNCATED]";
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, seen));
  }

  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (entry === undefined || typeof entry === "function" || typeof entry === "symbol") {
      continue;
    }
    if (isSensitiveObservabilityKey(key)) {
      output[key] = REDACTED_VALUE;
      continue;
    }
    output[key] = sanitizeValue(entry, depth + 1, seen);
  }
  return output;
}

export function sanitizeObservabilityRecord<T extends Record<string, unknown>>(
  input?: T | null,
  depth = 0,
): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  const seen = new WeakSet<object>();
  const result = sanitizeValue(input, depth, seen);
  return result && typeof result === "object" && !Array.isArray(result)
    ? (result as Record<string, unknown>)
    : {};
}

export function sanitizeAnalyticsProperties(
  props?: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!props || typeof props !== "object" || Array.isArray(props)) {
    return {};
  }

  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || typeof value === "function") {
      continue;
    }
    if (isSensitiveObservabilityKey(key)) {
      continue;
    }
    if (typeof value === "string") {
      sanitized[key] = scrubPiiText(value);
    } else if (typeof value === "number" || typeof value === "boolean") {
      sanitized[key] = value;
    } else if (typeof value === "object") {
      sanitized[key] = sanitizeValue(value, 1, new WeakSet<object>());
    }
  }
  return sanitized;
}

export interface SentryBreadcrumbLike {
  message?: string;
  category?: string;
  level?: string;
  type?: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export function sanitizeSentryBreadcrumb<T extends SentryBreadcrumbLike>(breadcrumb: T): T {
  const next: SentryBreadcrumbLike = { ...breadcrumb };
  if (typeof next.message === "string") {
    next.message = scrubPiiText(next.message);
  }
  if (next.data && typeof next.data === "object") {
    next.data = sanitizeObservabilityRecord(next.data);
  }
  return next as T;
}

export interface SentryRequestLike {
  url?: string;
  method?: string;
  query_string?: string | Record<string, unknown>;
  headers?: Record<string, unknown>;
  cookies?: Record<string, unknown>;
  data?: unknown;
  [key: string]: unknown;
}

export interface SentryStackFrameLike {
  filename?: string;
  abs_path?: string;
  module?: string;
  function?: string;
  vars?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface SentryStacktraceLike {
  frames?: SentryStackFrameLike[];
  [key: string]: unknown;
}

export interface SentryExceptionValueLike {
  type?: string;
  value?: string;
  stacktrace?: SentryStacktraceLike;
  [key: string]: unknown;
}

export interface SentryThreadValueLike {
  name?: string;
  stacktrace?: SentryStacktraceLike;
  [key: string]: unknown;
}

export interface SentryEventLike {
  server_name?: string;
  user?: ObservabilityUserInput | null;
  request?: SentryRequestLike;
  breadcrumbs?: SentryBreadcrumbLike[];
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
  message?: string;
  stacktrace?: SentryStacktraceLike;
  exception?: {
    values?: SentryExceptionValueLike[];
    [key: string]: unknown;
  };
  threads?: {
    values?: SentryThreadValueLike[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

function sanitizeSentryStacktrace(stacktrace: SentryStacktraceLike): SentryStacktraceLike {
  if (!Array.isArray(stacktrace.frames)) {
    return { ...stacktrace };
  }

  return {
    ...stacktrace,
    frames: stacktrace.frames.map((frame) => {
      if (!frame || typeof frame !== "object") {
        return frame;
      }
      const nextFrame: SentryStackFrameLike = { ...frame };
      if (typeof nextFrame.filename === "string") {
        nextFrame.filename = scrubPiiText(nextFrame.filename);
      }
      if (typeof nextFrame.abs_path === "string") {
        nextFrame.abs_path = scrubPiiText(nextFrame.abs_path);
      }
      if (typeof nextFrame.module === "string") {
        nextFrame.module = scrubPiiText(nextFrame.module);
      }
      if (typeof nextFrame.function === "string") {
        nextFrame.function = scrubPiiText(nextFrame.function);
      }
      if (nextFrame.vars && typeof nextFrame.vars === "object") {
        nextFrame.vars = sanitizeObservabilityRecord(nextFrame.vars);
      }
      return nextFrame;
    }),
  };
}

export function sanitizeSentryEvent<T extends SentryEventLike>(event: T): T {
  const next: SentryEventLike = { ...event };

  if ("server_name" in next) {
    delete next.server_name;
  }

  const safeUser = sanitizeObservabilityUser(event.user);
  if (safeUser) {
    next.user = safeUser;
  } else {
    delete next.user;
  }

  if (event.request && typeof event.request === "object") {
    const req: SentryRequestLike = { ...event.request };
    if (typeof req.url === "string") {
      req.url = scrubPiiText(req.url);
    }
    if (typeof req.query_string === "string") {
      req.query_string = scrubPiiText(req.query_string);
    } else if (req.query_string && typeof req.query_string === "object") {
      req.query_string = sanitizeObservabilityRecord(req.query_string);
    }
    if (req.headers && typeof req.headers === "object") {
      req.headers = sanitizeObservabilityHeaders(req.headers);
    }
    if ("cookies" in req) {
      delete req.cookies;
    }
    if (typeof req.data === "string") {
      req.data = scrubPiiText(req.data);
    } else if (req.data && typeof req.data === "object") {
      req.data = Array.isArray(req.data)
        ? sanitizeValue(req.data, 0, new WeakSet<object>())
        : sanitizeObservabilityRecord(req.data as Record<string, unknown>);
    }
    next.request = req;
  }

  if (Array.isArray(event.breadcrumbs)) {
    next.breadcrumbs = event.breadcrumbs.map((crumb) => sanitizeSentryBreadcrumb(crumb));
  }

  if (event.extra && typeof event.extra === "object") {
    next.extra = sanitizeObservabilityRecord(event.extra);
  }

  if (event.contexts && typeof event.contexts === "object") {
    next.contexts = sanitizeObservabilityRecord(event.contexts);
  }

  if (event.tags && typeof event.tags === "object") {
    next.tags = sanitizeObservabilityRecord(event.tags);
  }

  if (typeof event.message === "string") {
    next.message = scrubPiiText(event.message);
  }

  if (event.stacktrace && typeof event.stacktrace === "object") {
    next.stacktrace = sanitizeSentryStacktrace(event.stacktrace);
  }

  if (event.exception && Array.isArray(event.exception.values)) {
    next.exception = {
      ...event.exception,
      values: event.exception.values.map((entry) => ({
        ...entry,
        ...(typeof entry.type === "string" ? { type: scrubPiiText(entry.type) } : {}),
        ...(typeof entry.value === "string" ? { value: scrubPiiText(entry.value) } : {}),
        ...(entry.stacktrace && typeof entry.stacktrace === "object"
          ? { stacktrace: sanitizeSentryStacktrace(entry.stacktrace) }
          : {}),
      })),
    };
  }

  if (event.threads && Array.isArray(event.threads.values)) {
    next.threads = {
      ...event.threads,
      values: event.threads.values.map((thread) => ({
        ...thread,
        ...(typeof thread.name === "string" ? { name: scrubPiiText(thread.name) } : {}),
        ...(thread.stacktrace && typeof thread.stacktrace === "object"
          ? { stacktrace: sanitizeSentryStacktrace(thread.stacktrace) }
          : {}),
      })),
    };
  }

  return next as T;
}
