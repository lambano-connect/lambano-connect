import "reflect-metadata";
import crypto from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import {
  AUDIT_LOG_WRITER_TOKEN,
  AuditLogService,
  InMemoryAuditLogWriter,
} from "../auth/audit-log.service.js";
import type { CreateAuthDependencies } from "../auth/auth.config.js";
import { AUTH_OPTIONS_TOKEN } from "../auth/auth.service.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "../auth/rate-limiter.service.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import {
  R2_PRESIGN_FN_TOKEN,
  R2_STORAGE_CONFIG_TOKEN,
  type R2PresignFn,
} from "../uploads/r2-storage.service.js";
import {
  InMemoryUploadsRepository,
  UPLOADS_REPOSITORY_TOKEN,
} from "../uploads/uploads.repository.js";
import { ManualPaymentGateway } from "./manual-payment.gateway.js";
import { MockPaymentGateway } from "./mock-payment.gateway.js";
import {
  MANUAL_PAYMENT_GATEWAY_TOKEN,
  PAYMENT_GATEWAY_TOKEN,
} from "./payment-gateway.interface.js";
import { InMemoryPaymentsRepository, PAYMENTS_REPOSITORY_TOKEN } from "./payments.repository.js";

const WEBHOOK_SECRET = "integration-webhook-secret-32-chars-ok";

async function createTestApp(options?: {
  manualPaymentEnabled?: boolean;
  activeGateway?: "mock" | "manual";
}) {
  const memoryDb: MemoryDB = { user: [], session: [], account: [], verification: [] };
  const auditWriter = new InMemoryAuditLogWriter();
  const uploadsRepo = new InMemoryUploadsRepository();
  const auditService = new AuditLogService(null, auditWriter);
  const paymentsRepo = new InMemoryPaymentsRepository(auditService, { uploadsRepo });

  const authOverrides: Partial<CreateAuthDependencies> = {
    databaseAdapter: memoryAdapter(memoryDb),
    secret: "test-secret-lambano-connect-32-chars-minimum",
    baseURL: "http://localhost:4000",
    trustedOrigins: ["http://localhost:3000"],
  };

  const presignSpy: R2PresignFn = async (_client, command, presignOpts) => {
    if (command instanceof PutObjectCommand) {
      return `https://minio.local/lambano-private/${command.input.Key}?X-Amz-Expires=${presignOpts.expiresIn}&op=put`;
    }
    if (command instanceof GetObjectCommand) {
      return `https://minio.local/lambano-private/${command.input.Key}?X-Amz-Expires=${presignOpts.expiresIn}&op=get`;
    }
    throw new Error("Unsupported command");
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
    .useValue(new InMemoryRateLimitStore())
    .overrideProvider(UPLOADS_REPOSITORY_TOKEN)
    .useValue(uploadsRepo)
    .overrideProvider(R2_STORAGE_CONFIG_TOKEN)
    .useValue({
      endpoint: "http://127.0.0.1:9000",
      bucketName: "lambano-private",
      accessKeyId: "test-access-key",
      secretAccessKey: "test-secret-key",
      region: "auto",
      forcePathStyle: true,
      presignExpiresSeconds: 300,
    })
    .overrideProvider(R2_PRESIGN_FN_TOKEN)
    .useValue(presignSpy)
    .overrideProvider(PAYMENTS_REPOSITORY_TOKEN)
    .useValue(paymentsRepo)
    .overrideProvider(MANUAL_PAYMENT_GATEWAY_TOKEN)
    .useValue(new ManualPaymentGateway(options?.manualPaymentEnabled ?? true))
    .overrideProvider(PAYMENT_GATEWAY_TOKEN)
    .useValue(
      options?.activeGateway === "manual"
        ? new ManualPaymentGateway(options?.manualPaymentEnabled ?? true)
        : new MockPaymentGateway({ defaultScenario: "success", webhookSecret: WEBHOOK_SECRET }),
    )
    .compile();

  const app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter(), {
    rawBody: true,
  });
  await app.init();

  return { app, memoryDb, auditWriter, uploadsRepo, paymentsRepo };
}

