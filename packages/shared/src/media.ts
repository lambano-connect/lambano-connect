import { z } from "zod";
import { LAYOUT } from "./tokens.js";

export const ALLOWED_UPLOAD_MIME_TYPES = ["image/webp", "image/jpeg"] as const;
export const AllowedUploadMimeTypeSchema = z.enum(ALLOWED_UPLOAD_MIME_TYPES);
export type AllowedUploadMimeType = z.infer<typeof AllowedUploadMimeTypeSchema>;

export const UPLOAD_PURPOSES = [
  "PAYMENT_PROOF",
  "PARCEL_RECEPTION",
  "DELIVERY_PROOF",
  "DISPUTE_EVIDENCE",
] as const;
export const UploadPurposeSchema = z.enum(UPLOAD_PURPOSES);
export type UploadPurpose = z.infer<typeof UploadPurposeSchema>;

export const UPLOAD_PREFIX_BY_PURPOSE: Record<
  UploadPurpose,
  "payment-proofs" | "parcel-photos" | "disputes"
> = {
  PAYMENT_PROOF: "payment-proofs",
  PARCEL_RECEPTION: "parcel-photos",
  DELIVERY_PROOF: "parcel-photos",
  DISPUTE_EVIDENCE: "disputes",
};

export const UPLOAD_EXTENSION_BY_MIME: Record<AllowedUploadMimeType, "webp" | "jpg"> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
};

/** 200 Ko = 204 800 octets */
export const MAX_UPLOAD_SIZE_BYTES = LAYOUT.maxUploadWebpBytes;
export const DEFAULT_PRESIGN_EXPIRES_SECONDS = 300;

export const PresignUploadRequestSchema = z
  .object({
    purpose: UploadPurposeSchema,
    mimeType: AllowedUploadMimeTypeSchema,
    sizeBytes: z
      .number()
      .int("La taille du fichier doit être un entier en octets.")
      .min(1, "Le fichier ne peut pas être vide.")
      .max(
        MAX_UPLOAD_SIZE_BYTES,
        `La taille maximale autorisée est de ${MAX_UPLOAD_SIZE_BYTES} octets (200 Ko).`,
      ),
    orderId: z.string().min(1).optional(),
    paymentId: z.string().min(1).optional(),
    shipmentId: z.string().min(1).optional(),
    disputeId: z.string().min(1).optional(),
  })
  .refine((data) => Boolean(data.orderId || data.paymentId || data.shipmentId || data.disputeId), {
    message:
      "Chaque fichier doit être rattaché à une commande, un paiement, une expédition ou un litige.",
  });
export type PresignUploadRequest = z.infer<typeof PresignUploadRequestSchema>;

export const PresignUploadResponseSchema = z.object({
  mediaFileId: z.string().min(1),
  uploadUrl: z.string().url(),
  method: z.literal("PUT"),
  r2ObjectKey: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
  requiredHeaders: z.object({
    "Content-Type": AllowedUploadMimeTypeSchema,
    "Content-Length": z.number().int().positive(),
  }),
});
export type PresignUploadResponse = z.infer<typeof PresignUploadResponseSchema>;

export const MediaFileMetadataSchema = z.object({
  id: z.string().min(1),
  ownerUserId: z.string().min(1),
  purpose: UploadPurposeSchema,
  orderId: z.string().min(1).nullable(),
  paymentId: z.string().min(1).nullable(),
  shipmentId: z.string().min(1).nullable(),
  r2ObjectKey: z.string().min(1),
  mimeType: AllowedUploadMimeTypeSchema,
  sizeBytes: z.number().int().positive(),
  createdAt: z.string(),
});
export type MediaFileMetadata = z.infer<typeof MediaFileMetadataSchema>;

export const PresignDownloadResponseSchema = z.object({
  downloadUrl: z.string().url(),
  method: z.literal("GET"),
  expiresInSeconds: z.number().int().positive(),
  mediaFile: MediaFileMetadataSchema,
});
export type PresignDownloadResponse = z.infer<typeof PresignDownloadResponseSchema>;

export interface WebpImageSource {
  bytes?: Uint8Array;
  uri?: string;
  width?: number;
  height?: number;
  mimeType?: string;
}

export interface WebpEncodeRequest {
  source: WebpImageSource;
  width: number;
  height: number;
  quality: number;
}

export interface WebpImageProcessor {
  getDimensions?(source: WebpImageSource): Promise<{ width: number; height: number }>;
  encodeToWebp(request: WebpEncodeRequest): Promise<Uint8Array>;
  dispose?(): Promise<void> | void;
}

