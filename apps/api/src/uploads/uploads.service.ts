import crypto from "node:crypto";
import {
  type PresignDownloadResponse,
  PresignUploadRequestSchema,
  type PresignUploadResponse,
  UPLOAD_EXTENSION_BY_MIME,
  UPLOAD_PREFIX_BY_PURPOSE,
  type UploadPurpose,
  type UserRole,
} from "@lambano/shared";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../auth/decorators.js";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import { R2StorageService } from "./r2-storage.service.js";
import {
  DrizzleUploadsRepository,
  UPLOADS_REPOSITORY_TOKEN,
  type UploadsRepository,
} from "./uploads.repository.js";

const ALLOWED_UPLOAD_PURPOSES_BY_ROLE: Record<UserRole, readonly UploadPurpose[]> = {
  client: ["PAYMENT_PROOF", "DISPUTE_EVIDENCE"],
  operator_fr: ["PARCEL_RECEPTION", "DISPUTE_EVIDENCE"],
  operator_ga: ["PARCEL_RECEPTION", "DELIVERY_PROOF", "DISPUTE_EVIDENCE"],
  admin: ["PAYMENT_PROOF", "PARCEL_RECEPTION", "DELIVERY_PROOF", "DISPUTE_EVIDENCE"],
};

const ALLOWED_READ_PURPOSES_BY_ROLE: Record<
  Exclude<UserRole, "client">,
  readonly UploadPurpose[]
> = {
  operator_fr: ["PARCEL_RECEPTION", "DELIVERY_PROOF", "DISPUTE_EVIDENCE"],
  operator_ga: ["PARCEL_RECEPTION", "DELIVERY_PROOF", "DISPUTE_EVIDENCE"],
  admin: ["PAYMENT_PROOF", "PARCEL_RECEPTION", "DELIVERY_PROOF", "DISPUTE_EVIDENCE"],
};

@Injectable()
export class UploadsService {
  private readonly repository: UploadsRepository | null;

  constructor(
    @Inject(R2StorageService)
    private readonly r2Storage: R2StorageService,
    @Optional()
    @Inject(DB_TOKEN)
    db: Database | null,
    @Optional()
    @Inject(UPLOADS_REPOSITORY_TOKEN)
    injectedRepository?: UploadsRepository,
  ) {
    if (injectedRepository) {
      this.repository = injectedRepository;
    } else if (db) {
      this.repository = new DrizzleUploadsRepository(db);
    } else {
      this.repository = null;
    }
  }

  private requireRepository(): UploadsRepository {
    if (!this.repository) {
      throw new ServiceUnavailableException(
        "Base de données indisponible pour la gestion des fichiers.",
      );
    }
    return this.repository;
  }

  async createPresignedUpload(
    user: AuthenticatedUser,
    rawBody: unknown,
  ): Promise<PresignUploadResponse> {
    const parsed = PresignUploadRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message ?? "Paramètres d'upload invalides.";
      throw new BadRequestException(issue);
    }

    const input = parsed.data;
    const allowedPurposes = ALLOWED_UPLOAD_PURPOSES_BY_ROLE[user.role];
    if (!allowedPurposes.includes(input.purpose)) {
      throw new ForbiddenException(
        `Le rôle ${user.role} n'est pas autorisé à téléverser un fichier de type ${input.purpose}.`,
      );
    }

    const repo = this.requireRepository();
    let effectiveOrderId: string | null = null;

    if (input.orderId) {
      const order = await repo.findOrderOwnership(input.orderId);
      if (!order) {
        throw new NotFoundException("Commande introuvable.");
      }
      if (user.role === "client" && order.userId !== user.id) {
        throw new ForbiddenException("Vous ne pouvez pas rattacher un fichier à cette commande.");
      }
      effectiveOrderId = order.id;
    }

    if (input.paymentId) {
      const payment = await repo.findPaymentOwnership(input.paymentId);
      if (!payment) {
        throw new NotFoundException("Paiement introuvable.");
      }
      if (effectiveOrderId && payment.orderId !== effectiveOrderId) {
        throw new BadRequestException("Le paiement ne correspond pas à la commande spécifiée.");
      }
      if (user.role === "client" && payment.orderUserId !== user.id) {
        throw new ForbiddenException("Vous ne pouvez pas rattacher un fichier à ce paiement.");
      }
      effectiveOrderId = payment.orderId;
    }

