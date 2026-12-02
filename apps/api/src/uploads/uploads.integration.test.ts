import "reflect-metadata";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { MAX_UPLOAD_SIZE_BYTES } from "@lambano/shared";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { AUDIT_LOG_WRITER_TOKEN, InMemoryAuditLogWriter } from "../auth/audit-log.service.js";
import type { CreateAuthDependencies } from "../auth/auth.config.js";
import { AUTH_OPTIONS_TOKEN } from "../auth/auth.service.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "../auth/rate-limiter.service.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import {
  R2_PRESIGN_FN_TOKEN,
  R2_STORAGE_CONFIG_TOKEN,
  type R2PresignFn,
  R2StorageService,
  resolveR2StorageConfig,
} from "./r2-storage.service.js";
import { InMemoryUploadsRepository, UPLOADS_REPOSITORY_TOKEN } from "./uploads.repository.js";

describe("UploadsModule & R2 Presigned URLs (#7)", () => {
  let app: NestNodeApplication;
  let memoryDb: MemoryDB;
  let uploadsRepo: InMemoryUploadsRepository;
  let signedCommands: Array<{
    kind: "PUT" | "GET";
    bucket: string | undefined;
    key: string | undefined;
    contentType?: string;
    contentLength?: number;
    expiresIn: number;
  }> = [];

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
      if (target) {
        target.role = params.role;
      }
    }

    return { userId: body.user.id, token };
  }

  beforeAll(async () => {
    memoryDb = {
      user: [],
      session: [],
      account: [],
      verification: [],
    };
    uploadsRepo = new InMemoryUploadsRepository();

    const authOverrides: Partial<CreateAuthDependencies> = {
      databaseAdapter: memoryAdapter(memoryDb),
      secret: "test-secret-lambano-connect-32-chars-minimum",
      baseURL: "http://localhost:4000",
      trustedOrigins: ["http://localhost:3000"],
    };

    const presignSpy: R2PresignFn = async (_client, command, options) => {
      if (command instanceof PutObjectCommand) {
        signedCommands.push({
          kind: "PUT",
          bucket: command.input.Bucket,
          key: command.input.Key,
          contentType: command.input.ContentType,
          contentLength: command.input.ContentLength,
          expiresIn: options.expiresIn,
        });
        return `https://minio.local/lambano-private/${command.input.Key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=${options.expiresIn}&op=put`;
      }
      if (command instanceof GetObjectCommand) {
        signedCommands.push({
          kind: "GET",
          bucket: command.input.Bucket,
          key: command.input.Key,
          expiresIn: options.expiresIn,
        });
        return `https://minio.local/lambano-private/${command.input.Key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=${options.expiresIn}&op=get`;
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
      .useValue(new InMemoryAuditLogWriter())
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
      .compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  beforeEach(() => {
    if (memoryDb.user) memoryDb.user.length = 0;
    if (memoryDb.session) memoryDb.session.length = 0;
    if (memoryDb.account) memoryDb.account.length = 0;
    if (memoryDb.verification) memoryDb.verification.length = 0;
    uploadsRepo.clear();
    signedCommands = [];
  });

  afterAll(async () => {
    await app.close();
  });

  it("génère de véritables URLs présignées S3/R2 et MinIO (forcePathStyle) hors-ligne via @aws-sdk/s3-request-presigner", async () => {
    const r2Config = resolveR2StorageConfig({
      R2_ACCOUNT_ID: "cf-acct-123",
      R2_ACCESS_KEY_ID: "r2-key",
      R2_SECRET_ACCESS_KEY: "r2-secret",
      R2_BUCKET_NAME: "lambano-prod",
    });
    expect(r2Config).toEqual({
      endpoint: "https://cf-acct-123.r2.cloudflarestorage.com",
      bucketName: "lambano-prod",
      accessKeyId: "r2-key",
      secretAccessKey: "r2-secret",
      region: "auto",
      forcePathStyle: false,
      presignExpiresSeconds: 300,
    });

    const minioConfig = resolveR2StorageConfig({
      R2_ENDPOINT: "http://127.0.0.1:9000",
      R2_ACCESS_KEY_ID: "minio-key",
      R2_SECRET_ACCESS_KEY: "minio-secret",
      R2_BUCKET_NAME: "lambano-local",
      R2_PRESIGN_EXPIRES_SECONDS: "180",
    });
    expect(minioConfig?.forcePathStyle).toBe(true);
    expect(minioConfig?.presignExpiresSeconds).toBe(180);

    const storage = new R2StorageService(minioConfig);
    expect(storage.isForcePathStyle()).toBe(true);

    const put = await storage.createPresignedPutUrl({
      key: "payment-proofs/ord_1/proof.webp",
      contentType: "image/webp",
      contentLength: 102400,
    });
    expect(put.expiresInSeconds).toBe(180);
    expect(put.uploadUrl).toContain(
      "http://127.0.0.1:9000/lambano-local/payment-proofs/ord_1/proof.webp",
    );
    expect(put.uploadUrl).toContain("X-Amz-Algorithm=AWS4-HMAC-SHA256");
    expect(put.uploadUrl).toContain("X-Amz-Expires=180");

    const get = await storage.createPresignedGetUrl({
      key: "payment-proofs/ord_1/proof.webp",
    });
    expect(get.downloadUrl).toContain(
      "http://127.0.0.1:9000/lambano-local/payment-proofs/ord_1/proof.webp",
    );
    expect(get.downloadUrl).toContain("X-Amz-Signature=");
  });

  it("rejette les requêtes non authentifiées (401), les MIME interdits et les fichiers > 200 Ko ou sans entité (400)", async () => {
    const unauthPut = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: { "content-type": "application/json" },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 1024,
        orderId: "ord_1",
      },
    });
    expect(unauthPut.statusCode).toBe(401);

    const unauthGet = await app.inject({
      method: "GET",
      url: "/uploads/med_1/presign",
    });
    expect(unauthGet.statusCode).toBe(401);

    const client = await signupAndSetRole({
      name: "Client Test",
      email: "client.validation@lambano.ga",
      role: "client",
    });
    uploadsRepo.orders.set("ord_1", { id: "ord_1", userId: client.userId });

    // MIME non autorisé (PDF / PNG / SVG) -> 400
    for (const mimeType of ["application/pdf", "image/png", "image/svg+xml"]) {
      const badMime = await app.inject({
        method: "POST",
        url: "/uploads/presign",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${client.token}`,
        },
        payload: {
          purpose: "PAYMENT_PROOF",
          mimeType,
          sizeBytes: 50_000,
          orderId: "ord_1",
        },
      });
      expect(badMime.statusCode).toBe(400);
    }

    // Taille > 200 Ko -> 400
    const oversize = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: MAX_UPLOAD_SIZE_BYTES + 1,
        orderId: "ord_1",
      },
    });
    expect(oversize.statusCode).toBe(400);

    // Taille <= 0 -> 400
    const zeroSize = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 0,
        orderId: "ord_1",
      },
    });
    expect(zeroSize.statusCode).toBe(400);

    // Aucune entité propriétaire -> 400
    const missingEntity = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 50_000,
      },
    });
    expect(missingEntity.statusCode).toBe(400);
  });

  it("génère des URLs PUT/GET par préfixe (payment-proofs/, disputes/), résout disputeId -> orderId et isole les clients (403)", async () => {
    const clientA = await signupAndSetRole({
      name: "Client A",
      email: "client.a@lambano.ga",
      role: "client",
    });
    const clientB = await signupAndSetRole({
      name: "Client B",
      email: "client.b@lambano.ga",
      role: "client",
    });
    const admin = await signupAndSetRole({
      name: "Admin",
      email: "admin.uploads@lambano.ga",
      role: "admin",
    });

    uploadsRepo.orders.set("ord_a", { id: "ord_a", userId: clientA.userId });
    uploadsRepo.payments.set("pay_a", { id: "pay_a", orderId: "ord_a" });
    uploadsRepo.disputes.set("dsp_a", {
      id: "dsp_a",
      orderId: "ord_a",
      openedByUserId: clientA.userId,
    });

    // 1. Client A upload PAYMENT_PROOF lié à pay_a
    const putPaymentRes = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${clientA.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 145_000,
        paymentId: "pay_a",
      },
    });
    expect(putPaymentRes.statusCode).toBe(201);
    const putPaymentBody = putPaymentRes.json() as {
      mediaFileId: string;
      uploadUrl: string;
      method: string;
      r2ObjectKey: string;
      expiresInSeconds: number;
      requiredHeaders: Record<string, unknown>;
    };
    expect(putPaymentBody.method).toBe("PUT");
    expect(putPaymentBody.r2ObjectKey).toMatch(/^payment-proofs\/ord_a\/[0-9a-f-]+\.webp$/);
    expect(putPaymentBody.expiresInSeconds).toBe(300);
    expect(putPaymentBody.requiredHeaders).toEqual({
      "Content-Type": "image/webp",
      "Content-Length": 145_000,
    });
    expect(signedCommands[0]).toMatchObject({
      kind: "PUT",
      bucket: "lambano-private",
      contentType: "image/webp",
      contentLength: 145_000,
    });

    const persistedPayment = uploadsRepo.mediaFiles.get(putPaymentBody.mediaFileId);
    expect(persistedPayment?.orderId).toBe("ord_a");
    expect(persistedPayment?.paymentId).toBe("pay_a");
    expect(persistedPayment?.ownerUserId).toBe(clientA.userId);

    // 2. Client A upload DISPUTE_EVIDENCE via disputeId (résolu vers disputes.orderId = ord_a)
    const putDisputeRes = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${clientA.token}`,
      },
      payload: {
        purpose: "DISPUTE_EVIDENCE",
        mimeType: "image/jpeg",
        sizeBytes: 190_000,
        disputeId: "dsp_a",
      },
    });
    expect(putDisputeRes.statusCode).toBe(201);
    const putDisputeBody = putDisputeRes.json() as {
      mediaFileId: string;
      r2ObjectKey: string;
    };
    expect(putDisputeBody.r2ObjectKey).toMatch(/^disputes\/ord_a\/[0-9a-f-]+\.jpg$/);
    expect(uploadsRepo.mediaFiles.get(putDisputeBody.mediaFileId)?.orderId).toBe("ord_a");

    // 3. Client A peut obtenir une URL GET pour son fichier
    const clientAGet = await app.inject({
      method: "GET",
      url: `/uploads/${putPaymentBody.mediaFileId}/presign`,
      headers: { authorization: `Bearer ${clientA.token}` },
    });
    expect(clientAGet.statusCode).toBe(200);
    expect((clientAGet.json() as { method: string }).method).toBe("GET");

    // 4. Client B NE PEUT PAS obtenir une URL GET pour le fichier de Client A -> 403
    const clientBGet = await app.inject({
      method: "GET",
      url: `/uploads/${putPaymentBody.mediaFileId}/presign`,
      headers: { authorization: `Bearer ${clientB.token}` },
    });
    expect(clientBGet.statusCode).toBe(403);

    // 5. Client B NE PEUT PAS non plus attacher un upload à la commande de Client A -> 403
    const clientBPutForeign = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${clientB.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 50_000,
        orderId: "ord_a",
      },
    });
    expect(clientBPutForeign.statusCode).toBe(403);

    // 6. Admin peut obtenir l'URL GET -> 200
    const adminGet = await app.inject({
      method: "GET",
      url: `/uploads/${putPaymentBody.mediaFileId}/presign`,
      headers: { authorization: `Bearer ${admin.token}` },
    });
    expect(adminGet.statusCode).toBe(200);
  });

  it("applique les droits par rôle pour les photos de colis (parcel-photos/) et renvoie 404 si absent", async () => {
    const client = await signupAndSetRole({
      name: "Client Parcel",
      email: "client.parcel@lambano.ga",
      role: "client",
    });
    const operatorFr = await signupAndSetRole({
      name: "Opérateur FR",
      email: "op.fr.uploads@lambano.ga",
      role: "operator_fr",
    });

    uploadsRepo.orders.set("ord_p", { id: "ord_p", userId: client.userId });
    uploadsRepo.shipments.set("shp_p", { id: "shp_p", orderId: "ord_p" });
    uploadsRepo.payments.set("pay_p", { id: "pay_p", orderId: "ord_p" });

    // Un client ne peut pas créer PARCEL_RECEPTION -> 403
    const clientParcelAttempt = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PARCEL_RECEPTION",
        mimeType: "image/webp",
        sizeBytes: 90_000,
        shipmentId: "shp_p",
      },
    });
    expect(clientParcelAttempt.statusCode).toBe(403);

    // L'opérateur FR peut créer PARCEL_RECEPTION -> 201 (préfixe parcel-photos/)
    const opUpload = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${operatorFr.token}`,
      },
      payload: {
        purpose: "PARCEL_RECEPTION",
        mimeType: "image/webp",
        sizeBytes: 90_000,
        shipmentId: "shp_p",
      },
    });
    expect(opUpload.statusCode).toBe(201);
    const opBody = opUpload.json() as { mediaFileId: string; r2ObjectKey: string };
    expect(opBody.r2ObjectKey).toMatch(/^parcel-photos\/ord_p\/[0-9a-f-]+\.webp$/);

    // Le client propriétaire de la commande peut voir la photo de son colis (C9) -> 200
    const clientReadParcel = await app.inject({
      method: "GET",
      url: `/uploads/${opBody.mediaFileId}/presign`,
      headers: { authorization: `Bearer ${client.token}` },
    });
    expect(clientReadParcel.statusCode).toBe(200);

    // L'opérateur FR ne peut pas consulter une preuve de paiement (PAYMENT_PROOF) -> 403
    const clientPaymentUpload = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 40_000,
        paymentId: "pay_p",
      },
    });
    expect(clientPaymentUpload.statusCode).toBe(201);
    const paymentMediaId = (clientPaymentUpload.json() as { mediaFileId: string }).mediaFileId;

    const opReadPayment = await app.inject({
      method: "GET",
      url: `/uploads/${paymentMediaId}/presign`,
      headers: { authorization: `Bearer ${operatorFr.token}` },
    });
    expect(opReadPayment.statusCode).toBe(403);

    // 404 sur fichier ou entité inexistante
    const notFoundGet = await app.inject({
      method: "GET",
      url: "/uploads/missing-id/presign",
      headers: { authorization: `Bearer ${client.token}` },
    });
    expect(notFoundGet.statusCode).toBe(404);

    const notFoundOrder = await app.inject({
      method: "POST",
      url: "/uploads/presign",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${client.token}`,
      },
      payload: {
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 40_000,
        orderId: "ord_missing",
      },
    });
    expect(notFoundOrder.statusCode).toBe(404);
  });
});