export interface CompressImageToWebpOptions {
  /** Plafond strict : la taille finale doit être < maxBytes (défaut : 204 800 octets = 200 Ko) */
  maxBytes?: number;
  maxDimensionPx?: number;
  minDimensionPx?: number;
  qualities?: readonly number[];
  downscaleFactor?: number;
  processor?: WebpImageProcessor;
}

export interface CompressedWebpResult {
  bytes: Uint8Array;
  mimeType: "image/webp";
  sizeBytes: number;
  width: number;
  height: number;
  quality: number;
  attempts: number;
}

const DEFAULT_WEBP_QUALITIES = [0.82, 0.72, 0.62, 0.5, 0.4, 0.3] as const;

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimensionPx: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0 || maxDimensionPx <= 0) {
    throw new Error("Les dimensions de l'image doivent être strictement positives.");
  }
  const longestSide = Math.max(width, height);
  if (longestSide <= maxDimensionPx) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxDimensionPx / longestSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

interface RuntimeBitmap {
  width: number;
  height: number;
  close?: () => void;
}

interface RuntimeBlob {
  arrayBuffer(): Promise<ArrayBuffer>;
}

interface RuntimeCanvasContext2D {
  drawImage(image: RuntimeBitmap, dx: number, dy: number, dw: number, dh: number): void;
}

interface RuntimeOffscreenCanvas {
  width: number;
  height: number;
  getContext(contextId: "2d"): RuntimeCanvasContext2D | null;
  convertToBlob(options: { type: string; quality: number }): Promise<RuntimeBlob>;
}

interface RuntimeHtmlCanvas {
  width: number;
  height: number;
  getContext(contextId: "2d"): RuntimeCanvasContext2D | null;
  toBlob(callback: (blob: RuntimeBlob | null) => void, type?: string, quality?: number): void;
}

/**
 * Fabrique un encodeur WebP basé sur les API navigateur (`OffscreenCanvas` ou `<canvas>`)
 * sans aucune dépendance TypeScript au lib DOM (compatible `NodeNext` ES2023 + Metro).
 */
export function createBrowserWebpProcessor(): WebpImageProcessor {
  const g = globalThis as unknown as Record<string, unknown>;
  const createImageBitmapFn = g.createImageBitmap as
    | ((source: unknown) => Promise<RuntimeBitmap>)
    | undefined;
  const BlobCtor = g.Blob as
    | (new (
        parts: unknown[],
        options?: { type?: string },
      ) => unknown)
    | undefined;
  const OffscreenCanvasCtor = g.OffscreenCanvas as
    | (new (
        width: number,
        height: number,
      ) => RuntimeOffscreenCanvas)
    | undefined;
  const documentObj = g.document as
    | { createElement?: (tagName: string) => RuntimeHtmlCanvas }
    | undefined;

  if (!createImageBitmapFn || (!OffscreenCanvasCtor && !documentObj?.createElement)) {
    throw new Error(
      "Aucun encodeur WebP natif détecté dans cet environnement. Fournissez options.processor (ex. adaptateur expo-image-manipulator).",
    );
  }

  const bitmapCache = new WeakMap<WebpImageSource, Promise<RuntimeBitmap>>();
  const cachedSources = new Set<WebpImageSource>();
  const resolvedBitmaps = new Set<RuntimeBitmap>();
  const pendingBitmapPromises = new Set<Promise<RuntimeBitmap>>();

  const loadBitmap = async (source: WebpImageSource): Promise<RuntimeBitmap> => {
    const cached = bitmapCache.get(source);
    if (cached) return cached;

    const promise = (async () => {
      let bitmap: RuntimeBitmap;
      if (source.bytes) {
        if (!BlobCtor) {
          throw new Error("Blob est indisponible dans cet environnement.");
        }
        const copy = new Uint8Array(source.bytes.byteLength);
        copy.set(source.bytes);
        const blob = new BlobCtor([copy.buffer], {
          type: source.mimeType ?? "image/jpeg",
        });
        bitmap = await createImageBitmapFn(blob);
      } else if (source.uri) {
        const response = await fetch(source.uri);
        if (!response.ok) {
          throw new Error(`Impossible de charger l'image source (HTTP ${response.status}).`);
        }
        const buffer = await response.arrayBuffer();
        if (!BlobCtor) {
          throw new Error("Blob est indisponible dans cet environnement.");
        }
        const blob = new BlobCtor([buffer], {
          type: source.mimeType ?? "image/jpeg",
        });
        bitmap = await createImageBitmapFn(blob);
      } else {
        throw new Error("L'image source doit contenir bytes ou uri.");
      }
      resolvedBitmaps.add(bitmap);
      return bitmap;
    })();

    bitmapCache.set(source, promise);
    cachedSources.add(source);
    pendingBitmapPromises.add(promise);
    promise.then(
      () => {
        pendingBitmapPromises.delete(promise);
      },
      () => {
        pendingBitmapPromises.delete(promise);
      },
    );
    return promise;
  };

  return {
    async getDimensions(source) {
      if (source.width && source.height) {
        return { width: source.width, height: source.height };
      }
      const bitmap = await loadBitmap(source);
      return { width: bitmap.width, height: bitmap.height };
    },
    async encodeToWebp({ source, width, height, quality }) {
      const bitmap = await loadBitmap(source);
      if (OffscreenCanvasCtor) {
        const canvas = new OffscreenCanvasCtor(width, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          throw new Error("Contexte 2D OffscreenCanvas indisponible.");
        }
        ctx.drawImage(bitmap, 0, 0, width, height);
        const blob = await canvas.convertToBlob({ type: "image/webp", quality });
        return new Uint8Array(await blob.arrayBuffer());
      }

      const canvas = documentObj?.createElement?.("canvas");
      if (!canvas) {
        throw new Error("Canvas HTML indisponible.");
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Contexte 2D Canvas indisponible.");
      }
      ctx.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<RuntimeBlob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (!result) {
              reject(new Error("L'encodage WebP via canvas.toBlob a échoué."));
              return;
            }
            resolve(result);
          },
          "image/webp",
          quality,
        );
      });
      return new Uint8Array(await blob.arrayBuffer());
    },
    dispose() {
      for (const source of cachedSources) {
        bitmapCache.delete(source);
      }
      cachedSources.clear();

      for (const bitmap of resolvedBitmaps) {
        bitmap.close?.();
      }
      resolvedBitmaps.clear();

      for (const pending of pendingBitmapPromises) {
        pending.then(
          (bitmap) => {
            resolvedBitmaps.delete(bitmap);
            bitmap.close?.();
          },
          () => undefined,
        );
      }
      pendingBitmapPromises.clear();
    },
  };
}

