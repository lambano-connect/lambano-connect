import "reflect-metadata";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import { AUDIT_LOG_WRITER_TOKEN, InMemoryAuditLogWriter } from "./audit-log.service.js";
import {
  type CreateAuthDependencies,
  createAuth,
  type ResetPasswordPayload,
} from "./auth.config.js";
import { AUTH_OPTIONS_TOKEN } from "./auth.service.js";
import { PHONE_SYNTHETIC_EMAIL_DOMAIN } from "./phone-auth.plugin.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "./rate-limiter.service.js";

function extractCookieHeader(setCookieHeader: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  return cookies
    .map((entry) => entry.split(";")[0]?.trim())
    .filter(Boolean)
    .join("; ");
}

describe("AuthModule, RBAC, Rate Limiting & Audit Log (#6)", () => {
  let app: NestNodeApplication;
  let memoryDb: MemoryDB;
  let auditWriter: InMemoryAuditLogWriter;
  let rateLimitStore: InMemoryRateLimitStore;
  const resetRequests: ResetPasswordPayload[] = [];

  beforeAll(async () => {
    memoryDb = {
      user: [],
      session: [],
      account: [],
      verification: [],
    };
    auditWriter = new InMemoryAuditLogWriter();
    rateLimitStore = new InMemoryRateLimitStore();

    const authOverrides: Partial<CreateAuthDependencies> = {
      databaseAdapter: memoryAdapter(memoryDb),
      secret: "test-secret-lambano-connect-32-chars-minimum",
      baseURL: "http://localhost:4000",
      trustedOrigins: ["http://localhost:3000"],
      sendResetPassword: async (payload) => {
        resetRequests.push(payload);
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DB_CONNECTION_TOKEN)
      .useValue(null)
      .overrideProvider(DB_TOKEN)
      .useValue(null)
      .overrideProvider(AUTH_OPTIONS_TOKEN)
      .useValue(authOverrides)
      .overrideProvider(AUDIT_LOG_WRITER_TOKEN)
      .useValue(auditWriter)
      .overrideProvider(RATE_LIMIT_STORE_TOKEN)
      .useValue(rateLimitStore)
      .compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  beforeEach(() => {
    if (memoryDb.user) memoryDb.user.length = 0;
    if (memoryDb.session) memoryDb.session.length = 0;
    if (memoryDb.account) memoryDb.account.length = 0;
    if (memoryDb.verification) memoryDb.verification.length = 0;
    auditWriter.clear();
    resetRequests.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it("laisse /health public et exige l'acceptation des CGV sans escalade de rôle à l'inscription e-mail", async () => {
    const healthRes = await app.inject({ method: "GET", url: "/health" });
    expect(healthRes.statusCode).toBe(200);

    // Sans cgvAccepted -> 400
    const missingCgv = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Awa Ndong",
        email: "awa@lambano.ga",
        password: "Password123!",
      },
    });
    expect(missingCgv.statusCode).toBe(400);

    // Tentative d'escalade role: "admin" -> forcé à "client" et cgvAcceptedAt persisté
    const signupRes = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Awa Ndong",
        email: "awa@lambano.ga",
        password: "Password123!",
        phone: "+241 06 11 22 33",
        role: "admin",
        cgvAccepted: true,
      },
    });
    expect(signupRes.statusCode).toBe(200);
    const body = signupRes.json() as {
      token: string;
      user: { id: string; role: string; phone: string; cgvAcceptedAt: string | null };
    };
    expect(body.token).toBeTruthy();
    expect(body.user.role).toBe("client");
    expect(body.user.phone).toBe("+24106112233");
    expect(body.user.cgvAcceptedAt).toBeTruthy();
  });

  it("supporte l'inscription et la connexion par téléphone (+ mot de passe) et par identifiant unifié", async () => {
    const missingCgv = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/phone",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Brice Obame",
        phone: "062001122",
        password: "Password123!",
        cgvAccepted: false,
      },
    });
    expect(missingCgv.statusCode).toBe(400);

    const signupPhone = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/phone",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Brice Obame",
        phone: "062001122",
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    expect(signupPhone.statusCode).toBe(200);
    const created = signupPhone.json() as {
      token: string;
      user: { email: string; phone: string; role: string; cgvAcceptedAt: string };
    };
    expect(created.user.phone).toBe("+241062001122");
    expect(created.user.email).toBe(`241062001122@${PHONE_SYNTHETIC_EMAIL_DOMAIN}`);
    expect(created.user.role).toBe("client");
    expect(created.user.cgvAcceptedAt).toBeTruthy();
    expect(signupPhone.headers["set-auth-token"]).toBeTruthy();

    // Téléphone en doublon -> 422
    const dupPhone = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/phone",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Doublon",
        phone: "+241062001122",
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    expect(dupPhone.statusCode).toBe(422);

    // Connexion via /sign-in/phone
    const loginPhone = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/phone",
      headers: { "content-type": "application/json" },
      payload: {
        phone: "+241 06 20 01 122",
        password: "Password123!",
      },
    });
    expect(loginPhone.statusCode).toBe(200);
    expect(loginPhone.headers["set-auth-token"]).toBeTruthy();

    // Connexion via /sign-in/identifier avec numéro local
    const loginIdentifier = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/identifier",
      headers: { "content-type": "application/json" },
      payload: {
        identifier: "062001122",
        password: "Password123!",
      },
    });
    expect(loginIdentifier.statusCode).toBe(200);
  });

  it("exécute le parcours Mot de passe oublié / réinitialisation et journalise dans audit_log", async () => {
    await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Claire Mba",
        email: "claire@lambano.ga",
        password: "OldPassword123!",
        cgvAccepted: true,
      },
    });

    const reqReset = await app.inject({
      method: "POST",
      url: "/api/auth/request-password-reset",
      headers: { "content-type": "application/json" },
      payload: {
        email: "claire@lambano.ga",
        redirectTo: "http://localhost:3000/reset-password",
      },
    });
    expect(reqReset.statusCode).toBe(200);
    expect(resetRequests).toHaveLength(1);
    const resetToken = resetRequests[0]?.token;
    expect(resetToken).toBeTruthy();

    const doReset = await app.inject({
      method: "POST",
      url: "/api/auth/reset-password",
      headers: { "content-type": "application/json" },
      payload: {
        token: resetToken,
        newPassword: "NewPassword456!",
      },
    });
    expect(doReset.statusCode).toBe(200);

    // Ancien mot de passe refusé
    const oldLogin = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json" },
      payload: {
        email: "claire@lambano.ga",
        password: "OldPassword123!",
      },
    });
    expect(oldLogin.statusCode).toBe(401);

    // Nouveau mot de passe accepté
    const newLogin = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json" },
      payload: {
        email: "claire@lambano.ga",
        password: "NewPassword456!",
      },
    });
    expect(newLogin.statusCode).toBe(200);

    const actions = auditWriter.listAll().map((entry) => entry.action);
    expect(actions).toContain("auth.password_reset_requested");
    expect(actions).toContain("auth.password_reset_completed");
    expect(actions).toContain("auth.login");
  });

  it("gère les sessions unifiées multi-appareils : la déconnexion Web ne révoque pas la session Mobile", async () => {
    const signup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Multi Device",
        email: "multi@lambano.ga",
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    const userId = (signup.json() as { user: { id: string } }).user.id;
    // Promouvoir en operator_fr pour tester un endpoint protégé
    const memUser = memoryDb.user?.find((u) => u.id === userId);
    if (memUser) memUser.role = "operator_fr";

    // Session 1 : Web (cookie HTTP-only)
    const webLogin = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      payload: {
        email: "multi@lambano.ga",
        password: "Password123!",
      },
    });
    expect(webLogin.statusCode).toBe(200);
    const webCookie = extractCookieHeader(webLogin.headers["set-cookie"]);
    expect(webCookie).toContain("better-auth.session_token=");

    // Session 2 : Mobile (Bearer token)
    const mobileLogin = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json" },
      payload: {
        email: "multi@lambano.ga",
        password: "Password123!",
      },
    });
    expect(mobileLogin.statusCode).toBe(200);
    const mobileBearer = String(mobileLogin.headers["set-auth-token"]);
    expect(mobileBearer).toBeTruthy();

    // Les deux sessions accèdent à /operator/parcels
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/operator/parcels",
          headers: { cookie: webCookie },
        })
      ).statusCode,
    ).toBe(200);

    expect(
      (
        await app.inject({
          method: "GET",
          url: "/operator/parcels",
          headers: { authorization: `Bearer ${mobileBearer}` },
        })
      ).statusCode,
    ).toBe(200);

    // Déconnexion sur Web uniquement
    const webLogout = await app.inject({
      method: "POST",
      url: "/api/auth/sign-out",
      headers: {
        cookie: webCookie,
        origin: "http://localhost:3000",
      },
    });
    expect(webLogout.statusCode).toBe(200);

    // Session Web révoquée -> 401
    const webAfterLogout = await app.inject({
      method: "GET",
      url: "/operator/parcels",
      headers: { cookie: webCookie },
    });
    expect(webAfterLogout.statusCode).toBe(401);

    // Session Mobile toujours active -> 200
    const mobileAfterWebLogout = await app.inject({
      method: "GET",
      url: "/operator/parcels",
      headers: { authorization: `Bearer ${mobileBearer}` },
    });
    expect(mobileAfterWebLogout.statusCode).toBe(200);
  });

  it("applique le RBAC côté serveur (client -> 403 sur /admin et /operator, admin change rôle + audit_log)", async () => {
    // Sans auth -> 401
    expect((await app.inject({ method: "GET", url: "/admin/overview" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/operator/parcels" })).statusCode).toBe(401);

    // Inscription client + admin + opérateurs
    const clientSignup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Client Standard",
        email: "client@lambano.ga",
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    const clientData = clientSignup.json() as { token: string; user: { id: string } };
    const clientBearer = String(clientSignup.headers["set-auth-token"]);

    const opGaSignup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Opérateur Gabon",
        email: "opga@lambano.ga",
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    const opGaData = opGaSignup.json() as { user: { id: string } };
    const opGaBearer = String(opGaSignup.headers["set-auth-token"]);
    const opGaMem = memoryDb.user?.find((u) => u.id === opGaData.user.id);
    if (opGaMem) opGaMem.role = "operator_ga";

    const adminSignup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Admin Lambano",
        email: "admin@lambano.ga",
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    const adminData = adminSignup.json() as { user: { id: string } };
    const adminBearer = String(adminSignup.headers["set-auth-token"]);
    const adminMem = memoryDb.user?.find((u) => u.id === adminData.user.id);
    if (adminMem) adminMem.role = "admin";

    // Client -> 403 sur /admin/overview, /admin/users/:id/role et /operator/parcels
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/admin/overview",
          headers: { authorization: `Bearer ${clientBearer}` },
        })
      ).statusCode,
    ).toBe(403);

    expect(
      (
        await app.inject({
          method: "PATCH",
          url: `/admin/users/${clientData.user.id}/role`,
          headers: {
            authorization: `Bearer ${clientBearer}`,
            "content-type": "application/json",
          },
          payload: { role: "admin" },
        })
      ).statusCode,
    ).toBe(403);

    expect(
      (
        await app.inject({
          method: "GET",
          url: "/operator/parcels",
          headers: { authorization: `Bearer ${clientBearer}` },
        })
      ).statusCode,
    ).toBe(403);

    // operator_ga -> 200 sur /operator/parcels (actions Gabon), 403 sur /admin/overview
    const opGaParcels = await app.inject({
      method: "GET",
      url: "/operator/parcels",
      headers: { authorization: `Bearer ${opGaBearer}` },
    });
    expect(opGaParcels.statusCode).toBe(200);
    expect((opGaParcels.json() as { allowedActions: string[] }).allowedActions).toEqual([
      "receive_gabon",
      "mark_available",
      "deliver_parcel",
    ]);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/admin/overview",
          headers: { authorization: `Bearer ${opGaBearer}` },
        })
      ).statusCode,
    ).toBe(403);

    // Admin -> 200 sur /admin/overview et PATCH /admin/users/:id/role + audit_log
    const adminOverview = await app.inject({
      method: "GET",
      url: "/admin/overview",
      headers: { authorization: `Bearer ${adminBearer}` },
    });
    expect(adminOverview.statusCode).toBe(200);

    const promoteRes = await app.inject({
      method: "PATCH",
      url: `/admin/users/${clientData.user.id}/role`,
      headers: {
        authorization: `Bearer ${adminBearer}`,
        "content-type": "application/json",
      },
      payload: { role: "operator_fr" },
    });
    expect(promoteRes.statusCode).toBe(200);
    expect((promoteRes.json() as { user: { role: string } }).user.role).toBe("operator_fr");

    const roleAudit = auditWriter
      .listAll()
      .find((e) => e.action === "user.role_updated" && e.entityId === clientData.user.id);
    expect(roleAudit).toBeDefined();
    expect(roleAudit?.actorUserId).toBe(adminData.user.id);
    expect(roleAudit?.before).toEqual({ role: "client" });
    expect(roleAudit?.after).toEqual({ role: "operator_fr" });

    // Le client promu en operator_fr accède maintenant à /operator/parcels avec actions France
    const promotedParcels = await app.inject({
      method: "GET",
      url: "/operator/parcels",
      headers: { authorization: `Bearer ${clientBearer}` },
    });
    expect(promotedParcels.statusCode).toBe(200);
    expect((promotedParcels.json() as { allowedActions: string[] }).allowedActions).toEqual([
      "receive_france",
      "weigh_parcel",
      "ship_transit",
    ]);
  });

  it("bloque temporairement après 10 échecs de connexion consécutifs (HTTP 429) et réinitialise sur succès", async () => {
    await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Rate Limited User",
        email: "ratelimit@lambano.ga",
        password: "CorrectPassword123!",
        cgvAccepted: true,
      },
    });

    // 5 échecs suivis d'un succès -> compteur remis à zéro
    for (let i = 0; i < 5; i += 1) {
      const fail = await app.inject({
        method: "POST",
        url: "/api/auth/sign-in/email",
        headers: { "content-type": "application/json" },
        payload: { email: "ratelimit@lambano.ga", password: "WrongPassword!" },
      });
      expect(fail.statusCode).toBe(401);
    }

    const okLogin = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json" },
      payload: { email: "ratelimit@lambano.ga", password: "CorrectPassword123!" },
    });
    expect(okLogin.statusCode).toBe(200);

    // 10 échecs consécutifs -> 11e tentative (même avec le bon mot de passe) bloquée en 429
    for (let i = 0; i < 10; i += 1) {
      const fail = await app.inject({
        method: "POST",
        url: "/api/auth/sign-in/email",
        headers: { "content-type": "application/json" },
        payload: { email: "ratelimit@lambano.ga", password: "WrongPassword!" },
      });
      expect(fail.statusCode).toBe(401);
    }

    const blocked = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json" },
      payload: { email: "ratelimit@lambano.ga", password: "CorrectPassword123!" },
    });
    expect(blocked.statusCode).toBe(429);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);

    const blockedAudit = auditWriter.listAll().find((e) => e.action === "auth.login_blocked");
    expect(blockedAudit).toBeDefined();
  });

  it("bloque après 10 échecs malgré la rotation des formats téléphone, e-mail synthétique et e-mail réel sans bloquer un autre utilisateur sur la même IP", async () => {
    const sharedIpHeader = { "x-forwarded-for": "198.51.100.42" };

    const targetSignup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/phone",
      headers: { "content-type": "application/json", ...sharedIpHeader },
      payload: {
        name: "Target User",
        phone: "+241069998877",
        email: "target@lambano.ga",
        password: "TargetPassword123!",
        cgvAccepted: true,
      },
    });
    expect(targetSignup.statusCode).toBe(200);

    const otherSignup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json", ...sharedIpHeader },
      payload: {
        name: "Distinct User",
        email: "distinct@lambano.ga",
        phone: "+241061234567",
        password: "DistinctPassword123!",
        cgvAccepted: true,
      },
    });
    expect(otherSignup.statusCode).toBe(200);

    const attempts: Array<{ url: string; payload: Record<string, string> }> = [
      {
        url: "/api/auth/sign-in/phone",
        payload: { phone: "+241069998877", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/phone",
        payload: { phone: "069998877", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/phone",
        payload: { phone: "00241069998877", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/phone",
        payload: { phone: "241069998877", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/identifier",
        payload: { identifier: "+241 (06) 99-98-877", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/identifier",
        payload: {
          identifier: `241069998877@${PHONE_SYNTHETIC_EMAIL_DOMAIN}`,
          password: "WrongPassword!",
        },
      },
      {
        url: "/api/auth/sign-in/email",
        payload: { email: "target@lambano.ga", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/identifier",
        payload: { identifier: "target@lambano.ga", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/identifier",
        payload: { identifier: "069998877", password: "WrongPassword!" },
      },
      {
        url: "/api/auth/sign-in/email",
        payload: { email: "TARGET@LAMBANO.GA", password: "WrongPassword!" },
      },
    ];

    for (const attempt of attempts) {
      const res = await app.inject({
        method: "POST",
        url: attempt.url,
        headers: { "content-type": "application/json", ...sharedIpHeader },
        payload: attempt.payload,
      });
      expect(res.statusCode).toBe(401);
    }

    // 11e tentative (avec le bon mot de passe) via téléphone ou e-mail -> 429 + Retry-After
    const blockedByPhone = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/phone",
      headers: { "content-type": "application/json", ...sharedIpHeader },
      payload: { phone: "069998877", password: "TargetPassword123!" },
    });
    expect(blockedByPhone.statusCode).toBe(429);
    expect(Number(blockedByPhone.headers["retry-after"])).toBeGreaterThan(0);

    const blockedByEmail = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json", ...sharedIpHeader },
      payload: { email: "target@lambano.ga", password: "TargetPassword123!" },
    });
    expect(blockedByEmail.statusCode).toBe(429);
    expect(Number(blockedByEmail.headers["retry-after"])).toBeGreaterThan(0);

    const blockedByIdentifier = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/identifier",
      headers: { "content-type": "application/json", ...sharedIpHeader },
      payload: { identifier: "00241069998877", password: "TargetPassword123!" },
    });
    expect(blockedByIdentifier.statusCode).toBe(429);
    expect(Number(blockedByIdentifier.headers["retry-after"])).toBeGreaterThan(0);

    // Un utilisateur distinct sur la même IP reste autorisé (HTTP 200)
    const distinctLogin = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/email",
      headers: { "content-type": "application/json", ...sharedIpHeader },
      payload: { email: "distinct@lambano.ga", password: "DistinctPassword123!" },
    });
    expect(distinctLogin.statusCode).toBe(200);
  });

  it("applique le rate limiting de façon identique avec un slash final sur /api/auth/sign-in/phone/", async () => {
    const signup = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/phone",
      headers: { "content-type": "application/json" },
      payload: {
        name: "Slash Test",
        phone: "+241067778899",
        password: "SlashPassword123!",
        cgvAccepted: true,
      },
    });
    expect(signup.statusCode).toBe(200);

    for (let i = 0; i < 10; i += 1) {
      const fail = await app.inject({
        method: "POST",
        url: "/api/auth/sign-in/phone/",
        headers: { "content-type": "application/json" },
        payload: { phone: "067778899", password: "WrongPassword!" },
      });
      expect(fail.statusCode).toBe(401);
    }

    const blocked = await app.inject({
      method: "POST",
      url: "/api/auth/sign-in/phone/",
      headers: { "content-type": "application/json" },
      payload: { phone: "+241067778899", password: "SlashPassword123!" },
    });
    expect(blocked.statusCode).toBe(429);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("refuse de démarrer createAuth() en NODE_ENV=production sans BETTER_AUTH_SECRET valide (>= 32 caractères)", () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousSecret = process.env.BETTER_AUTH_SECRET;
    const adapter = memoryAdapter({ user: [], session: [], account: [], verification: [] });

    try {
      process.env.NODE_ENV = "production";
      delete process.env.BETTER_AUTH_SECRET;
      expect(() => createAuth({ databaseAdapter: adapter })).toThrow(/BETTER_AUTH_SECRET/);

      process.env.BETTER_AUTH_SECRET = "   ";
      expect(() => createAuth({ databaseAdapter: adapter })).toThrow(/BETTER_AUTH_SECRET/);

      process.env.BETTER_AUTH_SECRET = "too-short-secret";
      expect(() => createAuth({ databaseAdapter: adapter })).toThrow(/BETTER_AUTH_SECRET/);

      process.env.BETTER_AUTH_SECRET = "valid-production-secret-at-least-32-characters";
      expect(() => createAuth({ databaseAdapter: adapter })).not.toThrow();
    } finally {
      if (previousNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = previousNodeEnv;
      }
      if (previousSecret === undefined) {
        delete process.env.BETTER_AUTH_SECRET;
      } else {
        process.env.BETTER_AUTH_SECRET = previousSecret;
      }
    }
  });
});
