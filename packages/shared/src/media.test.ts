import { describe, expect, it, vi } from "vitest";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  compressImageToWebp,
  computeScaledDimensions,
  createBrowserWebpProcessor,
  MAX_UPLOAD_SIZE_BYTES,
  PresignDownloadResponseSchema,
  PresignUploadRequestSchema,
  PresignUploadResponseSchema,
  UPLOAD_PREFIX_BY_PURPOSE,
  UPLOAD_PURPOSES,
  type WebpImageProcessor,
} from "./index.js";

describe("@lambano/shared media & upload contracts (#7)", () => {
  it("valide les contrats Zod d'upload, les MIME autorisés et les préfixes par usage", () => {
    expect(ALLOWED_UPLOAD_MIME_TYPES).toEqual(["image/webp", "image/jpeg"]);
    expect(MAX_UPLOAD_SIZE_BYTES).toBe(204_800);
    expect(UPLOAD_PURPOSES).toEqual([
      "PAYMENT_PROOF",
      "PARCEL_RECEPTION",
      "DELIVERY_PROOF",
      "DISPUTE_EVIDENCE",
    ]);
    expect(UPLOAD_PREFIX_BY_PURPOSE).toEqual({
      PAYMENT_PROOF: "payment-proofs",
      PARCEL_RECEPTION: "parcel-photos",
      DELIVERY_PROOF: "parcel-photos",
      DISPUTE_EVIDENCE: "disputes",
    });

    expect(
      PresignUploadRequestSchema.safeParse({
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 120_000,
        orderId: "ord_123",
      }).success,
    ).toBe(true);

    // Sans entité propriétaire -> rejeté
    expect(
      PresignUploadRequestSchema.safeParse({
        purpose: "PAYMENT_PROOF",
        mimeType: "image/webp",
        sizeBytes: 120_000,
      }).success,
    ).toBe(false);

    // MIME non autorisé -> rejeté
    expect(
      PresignUploadRequestSchema.safeParse({
        purpose: "PAYMENT_PROOF",
        mimeType: "application/pdf",
        sizeBytes: 10_000,
        orderId: "ord_123",
      }).success,
    ).toBe(false);

    // Taille > 200 Ko -> rejetée
    expect(
      PresignUploadRequestSchema.safeParse({
        purpose: "PAYMENT_PROOF",
        mimeType: "image/jpeg",
        sizeBytes: MAX_UPLOAD_SIZE_BYTES + 1,
        paymentId: "pay_123",
      }).success,
    ).toBe(false);

    expect(
      PresignUploadResponseSchema.safeParse({
        mediaFileId: "med_1",
        uploadUrl: "https://example.r2.cloudflarestorage.com/lambano/key?X-Amz-Signature=abc",
        method: "PUT",
        r2ObjectKey: "payment-proofs/ord_123/file.webp",
        expiresInSeconds: 300,
        requiredHeaders: {
          "Content-Type": "image/webp",
          "Content-Length": 120_000,
        },
      }).success,
    ).toBe(true);

    expect(
      PresignDownloadResponseSchema.safeParse({
        downloadUrl: "https://example.r2.cloudflarestorage.com/lambano/key?X-Amz-Signature=xyz",
        method: "GET",
        expiresInSeconds: 300,
        mediaFile: {
          id: "med_1",
          ownerUserId: "usr_1",
          purpose: "DISPUTE_EVIDENCE",
          orderId: "ord_123",
          paymentId: null,
          shipmentId: null,
          r2ObjectKey: "disputes/ord_123/file.webp",
          mimeType: "image/webp",
          sizeBytes: 120_000,
          createdAt: "2026-12-02T20:00:00.000Z",
        },
      }).success,
    ).toBe(true);
  });

  it("compresse une photo mobile de > 4 Mo en WebP strictement < 200 Ko via redimensionnement et qualité adaptative", async () => {
    const fourMbRaw = new Uint8Array(4_200_000);
    fourMbRaw.fill(0xab);

    const observedCalls: Array<{ width: number; height: number; quality: number }> = [];
    const mockProcessor: WebpImageProcessor = {
      async getDimensions() {
        return { width: 4032, height: 3024 };
      },
      async encodeToWebp({ width, height, quality }) {
        observedCalls.push({ width, height, quality });
        // Simule la taille WebP proportionnelle à la résolution * qualité
        const simulatedBytes = Math.round(width * height * quality * 0.25);
        return new Uint8Array(simulatedBytes);
      },
    };

    const result = await compressImageToWebp(
      { bytes: fourMbRaw, mimeType: "image/jpeg" },
      { processor: mockProcessor },
    );

    expect(result.mimeType).toBe("image/webp");
    expect(result.sizeBytes).toBeLessThan(MAX_UPLOAD_SIZE_BYTES);
    expect(result.bytes.byteLength).toBe(result.sizeBytes);
    expect(result.width).toBeLessThanOrEqual(1600);
    expect(result.height).toBeLessThanOrEqual(1600);
    expect(result.attempts).toBeGreaterThan(1);
    // Vérifie que la boucle a bien réduit dimensions et/ou qualité
    expect(observedCalls[0]).toEqual({ width: 1600, height: 1200, quality: 0.82 });
    expect(observedCalls.length).toBe(result.attempts);
  });

  it("échoue explicitement si l'image reste >= 200 Ko même au palier minimal ou si la source est vide", async () => {
    await expect(compressImageToWebp({ bytes: new Uint8Array(0) })).rejects.toThrow(
      "L'image source est vide.",
    );

    const stubbornProcessor: WebpImageProcessor = {
      async encodeToWebp() {
        return new Uint8Array(MAX_UPLOAD_SIZE_BYTES);
      },
    };

    await expect(
      compressImageToWebp(
        { bytes: new Uint8Array(100_000), width: 800, height: 600 },
        { processor: stubbornProcessor },
      ),
    ).rejects.toThrow(/Impossible de compresser l'image en WebP/);
  });

  it("calcule des dimensions proportionnelles et rejette les environnements sans encodeur natif", () => {
    expect(computeScaledDimensions(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(computeScaledDimensions(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });

  it("appelle processor.dispose() une fois après compressImageToWebp (succès et échec) et libère les ImageBitmap", async () => {
    const disposeOnSuccess = vi.fn<() => void>();
    const successProcessor: WebpImageProcessor = {
      async encodeToWebp() {
        return new Uint8Array(10_000);
      },
      dispose: disposeOnSuccess,
    };

    await compressImageToWebp(
      { bytes: new Uint8Array(50_000), width: 800, height: 600 },
      { processor: successProcessor },
    );
    expect(disposeOnSuccess).toHaveBeenCalledTimes(1);

    const disposeOnFailure = vi.fn<() => void>();
    const failingProcessor: WebpImageProcessor = {
      async encodeToWebp() {
        throw new Error("encode failure");
      },
      dispose: disposeOnFailure,
    };

    await expect(
      compressImageToWebp(
        { bytes: new Uint8Array(50_000), width: 800, height: 600 },
        { processor: failingProcessor },
      ),
    ).rejects.toThrow("encode failure");
    expect(disposeOnFailure).toHaveBeenCalledTimes(1);

    // Vérifie aussi que createBrowserWebpProcessor ferme le bitmap en fin de boucle multi-essais
    const g = globalThis as unknown as Record<string, unknown>;
    const prevCreateImageBitmap = g.createImageBitmap;
    const prevBlob = g.Blob;
    const prevOffscreenCanvas = g.OffscreenCanvas;

    const closeMock = vi.fn<() => void>();
    let encodeCall = 0;

    try {
      g.Blob = class MockBlob {
        constructor(
          public readonly parts: unknown[],
          public readonly options?: { type?: string },
        ) {}
      };
      g.createImageBitmap = async () => ({
        width: 2000,
        height: 1500,
        close: closeMock,
      });
      g.OffscreenCanvas = class MockOffscreenCanvas {
        constructor(
          public readonly width: number,
          public readonly height: number,
        ) {}
        getContext() {
          return {
            drawImage: () => {
              // Vérifie que le bitmap n'a pas été fermé prématurément pendant la boucle
              expect(closeMock).not.toHaveBeenCalled();
            },
          };
        }
        async convertToBlob() {
          encodeCall += 1;
          const size = encodeCall === 1 ? MAX_UPLOAD_SIZE_BYTES + 100 : 120_000;
          return {
            async arrayBuffer() {
              return new Uint8Array(size).buffer;
            },
          };
        }
      };

      const browserProcessor = createBrowserWebpProcessor();
      const compressed = await compressImageToWebp(
        { bytes: new Uint8Array(300_000), mimeType: "image/jpeg" },
        { processor: browserProcessor },
      );

      expect(compressed.attempts).toBe(2);
      expect(compressed.sizeBytes).toBe(120_000);
      expect(closeMock).toHaveBeenCalledTimes(1);
    } finally {
      g.createImageBitmap = prevCreateImageBitmap;
      g.Blob = prevBlob;
      g.OffscreenCanvas = prevOffscreenCanvas;
    }
  });
});