/**
 * Redimensionne et compresse une image en WebP strictement sous `maxBytes` (200 Ko par défaut).
 * Compatible Web (Canvas/OffscreenCanvas) et Expo (adaptateur `expo-image-manipulator` injecté).
 */
export async function compressImageToWebp(
  source: WebpImageSource,
  options: CompressImageToWebpOptions = {},
): Promise<CompressedWebpResult> {
  if (source.bytes && source.bytes.byteLength === 0) {
    throw new Error("L'image source est vide.");
  }
  if (!source.bytes && !source.uri) {
    throw new Error("L'image source doit fournir bytes ou uri.");
  }

  const maxBytes = options.maxBytes ?? MAX_UPLOAD_SIZE_BYTES;
  const maxDimensionPx = options.maxDimensionPx ?? 1600;
  const minDimensionPx = options.minDimensionPx ?? 320;
  const qualities = options.qualities ?? DEFAULT_WEBP_QUALITIES;
  const downscaleFactor = options.downscaleFactor ?? 0.75;

  if (maxBytes <= 0 || qualities.length === 0) {
    throw new Error("Paramètres de compression WebP invalides.");
  }
  if (downscaleFactor <= 0 || downscaleFactor >= 1) {
    throw new Error("downscaleFactor doit être compris entre 0 et 1.");
  }

  const processor = options.processor ?? createBrowserWebpProcessor();
  try {
    const initialDimensions =
      source.width && source.height
        ? { width: source.width, height: source.height }
        : processor.getDimensions
          ? await processor.getDimensions(source)
          : { width: maxDimensionPx, height: maxDimensionPx };

    let current = computeScaledDimensions(
      initialDimensions.width,
      initialDimensions.height,
      maxDimensionPx,
    );
    let attempts = 0;
    let lastSize = 0;

    while (true) {
      for (const quality of qualities) {
        attempts += 1;
        const encoded = await processor.encodeToWebp({
          source,
          width: current.width,
          height: current.height,
          quality,
        });
        lastSize = encoded.byteLength;
        if (encoded.byteLength > 0 && encoded.byteLength < maxBytes) {
          return {
            bytes: encoded,
            mimeType: "image/webp",
            sizeBytes: encoded.byteLength,
            width: current.width,
            height: current.height,
            quality,
            attempts,
          };
        }
      }

      const longestSide = Math.max(current.width, current.height);
      if (longestSide <= minDimensionPx) {
        break;
      }

      const nextLongest = Math.max(minDimensionPx, Math.floor(longestSide * downscaleFactor));
      const next = computeScaledDimensions(current.width, current.height, nextLongest);
      if (next.width === current.width && next.height === current.height) {
        break;
      }
      current = next;
    }

    throw new Error(
      `Impossible de compresser l'image en WebP sous ${maxBytes} octets (taille minimale obtenue : ${lastSize} octets).`,
    );
  } finally {
    await processor.dispose?.();
  }
}