    if (input.shipmentId) {
      const shipment = await repo.findShipmentOwnership(input.shipmentId);
      if (!shipment) {
        throw new NotFoundException("Expédition introuvable.");
      }
      if (effectiveOrderId && shipment.orderId !== effectiveOrderId) {
        throw new BadRequestException("L'expédition ne correspond pas à la commande spécifiée.");
      }
      if (user.role === "client" && shipment.orderUserId !== user.id) {
        throw new ForbiddenException("Vous ne pouvez pas rattacher un fichier à cette expédition.");
      }
      effectiveOrderId = shipment.orderId;
    }

    if (input.disputeId) {
      const dispute = await repo.findDisputeOwnership(input.disputeId);
      if (!dispute) {
        throw new NotFoundException("Litige introuvable.");
      }
      if (effectiveOrderId && dispute.orderId !== effectiveOrderId) {
        throw new BadRequestException("Le litige ne correspond pas à la commande spécifiée.");
      }
      if (
        user.role === "client" &&
        dispute.openedByUserId !== user.id &&
        dispute.orderUserId !== user.id
      ) {
        throw new ForbiddenException("Vous ne pouvez pas rattacher un fichier à ce litige.");
      }
      effectiveOrderId = dispute.orderId;
    }

    if (!effectiveOrderId) {
      throw new BadRequestException("Impossible de résoudre la commande propriétaire du fichier.");
    }

    const mediaFileId = crypto.randomUUID();
    const prefix = UPLOAD_PREFIX_BY_PURPOSE[input.purpose];
    const extension = UPLOAD_EXTENSION_BY_MIME[input.mimeType];
    const r2ObjectKey = `${prefix}/${effectiveOrderId}/${mediaFileId}.${extension}`;

    const { uploadUrl, expiresInSeconds } = await this.r2Storage.createPresignedPutUrl({
      key: r2ObjectKey,
      contentType: input.mimeType,
      contentLength: input.sizeBytes,
    });

    await repo.createMediaFile({
      id: mediaFileId,
      ownerUserId: user.id,
      purpose: input.purpose,
      orderId: effectiveOrderId,
      paymentId: input.paymentId ?? null,
      shipmentId: input.shipmentId ?? null,
      r2ObjectKey,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });

    return {
      mediaFileId,
      uploadUrl,
      method: "PUT",
      r2ObjectKey,
      expiresInSeconds,
      requiredHeaders: {
        "Content-Type": input.mimeType,
        "Content-Length": input.sizeBytes,
      },
    };
  }

  async createPresignedDownload(
    user: AuthenticatedUser,
    mediaFileId: string,
  ): Promise<PresignDownloadResponse> {
    if (!mediaFileId.trim()) {
      throw new BadRequestException("Identifiant de fichier manquant.");
    }

    const repo = this.requireRepository();
    const found = await repo.findMediaFileWithOrderOwner(mediaFileId);
    if (!found) {
      throw new NotFoundException("Fichier média introuvable.");
    }

    const { mediaFile, orderUserId } = found;
    if (user.role === "client") {
      const ownsMedia = mediaFile.ownerUserId === user.id;
      const ownsOrder = orderUserId !== null && orderUserId === user.id;
      if (!ownsMedia && !ownsOrder) {
        throw new ForbiddenException("Accès refusé à ce fichier média.");
      }
    } else {
      const allowedReadPurposes = ALLOWED_READ_PURPOSES_BY_ROLE[user.role];
      if (!allowedReadPurposes.includes(mediaFile.purpose)) {
        throw new ForbiddenException(
          `Le rôle ${user.role} n'est pas autorisé à consulter un fichier de type ${mediaFile.purpose}.`,
        );
      }
    }

    const { downloadUrl, expiresInSeconds } = await this.r2Storage.createPresignedGetUrl({
      key: mediaFile.r2ObjectKey,
    });

    return {
      downloadUrl,
      method: "GET",
      expiresInSeconds,
      mediaFile: {
        id: mediaFile.id,
        ownerUserId: mediaFile.ownerUserId,
        purpose: mediaFile.purpose,
        orderId: mediaFile.orderId,
        paymentId: mediaFile.paymentId,
        shipmentId: mediaFile.shipmentId,
        r2ObjectKey: mediaFile.r2ObjectKey,
        mimeType: mediaFile.mimeType,
        sizeBytes: mediaFile.sizeBytes,
        createdAt: mediaFile.createdAt.toISOString(),
      },
    };
  }
}
