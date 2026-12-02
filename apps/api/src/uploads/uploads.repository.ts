import type { AllowedUploadMimeType, UploadPurpose } from "@lambano/shared";
import { eq } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { disputes, mediaFiles, orders, payments, shipments } from "../db/schema.js";

export const UPLOADS_REPOSITORY_TOKEN = Symbol("LAMBANO_UPLOADS_REPOSITORY");

export interface OrderOwnershipRecord {
  id: string;
  userId: string;
}

export interface PaymentOwnershipRecord {
  id: string;
  orderId: string;
  orderUserId: string;
}

export interface ShipmentOwnershipRecord {
  id: string;
  orderId: string;
  orderUserId: string;
}

export interface DisputeOwnershipRecord {
  id: string;
  orderId: string;
  openedByUserId: string;
  orderUserId: string;
}

export interface MediaFileRecord {
  id: string;
  ownerUserId: string;
  purpose: UploadPurpose;
  orderId: string | null;
  paymentId: string | null;
  shipmentId: string | null;
  r2ObjectKey: string;
  mimeType: AllowedUploadMimeType;
  sizeBytes: number;
  createdAt: Date;
}

export interface MediaFileWithOrderOwner {
  mediaFile: MediaFileRecord;
  orderUserId: string | null;
}

export interface CreateMediaFileInput {
  id: string;
  ownerUserId: string;
  purpose: UploadPurpose;
  orderId: string | null;
  paymentId: string | null;
  shipmentId: string | null;
  r2ObjectKey: string;
  mimeType: AllowedUploadMimeType;
  sizeBytes: number;
}

export interface UploadsRepository {
  findOrderOwnership(orderId: string): Promise<OrderOwnershipRecord | null>;
  findPaymentOwnership(paymentId: string): Promise<PaymentOwnershipRecord | null>;
  findShipmentOwnership(shipmentId: string): Promise<ShipmentOwnershipRecord | null>;
  findDisputeOwnership(disputeId: string): Promise<DisputeOwnershipRecord | null>;
  createMediaFile(input: CreateMediaFileInput): Promise<MediaFileRecord>;
  findMediaFileWithOrderOwner(mediaFileId: string): Promise<MediaFileWithOrderOwner | null>;
}

export class DrizzleUploadsRepository implements UploadsRepository {
  constructor(private readonly db: Database) {}

  async findOrderOwnership(orderId: string): Promise<OrderOwnershipRecord | null> {
    const rows = await this.db
      .select({ id: orders.id, userId: orders.userId })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findPaymentOwnership(paymentId: string): Promise<PaymentOwnershipRecord | null> {
    const rows = await this.db
      .select({
        id: payments.id,
        orderId: payments.orderId,
        orderUserId: orders.userId,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(eq(payments.id, paymentId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findShipmentOwnership(shipmentId: string): Promise<ShipmentOwnershipRecord | null> {
    const rows = await this.db
      .select({
        id: shipments.id,
        orderId: shipments.orderId,
        orderUserId: orders.userId,
      })
      .from(shipments)
      .innerJoin(orders, eq(shipments.orderId, orders.id))
      .where(eq(shipments.id, shipmentId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findDisputeOwnership(disputeId: string): Promise<DisputeOwnershipRecord | null> {
    const rows = await this.db
      .select({
        id: disputes.id,
        orderId: disputes.orderId,
        openedByUserId: disputes.openedByUserId,
        orderUserId: orders.userId,
      })
      .from(disputes)
      .innerJoin(orders, eq(disputes.orderId, orders.id))
      .where(eq(disputes.id, disputeId))
      .limit(1);
    return rows[0] ?? null;
  }

  async createMediaFile(input: CreateMediaFileInput): Promise<MediaFileRecord> {
    const rows = await this.db
      .insert(mediaFiles)
      .values({
        id: input.id,
        ownerUserId: input.ownerUserId,
        purpose: input.purpose,
        orderId: input.orderId,
        paymentId: input.paymentId,
        shipmentId: input.shipmentId,
        r2ObjectKey: input.r2ObjectKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
      })
      .returning();
    const created = rows[0];
    if (!created) {
      throw new Error("Échec de persistance de media_file.");
    }
    return {
      ...created,
      purpose: created.purpose as UploadPurpose,
      mimeType: created.mimeType as AllowedUploadMimeType,
    };
  }

  async findMediaFileWithOrderOwner(mediaFileId: string): Promise<MediaFileWithOrderOwner | null> {
    const rows = await this.db
      .select({
        mediaFile: mediaFiles,
        orderUserId: orders.userId,
      })
      .from(mediaFiles)
      .leftJoin(orders, eq(mediaFiles.orderId, orders.id))
      .where(eq(mediaFiles.id, mediaFileId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      mediaFile: {
        ...row.mediaFile,
        purpose: row.mediaFile.purpose as UploadPurpose,
        mimeType: row.mediaFile.mimeType as AllowedUploadMimeType,
      },
      orderUserId: row.orderUserId ?? null,
    };
  }
}

export class InMemoryUploadsRepository implements UploadsRepository {
  readonly orders = new Map<string, OrderOwnershipRecord>();
  readonly payments = new Map<string, { id: string; orderId: string }>();
  readonly shipments = new Map<string, { id: string; orderId: string }>();
  readonly disputes = new Map<string, { id: string; orderId: string; openedByUserId: string }>();
  readonly mediaFiles = new Map<string, MediaFileRecord>();

  clear(): void {
    this.orders.clear();
    this.payments.clear();
    this.shipments.clear();
    this.disputes.clear();
    this.mediaFiles.clear();
  }

  async findOrderOwnership(orderId: string): Promise<OrderOwnershipRecord | null> {
    return this.orders.get(orderId) ?? null;
  }

  async findPaymentOwnership(paymentId: string): Promise<PaymentOwnershipRecord | null> {
    const payment = this.payments.get(paymentId);
    if (!payment) return null;
    const order = this.orders.get(payment.orderId);
    if (!order) return null;
    return { id: payment.id, orderId: payment.orderId, orderUserId: order.userId };
  }

  async findShipmentOwnership(shipmentId: string): Promise<ShipmentOwnershipRecord | null> {
    const shipment = this.shipments.get(shipmentId);
    if (!shipment) return null;
    const order = this.orders.get(shipment.orderId);
    if (!order) return null;
    return { id: shipment.id, orderId: shipment.orderId, orderUserId: order.userId };
  }

  async findDisputeOwnership(disputeId: string): Promise<DisputeOwnershipRecord | null> {
    const dispute = this.disputes.get(disputeId);
    if (!dispute) return null;
    const order = this.orders.get(dispute.orderId);
    if (!order) return null;
    return {
      id: dispute.id,
      orderId: dispute.orderId,
      openedByUserId: dispute.openedByUserId,
      orderUserId: order.userId,
    };
  }

  async createMediaFile(input: CreateMediaFileInput): Promise<MediaFileRecord> {
    const record: MediaFileRecord = {
      ...input,
      createdAt: new Date(),
    };
    this.mediaFiles.set(record.id, record);
    return record;
  }

  async findMediaFileWithOrderOwner(mediaFileId: string): Promise<MediaFileWithOrderOwner | null> {
    const media = this.mediaFiles.get(mediaFileId);
    if (!media) return null;
    const order = media.orderId ? this.orders.get(media.orderId) : undefined;
    return {
      mediaFile: media,
      orderUserId: order?.userId ?? null,
    };
  }
}