describe("PaymentsModule & Flux Manuel -> Confirmation Admin (#11)", () => {
  let app: NestNodeApplication;
  let memoryDb: MemoryDB;
  let auditWriter: InMemoryAuditLogWriter;
  let uploadsRepo: InMemoryUploadsRepository;
  let paymentsRepo: InMemoryPaymentsRepository;

  async function signupAndSetRole(params: {
    name: string;
    email: string;
    role: "client" | "operator_fr" | "operator_ga" | "admin";
  }): Promise<{ userId: string; token: string }> {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/sign-up/email",
      headers: { "content-type": "application/json" },
      payload: {
        name: params.name,
        email: params.email,
        password: "Password123!",
        cgvAccepted: true,
      },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { user: { id: string } };
    const token = res.headers["set-auth-token"] as string;
    expect(token).toBeTruthy();

    if (params.role !== "client") {
      const users = (memoryDb.user ?? []) as Array<{ id: string; role: string }>;
      const target = users.find((u) => u.id === body.user.id);
      if (target) target.role = params.role;
    }

    return { userId: body.user.id, token };
  }

  function seedReadyOrderAndQuote(params: {
    orderId: string;
    orderNumber: string;
    userId: string;
    quoteId?: string;
    quoteType?: "INITIAL" | "WEIGHT_TOPUP";
    totalFcfa?: number;
    quoteStatus?: "PENDING_VALIDATION" | "SENT" | "ACCEPTED" | "REFUSED" | "EXPIRED";
    expiresAt?: Date;
  }) {
    const now = new Date();
    paymentsRepo.seedOrder({
      id: params.orderId,
      orderNumber: params.orderNumber,
      userId: params.userId,
      serviceType: "SHOP",
      status: "QUOTE_READY",
      parallelStatus: null,
      recipientName: "Jean Mbadinga",
      recipientPhone: "+24107000010",
      createdAt: now,
      updatedAt: now,
    });
    paymentsRepo.seedQuote({
      id: params.quoteId ?? `qt_${params.orderId}`,
      orderId: params.orderId,
      version: 1,
      quoteType: params.quoteType ?? "INITIAL",
      status: params.quoteStatus ?? "SENT",
      totalEurCents: 4500,
      totalFcfa: params.totalFcfa ?? 29518,
      expiresAt: params.expiresAt ?? new Date(Date.now() + 48 * 3600 * 1000),
      createdAt: now,
    });
  }

  beforeAll(async () => {
    const ctx = await createTestApp({ manualPaymentEnabled: true });
    app = ctx.app;
    memoryDb = ctx.memoryDb;
    auditWriter = ctx.auditWriter;
    uploadsRepo = ctx.uploadsRepo;
    paymentsRepo = ctx.paymentsRepo;
  });

  beforeEach(() => {
    if (memoryDb.user) memoryDb.user.length = 0;
    if (memoryDb.session) memoryDb.session.length = 0;
    if (memoryDb.account) memoryDb.account.length = 0;
    if (memoryDb.verification) memoryDb.verification.length = 0;
    auditWriter.clear();
    uploadsRepo.clear();
    paymentsRepo.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  it("rejette les accès non authentifiés (401) et applique RBAC strict (403) sur soumission et confirmation admin", async () => {
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/orders/ord_1/payments/manual",
          headers: { "content-type": "application/json" },
          payload: {},
        })
      ).statusCode,
    ).toBe(401);

    expect((await app.inject({ method: "GET", url: "/admin/payments" })).statusCode).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/admin/payments/pay_1/confirm",
          headers: { "content-type": "application/json" },
          payload: {},
        })
      ).statusCode,
    ).toBe(401);

    const clientA = await signupAndSetRole({
      name: "Client A",
      email: "client.a.pay@lambano.ga",
      role: "client",
    });
    const clientB = await signupAndSetRole({
      name: "Client B",
      email: "client.b.pay@lambano.ga",
      role: "client",
    });
    const operatorFr = await signupAndSetRole({
      name: "Opérateur FR",
      email: "op.fr.pay@lambano.ga",
      role: "operator_fr",
    });
    const operatorGa = await signupAndSetRole({
      name: "Opérateur GA",
      email: "op.ga.pay@lambano.ga",
      role: "operator_ga",
    });

    seedReadyOrderAndQuote({
      orderId: "ord_rbac",
      orderNumber: "LAM-2026-0001",
      userId: clientA.userId,
    });
    paymentsRepo.seedMediaFile({
      id: "med_a",
      ownerUserId: clientA.userId,
      purpose: "PAYMENT_PROOF",
      orderId: "ord_rbac",
      paymentId: null,
      shipmentId: null,
      r2ObjectKey: "payment-proofs/ord_rbac/med_a.webp",
      mimeType: "image/webp",
      sizeBytes: 95_000,
      createdAt: new Date(),
    });

    // Client B ne peut pas payer la commande de Client A -> 403
    const crossClientRes = await app.inject({
      method: "POST",
      url: "/orders/ord_rbac/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${clientB.token}`,
      },
      payload: {
        method: "airtel",
        transactionReference: "AM-CROSS-001",
        mediaFileId: "med_a",
      },
    });
    expect(crossClientRes.statusCode).toBe(403);

    // Opérateur FR ne peut pas soumettre un paiement manuel client -> 403
    const opSubmitRes = await app.inject({
      method: "POST",
      url: "/orders/ord_rbac/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${operatorFr.token}`,
      },
      payload: {
        method: "airtel",
        transactionReference: "AM-OP-001",
        mediaFileId: "med_a",
      },
    });
    expect(opSubmitRes.statusCode).toBe(403);

    // Client, operator_fr et operator_ga ne peuvent pas accéder à /admin/payments* -> 403
    for (const token of [clientA.token, operatorFr.token, operatorGa.token]) {
      expect(
        (
          await app.inject({
            method: "GET",
            url: "/admin/payments",
            headers: { authorization: `Bearer ${token}` },
          })
        ).statusCode,
      ).toBe(403);

      expect(
        (
          await app.inject({
            method: "POST",
            url: "/admin/payments/pay_1/confirm",
            headers: {
              "content-type": "application/json",
              authorization: `Bearer ${token}`,
            },
            payload: {},
          })
        ).statusCode,
      ).toBe(403);

      expect(
        (
          await app.inject({
            method: "POST",
            url: "/admin/payments/pay_1/reject",
            headers: {
              "content-type": "application/json",
              authorization: `Bearer ${token}`,
            },
            payload: { rejectionReason: "Refus non autorisé" },
          })
        ).statusCode,
      ).toBe(403);
    }
  });

  it("exécute le flux manuel complet : POST /uploads/presign -> POST /orders/:id/payments/manual -> POST /admin/payments/:id/confirm -> Commande confirmée + garde double-confirm (409)", async () => {
    const client = await signupAndSetRole({
      name: "Client Flux",
      email: "client.flow@lambano.ga",
      role: "client",
    });
    const admin = await signupAndSetRole({
      name: "Admin A5",
      email: "admin.flow@lambano.ga",
      role: "admin",
    });

    seedReadyOrderAndQuote({
      orderId: "ord_flow",
      orderNumber: "LAM-2026-0042",
      userId: client.userId,
      totalFcfa: 42_500,
    });

    // 1. Client demande une URL présignée R2 pour la capture de paiement
    const presignRes = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 120_000,
        orderId: "ord_flow",
      },
    });
    expect(presignRes.statusCode).toBe(201);
    const { mediaFileId, r2ObjectKey } = presignRes.json() as {
      mediaFileId: string;
      r2ObjectKey: string;
    };

    // 2. Client soumet sa preuve de paiement manuel Airtel Money
    const submitRes = await app.inject({
      method: "POST",
      url: "/orders/ord_flow/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        method: "airtel",
        transactionReference: "AM-LBV-20261202-8899",
        payerPhone: "+24107112233",
        mediaFileId,
        r2ObjectKey,
      },
    });
    expect(submitRes.statusCode).toBe(201);
    const submitBody = submitRes.json() as {
      payment: { id: string; status: string; gateway: string; method: string; amountFcfa: number };
      order: { status: string };
      statusLabel: string;
    };
    expect(submitBody.payment.status).toBe("PENDING");
    expect(submitBody.payment.gateway).toBe("MANUAL");
    expect(submitBody.payment.method).toBe("AIRTEL_MONEY");
    expect(submitBody.payment.amountFcfa).toBe(42_500);
    expect(submitBody.order.status).toBe("PAYMENT_VERIFICATION");

    const paymentId = submitBody.payment.id;

    // 3. L'admin liste les paiements PENDING dans A5
    const listRes = await app.inject({
      method: "GET",
      url: "/admin/payments?status=PENDING",
      headers: { authorization: `Bearer ${admin.token}` },
    });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json() as {
      payments: Array<{ payment: { id: string }; mediaFiles: Array<{ id: string }> }>;
    };
    expect(listBody.payments).toHaveLength(1);
    expect(listBody.payments[0]?.payment.id).toBe(paymentId);
    expect(listBody.payments[0]?.mediaFiles[0]?.id).toBe(mediaFileId);

    // 4. L'admin confirme le paiement manuel -> ORDER_CONFIRMED ("Commande confirmée")
    const confirmRes = await app.inject({
      method: "POST",
      url: `/admin/payments/${paymentId}/confirm`,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${admin.token}`,
      },
      payload: { note: "Capture Airtel Money vérifiée sur compte marchand." },
    });
    expect(confirmRes.statusCode).toBe(200);
    const confirmBody = confirmRes.json() as {
      payment: { status: string; confirmedByUserId: string; confirmedAt: string };
      order: { status: string };
      statusLabel: string;
    };
    expect(confirmBody.payment.status).toBe("CONFIRMED");
    expect(confirmBody.payment.confirmedByUserId).toBe(admin.userId);
    expect(confirmBody.payment.confirmedAt).toBeTruthy();
    expect(confirmBody.order.status).toBe("ORDER_CONFIRMED");
    expect(confirmBody.statusLabel).toBe("Commande confirmée");

    // 5. Double confirmation interdite -> 409
    const doubleConfirmRes = await app.inject({
      method: "POST",
      url: `/admin/payments/${paymentId}/confirm`,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${admin.token}`,
      },
      payload: {},
    });
    expect(doubleConfirmRes.statusCode).toBe(409);

    // 6. Vérification historique & audit_log
    const orderRes = await app.inject({
      method: "GET",
      url: "/orders/ord_flow",
      headers: { authorization: `Bearer ${client.token}` },
    });
    expect(orderRes.statusCode).toBe(200);
    const orderBody = orderRes.json() as {
      order: { status: string };
      statusMeta: { clientLabel: string };
      statusHistory: Array<{ fromStatus: string; toStatus: string }>;
    };
    expect(orderBody.order.status).toBe("ORDER_CONFIRMED");
    expect(orderBody.statusMeta.clientLabel).toBe("Commande confirmée");
    expect(orderBody.statusHistory.map((h) => h.toStatus)).toEqual([
      "PAYMENT_VERIFICATION",
      "ORDER_CONFIRMED",
    ]);

    const audits = auditWriter.listAll();
    expect(audits.map((a) => a.action)).toContain("payment.manual_submitted");
    expect(audits.map((a) => a.action)).toContain("payment.manual_confirmed");
  });

  it("gère le rejet admin (PAYMENT_VERIFICATION -> QUOTE_READY), les validations (400/409) et les devis expirés", async () => {
    const client = await signupAndSetRole({
      name: "Client Reject",
      email: "client.reject@lambano.ga",
      role: "client",
    });
    const admin = await signupAndSetRole({
      name: "Admin Reject",
      email: "admin.reject@lambano.ga",
      role: "admin",
    });

    // Devis expiré -> 409
    seedReadyOrderAndQuote({
      orderId: "ord_expired",
      orderNumber: "LAM-2026-0098",
      userId: client.userId,
      expiresAt: new Date(Date.now() - 60_000),
    });
    paymentsRepo.seedMediaFile({
      id: "med_exp",
      ownerUserId: client.userId,
      purpose: "PAYMENT_PROOF",
      orderId: "ord_expired",
      paymentId: null,
      shipmentId: null,
      r2ObjectKey: "payment-proofs/ord_expired/med_exp.webp",
      mimeType: "image/webp",
      sizeBytes: 40_000,
      createdAt: new Date(),
    });

    const expiredRes = await app.inject({
      method: "POST",
      url: "/orders/ord_expired/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        method: "mobicash",
        transactionReference: "MC-EXP-001",
        mediaFileId: "med_exp",
      },
    });
    expect(expiredRes.statusCode).toBe(409);

    // Commande valide -> soumission puis rejet admin -> retour QUOTE_READY
    seedReadyOrderAndQuote({
      orderId: "ord_rej",
      orderNumber: "LAM-2026-0099",
      userId: client.userId,
    });
    paymentsRepo.seedMediaFile({
      id: "med_rej",
      ownerUserId: client.userId,
      purpose: "PAYMENT_PROOF",
      orderId: "ord_rej",
      paymentId: null,
      shipmentId: null,
      r2ObjectKey: "payment-proofs/ord_rej/med_rej.webp",
      mimeType: "image/webp",
      sizeBytes: 40_000,
      createdAt: new Date(),
    });

    // Validation body sans preuve -> 400
    const badBodyRes = await app.inject({
      method: "POST",
      url: "/orders/ord_rej/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        method: "mobicash",
        transactionReference: "MC-001",
      },
    });
    expect(badBodyRes.statusCode).toBe(400);

    const submitRes = await app.inject({
      method: "POST",
      url: "/orders/ord_rej/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        method: "mobicash",
        transactionReference: "MC-REJ-001",
        mediaFileId: "med_rej",
      },
    });
    expect(submitRes.statusCode).toBe(201);
    const paymentId = (submitRes.json() as { payment: { id: string } }).payment.id;

    const rejectRes = await app.inject({
      method: "POST",
      url: `/admin/payments/${paymentId}/reject`,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${admin.token}`,
      },
      payload: { rejectionReason: "Référence introuvable sur le relevé MobiCash." },
    });
    expect(rejectRes.statusCode).toBe(200);
    const rejectBody = rejectRes.json() as {
      payment: { status: string; rejectionReason: string };
      order: { status: string };
    };
    expect(rejectBody.payment.status).toBe("REJECTED");
    expect(rejectBody.payment.rejectionReason).toContain("MobiCash");
    expect(rejectBody.order.status).toBe("QUOTE_READY");
  });

  it("vérifie le webhook @Public() POST /payments/webhook par HMAC-SHA256 sur rawBody", async () => {
    const client = await signupAndSetRole({
      name: "Client Webhook",
      email: "client.webhook@lambano.ga",
      role: "client",
    });

    seedReadyOrderAndQuote({
      orderId: "ord_wh",
      orderNumber: "LAM-2026-0150",
      userId: client.userId,
      totalFcfa: 19_500,
    });
    paymentsRepo.payments.set("pay_wh", {
      id: "pay_wh",
      orderId: "ord_wh",
      quoteId: "qt_ord_wh",
      method: "AIRTEL_MONEY",
      gateway: "MOCK",
      amountFcfa: 19_500,
      transactionReference: "LAM-2026-0150-WH",
      payerPhone: "+24107000010",
      status: "PENDING",
      confirmedByUserId: null,
      confirmedAt: null,
      rejectionReason: null,
      createdAt: new Date(),
    });
    const order = paymentsRepo.orders.get("ord_wh");
    if (order) order.status = "PAYMENT_VERIFICATION";

    const webhookBody = JSON.stringify({
      eventId: "evt_wh_1",
      gatewayTransactionId: "mock_tx_wh_1",
      reference: "LAM-2026-0150-WH",
      status: "succeeded",
      amountFcfa: 19_500,
    });

    // Signature invalide -> 401
    const badSigRes = await app.inject({
      method: "POST",
      url: "/payments/webhook",
      headers: {
        "content-type": "application/json",
        "x-lambano-signature": `sha256=${"a".repeat(64)}`,
      },
      payload: webhookBody,
    });
    expect(badSigRes.statusCode).toBe(401);

    // Signature HMAC valide -> 200 et passage ORDER_CONFIRMED
    const validSig = `sha256=${crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(webhookBody)
      .digest("hex")}`;

    const okRes = await app.inject({
      method: "POST",
      url: "/payments/webhook",
      headers: {
        "content-type": "application/json",
        "x-lambano-signature": validSig,
      },
      payload: webhookBody,
    });
    expect(okRes.statusCode).toBe(200);
    const okBody = okRes.json() as {
      received: boolean;
      alreadyProcessed: boolean;
      payment: { status: string };
      order: { status: string };
      statusLabel: string;
    };
    expect(okBody.received).toBe(true);
    expect(okBody.alreadyProcessed).toBe(false);
    expect(okBody.payment.status).toBe("CONFIRMED");
    expect(okBody.order.status).toBe("ORDER_CONFIRMED");
    expect(okBody.statusLabel).toBe("Commande confirmée");

    // Rejeu idempotent
    const replayRes = await app.inject({
      method: "POST",
      url: "/payments/webhook",
      headers: {
        "content-type": "application/json",
        "x-lambano-signature": validSig,
      },
      payload: webhookBody,
    });
    expect(replayRes.statusCode).toBe(200);
    expect((replayRes.json() as { alreadyProcessed: boolean }).alreadyProcessed).toBe(true);
  });

  it("refuse le paiement manuel avec 503 lorsque MANUAL_PAYMENT_ENABLED=false", async () => {
    const disabledCtx = await createTestApp({ manualPaymentEnabled: false });
    try {
      const signup = await disabledCtx.app.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: { "content-type": "application/json" },
        payload: {
          name: "Client Flag",
          email: "client.flag@lambano.ga",
          password: "Password123!",
          cgvAccepted: true,
        },
      });
      const token = signup.headers["set-auth-token"] as string;
      const userId = (signup.json() as { user: { id: string } }).user.id;

      disabledCtx.paymentsRepo.seedOrder({
        id: "ord_flag",
        orderNumber: "LAM-2026-0503",
        userId,
        serviceType: "SHOP",
        status: "QUOTE_READY",
        parallelStatus: null,
        recipientName: "Client Flag",
        recipientPhone: "+24107000010",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await disabledCtx.app.inject({
        method: "POST",
        url: "/orders/ord_flag/payments/manual",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        payload: {
          method: "airtel",
          transactionReference: "AM-FLAG-001",
          mediaFileId: "med_flag",
        },
      });
      expect(res.statusCode).toBe(503);
    } finally {
      await disabledCtx.app.close();
    }
  });

  it("rejette POST /payments/initiate en mode PAYMENT_GATEWAY=manual (400) sans modifier la commande", async () => {
    const manualCtx = await createTestApp({ activeGateway: "manual", manualPaymentEnabled: true });
    try {
      const signup = await manualCtx.app.inject({
        method: "POST",
        url: "/api/auth/sign-up/email",
        headers: { "content-type": "application/json" },
        payload: {
          name: "Client Bypass",
          email: "client.bypass.manual@lambano.ga",
          password: "Password123!",
          cgvAccepted: true,
        },
      });
      expect(signup.statusCode).toBe(200);
      const token = signup.headers["set-auth-token"] as string;
      const userId = (signup.json() as { user: { id: string } }).user.id;

      const now = new Date();
      manualCtx.paymentsRepo.seedOrder({
        id: "ord_manual_bypass",
        orderNumber: "LAM-2026-0601",
        userId,
        serviceType: "SHOP",
        status: "QUOTE_READY",
        parallelStatus: null,
        recipientName: "Client Bypass",
        recipientPhone: "+24107000010",
        createdAt: now,
        updatedAt: now,
      });
      manualCtx.paymentsRepo.seedQuote({
        id: "qt_manual_bypass",
        orderId: "ord_manual_bypass",
        version: 1,
        quoteType: "INITIAL",
        status: "SENT",
        totalEurCents: 4500,
        totalFcfa: 29518,
        expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
        createdAt: now,
      });

      const res = await manualCtx.app.inject({
        method: "POST",
        url: "/payments/initiate",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        payload: {
          orderId: "ord_manual_bypass",
          method: "airtel",
          msisdn: "+24107000010",
          proofObjectKey: "forged/unverified-key.webp",
        },
      });
      expect(res.statusCode).toBe(400);
      expect(manualCtx.paymentsRepo.orders.get("ord_manual_bypass")?.status).toBe("QUOTE_READY");
      expect(manualCtx.paymentsRepo.payments.size).toBe(0);
    } finally {
      await manualCtx.app.close();
    }
  });

  it("rejette POST /payments/initiate sous MockPaymentGateway pour devis REFUSED, PENDING_VALIDATION, WEIGHT_TOPUP et paiement PENDING en double (409)", async () => {
    const client = await signupAndSetRole({
      name: "Client Guards",
      email: "client.guards@lambano.ga",
      role: "client",
    });

    seedReadyOrderAndQuote({
      orderId: "ord_refused",
      orderNumber: "LAM-2026-0701",
      userId: client.userId,
      quoteStatus: "REFUSED",
    });
    const refusedRes = await app.inject({
      method: "POST",
      url: "/payments/initiate",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        orderId: "ord_refused",
        method: "airtel",
        msisdn: "+24107000010",
      },
    });
    expect(refusedRes.statusCode).toBe(409);
    expect(paymentsRepo.orders.get("ord_refused")?.status).toBe("QUOTE_READY");

    seedReadyOrderAndQuote({
      orderId: "ord_pending_val",
      orderNumber: "LAM-2026-0702",
      userId: client.userId,
      quoteStatus: "PENDING_VALIDATION",
    });
    const pendingValRes = await app.inject({
      method: "POST",
      url: "/payments/initiate",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        orderId: "ord_pending_val",
        method: "airtel",
        msisdn: "+24107000010",
      },
    });
    expect(pendingValRes.statusCode).toBe(409);
    expect(paymentsRepo.orders.get("ord_pending_val")?.status).toBe("QUOTE_READY");

    seedReadyOrderAndQuote({
      orderId: "ord_topup",
      orderNumber: "LAM-2026-0703",
      userId: client.userId,
      quoteType: "WEIGHT_TOPUP",
      quoteStatus: "SENT",
    });
    const topupRes = await app.inject({
      method: "POST",
      url: "/payments/initiate",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        orderId: "ord_topup",
        method: "airtel",
        msisdn: "+24107000010",
      },
    });
    expect(topupRes.statusCode).toBe(409);
    expect(paymentsRepo.orders.get("ord_topup")?.status).toBe("QUOTE_READY");

    seedReadyOrderAndQuote({
      orderId: "ord_dup_pending",
      orderNumber: "LAM-2026-0704",
      userId: client.userId,
      quoteStatus: "SENT",
    });
    paymentsRepo.payments.set("pay_existing_pending", {
      id: "pay_existing_pending",
      orderId: "ord_dup_pending",
      quoteId: "qt_ord_dup_pending",
      method: "AIRTEL_MONEY",
      gateway: "MOCK",
      amountFcfa: 29518,
      transactionReference: "LAM-2026-0704-1",
      payerPhone: "+24107000010",
      status: "PENDING",
      confirmedByUserId: null,
      confirmedAt: null,
      rejectionReason: null,
      createdAt: new Date(),
    });
    const dupRes = await app.inject({
      method: "POST",
      url: "/payments/initiate",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        orderId: "ord_dup_pending",
        method: "airtel",
        msisdn: "+24107000010",
      },
    });
    expect(dupRes.statusCode).toBe(409);
    expect(paymentsRepo.orders.get("ord_dup_pending")?.status).toBe("QUOTE_READY");
  });

  it("rejette POST /payments/webhook si amountFcfa (400) ou gateway (409) ne correspond pas au paiement", async () => {
    const client = await signupAndSetRole({
      name: "Client Webhook Guards",
      email: "client.wh.guards@lambano.ga",
      role: "client",
    });

    seedReadyOrderAndQuote({
      orderId: "ord_wh_amt",
      orderNumber: "LAM-2026-0801",
      userId: client.userId,
      totalFcfa: 25_000,
    });
    paymentsRepo.payments.set("pay_wh_amt", {
      id: "pay_wh_amt",
      orderId: "ord_wh_amt",
      quoteId: "qt_ord_wh_amt",
      method: "AIRTEL_MONEY",
      gateway: "MOCK",
      amountFcfa: 25_000,
      transactionReference: "LAM-2026-0801-WH",
      payerPhone: "+24107000010",
      status: "PENDING",
      confirmedByUserId: null,
      confirmedAt: null,
      rejectionReason: null,
      createdAt: new Date(),
    });
    const amtOrder = paymentsRepo.orders.get("ord_wh_amt");
    if (amtOrder) amtOrder.status = "PAYMENT_VERIFICATION";

    const wrongAmountBody = JSON.stringify({
      eventId: "evt_bad_amt",
      gatewayTransactionId: "mock_tx_bad_amt",
      reference: "LAM-2026-0801-WH",
      status: "succeeded",
      amountFcfa: 100,
    });
    const wrongAmountSig = `sha256=${crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(wrongAmountBody)
      .digest("hex")}`;

    const badAmtRes = await app.inject({
      method: "POST",
      url: "/payments/webhook",
      headers: {
        "content-type": "application/json",
        "x-lambano-signature": wrongAmountSig,
      },
      payload: wrongAmountBody,
    });
    expect(badAmtRes.statusCode).toBe(400);
    expect(paymentsRepo.payments.get("pay_wh_amt")?.status).toBe("PENDING");
    expect(auditWriter.listAll().map((a) => a.action)).toContain("payment.webhook_amount_mismatch");

    seedReadyOrderAndQuote({
      orderId: "ord_wh_gw",
      orderNumber: "LAM-2026-0802",
      userId: client.userId,
      totalFcfa: 25_000,
    });
    paymentsRepo.payments.set("pay_wh_gw", {
      id: "pay_wh_gw",
      orderId: "ord_wh_gw",
      quoteId: "qt_ord_wh_gw",
      method: "AIRTEL_MONEY",
      gateway: "MANUAL",
      amountFcfa: 25_000,
      transactionReference: "LAM-2026-0802-MAN",
      payerPhone: "+24107000010",
      status: "PENDING",
      confirmedByUserId: null,
      confirmedAt: null,
      rejectionReason: null,
      createdAt: new Date(),
    });
    const gwOrder = paymentsRepo.orders.get("ord_wh_gw");
    if (gwOrder) gwOrder.status = "PAYMENT_VERIFICATION";

    const wrongGatewayBody = JSON.stringify({
      eventId: "evt_bad_gw",
      gatewayTransactionId: "mock_tx_bad_gw",
      reference: "LAM-2026-0802-MAN",
      status: "succeeded",
      amountFcfa: 25_000,
    });
    const wrongGatewaySig = `sha256=${crypto
      .createHmac("sha256", WEBHOOK_SECRET)
      .update(wrongGatewayBody)
      .digest("hex")}`;

    const badGwRes = await app.inject({
      method: "POST",
      url: "/payments/webhook",
      headers: {
        "content-type": "application/json",
        "x-lambano-signature": wrongGatewaySig,
      },
      payload: wrongGatewayBody,
    });
    expect(badGwRes.statusCode).toBe(409);
    expect(paymentsRepo.payments.get("pay_wh_gw")?.status).toBe("PENDING");
    expect(auditWriter.listAll().map((a) => a.action)).toContain(
      "payment.webhook_gateway_mismatch",
    );
  });

  it("interdit la réutilisation d'un mediaFileId déjà lié à un paiement rejeté (409)", async () => {
    const client = await signupAndSetRole({
      name: "Client Reuse",
      email: "client.reuse@lambano.ga",
      role: "client",
    });
    const admin = await signupAndSetRole({
      name: "Admin Reuse",
      email: "admin.reuse@lambano.ga",
      role: "admin",
    });

    seedReadyOrderAndQuote({
      orderId: "ord_reuse",
      orderNumber: "LAM-2026-0901",
      userId: client.userId,
    });
    paymentsRepo.seedMediaFile({
      id: "med_reuse",
      ownerUserId: client.userId,
      purpose: "PAYMENT_PROOF",
      orderId: "ord_reuse",
      paymentId: null,
      shipmentId: null,
      r2ObjectKey: "payment-proofs/ord_reuse/med_reuse.webp",
      mimeType: "image/webp",
      sizeBytes: 42_000,
      createdAt: new Date(),
    });

    const firstSubmit = await app.inject({
      method: "POST",
      url: "/orders/ord_reuse/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        method: "airtel",
        transactionReference: "AM-REUSE-001",
        mediaFileId: "med_reuse",
      },
    });
    expect(firstSubmit.statusCode).toBe(201);
    const firstPaymentId = (firstSubmit.json() as { payment: { id: string } }).payment.id;

    const rejectRes = await app.inject({
      method: "POST",
      url: `/admin/payments/${firstPaymentId}/reject`,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${admin.token}`,
      },
      payload: { rejectionReason: "Capture floue." },
    });
    expect(rejectRes.statusCode).toBe(200);

    const reuseRes = await app.inject({
      method: "POST",
      url: "/orders/ord_reuse/payments/manual",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        method: "airtel",
        transactionReference: "AM-REUSE-002",
        mediaFileId: "med_reuse",
      },
    });
    expect(reuseRes.statusCode).toBe(409);
    expect(paymentsRepo.mediaFiles.get("med_reuse")?.paymentId).toBe(firstPaymentId);
  });
});
