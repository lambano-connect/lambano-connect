import crypto from "node:crypto";
import type {
  AllowedUploadMimeType,
  OrderStatus,
  PaymentGatewayKind,
  PaymentMethod,
  PaymentStatus,
  QuoteStatus,
  UploadPurpose,
} from "@lambano/shared";
import { ConflictException, NotFoundException } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { AuditLogService } from "../auth/audit-log.service.js";
import type { Database } from "../db/index.js";
import { mediaFiles, orderStatusHistory, orders, payments, quotes } from "../db/schema.js";
import type { InMemoryUploadsRepository, MediaFileRecord } from "../uploads/uploads.repository.js";

export const PAYMENTS_REPOSITORY_TOKEN = Symbol("LAMBANO_PAYMENTS_REPOSITORY");

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  serviceType: string;
  status: OrderStatus;
  parallelStatus: string | null;
  recipientName: string;
  recipientPhone: string;
  updatedAt: Date;
  createdAt: Date;
}

export interface QuoteRecord {
  id: string;
  orderId: string;
  version: number;
  quoteType: "INITIAL" | "WEIGHT_TOPUP";
  status: QuoteStatus;
  totalEurCents: number;
  totalFcfa: number;
  expiresAt: Date;
  createdAt: Date;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  quoteId: string;
  method: PaymentMethod;
  gateway: PaymentGatewayKind;
  amountFcfa: number;
  transactionReference: string;
  payerPhone: string | null;
  status: PaymentStatus;
  confirmedByUserId: string | null;
  confirmedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
}

export interface OrderStatusHistoryRecord {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  changedByUserId: string | null;
  note: string | null;
  createdAt: Date;
}

export interface PaymentWithDetails {
  payment: PaymentRecord;
  order: OrderRecord;
  mediaFiles: MediaFileRecord[];
}

export interface CreateManualPaymentTxInput {
  orderId: string;
  quoteId: string;
  quoteCurrentStatus: QuoteStatus;
  actorUserId: string;
  method: Extract<PaymentMethod, "AIRTEL_MONEY" | "MOBICASH">;
  amountFcfa: number;
  transactionReference: string;
  payerPhone: string | null;
  mediaFileId: string;
  gatewayTransactionId: string;
  note: string;
}

export interface CreateGatewayPaymentTxInput {
  orderId: string;
  quoteId: string;
  quoteCurrentStatus: QuoteStatus;
  actorUserId: string;
  method: Extract<PaymentMethod, "AIRTEL_MONEY" | "MOBICASH">;
  gateway: PaymentGatewayKind;
  amountFcfa: number;
  transactionReference: string;
  payerPhone: string | null;
  outcome: "pending_verification" | "succeeded" | "failed" | "timeout";
  failureReason?: string;
  gatewayTransactionId: string;
}

export interface ConfirmPaymentTxInput {
  paymentId: string;
  actorUserId: string | null;
  note?: string;
  action?: string;
}

export interface RejectPaymentTxInput {
  paymentId: string;
  actorUserId: string | null;
  rejectionReason: string;
  action?: string;
}

export interface PaymentsRepository {
  findOrderById(orderId: string): Promise<OrderRecord | null>;
  findQuoteForOrder(orderId: string, quoteId?: string): Promise<QuoteRecord | null>;
  findMediaProof(params: {
    mediaFileId?: string;
    r2ObjectKey?: string;
  }): Promise<MediaFileRecord | null>;
  findPaymentById(paymentId: string): Promise<PaymentWithDetails | null>;
  findPaymentByTransactionReference(reference: string): Promise<PaymentWithDetails | null>;
  listPaymentsForOrder(orderId: string): Promise<PaymentRecord[]>;
  listOrderStatusHistory(orderId: string): Promise<OrderStatusHistoryRecord[]>;
  listPayments(status?: PaymentStatus): Promise<PaymentWithDetails[]>;
  hasPendingPaymentForOrder(orderId: string): Promise<boolean>;
  createManualPaymentAndTransitionOrder(
    input: CreateManualPaymentTxInput,
  ): Promise<PaymentWithDetails>;
  createGatewayPaymentAndSyncOrder(input: CreateGatewayPaymentTxInput): Promise<PaymentWithDetails>;
  confirmPaymentAtomically(input: ConfirmPaymentTxInput): Promise<PaymentWithDetails>;
  rejectPaymentAtomically(input: RejectPaymentTxInput): Promise<PaymentWithDetails>;
}

function mapOrderRow(row: typeof orders.$inferSelect): OrderRecord {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    userId: row.userId,
    serviceType: row.serviceType,
    status: row.status as OrderStatus,
    parallelStatus: row.parallelStatus,
    recipientName: row.recipientName,
    recipientPhone: row.recipientPhone,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
  };
}

function mapQuoteRow(row: typeof quotes.$inferSelect): QuoteRecord {
  return {
    id: row.id,
    orderId: row.orderId,
    version: row.version,
    quoteType: row.quoteType as "INITIAL" | "WEIGHT_TOPUP",
    status: row.status as QuoteStatus,
    totalEurCents: row.totalEurCents,
    totalFcfa: row.totalFcfa,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  };
}

function mapPaymentRow(row: typeof payments.$inferSelect): PaymentRecord {
  return {
    id: row.id,
    orderId: row.orderId,
    quoteId: row.quoteId,
    method: row.method as PaymentMethod,
    gateway: row.gateway as PaymentGatewayKind,
    amountFcfa: row.amountFcfa,
    transactionReference: row.transactionReference,
    payerPhone: row.payerPhone,
    status: row.status as PaymentStatus,
    confirmedByUserId: row.confirmedByUserId,
    confirmedAt: row.confirmedAt,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt,
  };
}

function mapMediaRow(row: typeof mediaFiles.$inferSelect): MediaFileRecord {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    purpose: row.purpose as UploadPurpose,
    orderId: row.orderId,
    paymentId: row.paymentId,
    shipmentId: row.shipmentId,
    r2ObjectKey: row.r2ObjectKey,
    mimeType: row.mimeType as AllowedUploadMimeType,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt,
  };
}

export class DrizzlePaymentsRepository implements PaymentsRepository {
  constructor(
    private readonly db: Database,
    private readonly auditLog: AuditLogService,
  ) {}

  async findOrderById(orderId: string): Promise<OrderRecord | null> {
    const rows = await this.db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    return rows[0] ? mapOrderRow(rows[0]) : null;
  }

  async findQuoteForOrder(orderId: string, quoteId?: string): Promise<QuoteRecord | null> {
    if (quoteId) {
      const rows = await this.db
        .select()
        .from(quotes)
        .where(and(eq(quotes.id, quoteId), eq(quotes.orderId, orderId)))
        .limit(1);
      return rows[0] ? mapQuoteRow(rows[0]) : null;
    }

    const rows = await this.db
      .select()
      .from(quotes)
      .where(eq(quotes.orderId, orderId))
      .orderBy(desc(quotes.version), desc(quotes.createdAt));

    const selected = rows.find((q) => q.status === "SENT" || q.status === "ACCEPTED") ?? rows[0];
    return selected ? mapQuoteRow(selected) : null;
  }

  async findMediaProof(params: {
    mediaFileId?: string;
    r2ObjectKey?: string;
  }): Promise<MediaFileRecord | null> {
    if (params.mediaFileId) {
      const rows = await this.db
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.id, params.mediaFileId))
        .limit(1);
      return rows[0] ? mapMediaRow(rows[0]) : null;
    }
    if (params.r2ObjectKey) {
      const rows = await this.db
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.r2ObjectKey, params.r2ObjectKey))
        .limit(1);
      return rows[0] ? mapMediaRow(rows[0]) : null;
    }
    return null;
  }

  async findPaymentById(paymentId: string): Promise<PaymentWithDetails | null> {
    const rows = await this.db
      .select({
        payment: payments,
        order: orders,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(eq(payments.id, paymentId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    const mediaRows = await this.db
      .select()
      .from(mediaFiles)
      .where(eq(mediaFiles.paymentId, paymentId));

    return {
      payment: mapPaymentRow(row.payment),
      order: mapOrderRow(row.order),
      mediaFiles: mediaRows.map(mapMediaRow),
    };
  }

  async findPaymentByTransactionReference(reference: string): Promise<PaymentWithDetails | null> {
    const rows = await this.db
      .select({
        payment: payments,
        order: orders,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(eq(payments.transactionReference, reference))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    const row = rows[0];
    if (!row) return null;

    const mediaRows = await this.db
      .select()
      .from(mediaFiles)
      .where(eq(mediaFiles.paymentId, row.payment.id));

    return {
      payment: mapPaymentRow(row.payment),
      order: mapOrderRow(row.order),
      mediaFiles: mediaRows.map(mapMediaRow),
    };
  }

  async listPaymentsForOrder(orderId: string): Promise<PaymentRecord[]> {
    const rows = await this.db
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(desc(payments.createdAt));
    return rows.map(mapPaymentRow);
  }

  async listOrderStatusHistory(orderId: string): Promise<OrderStatusHistoryRecord[]> {
    const rows = await this.db
      .select()
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(asc(orderStatusHistory.createdAt));
    return rows;
  }

  async listPayments(status?: PaymentStatus): Promise<PaymentWithDetails[]> {
    const baseQuery = this.db
      .select({
        payment: payments,
        order: orders,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id));

    const rows = status
      ? await baseQuery.where(eq(payments.status, status)).orderBy(desc(payments.createdAt))
      : await baseQuery.orderBy(desc(payments.createdAt));

    if (rows.length === 0) {
      return [];
    }

    const paymentIds = rows.map((row) => row.payment.id);
    const allMediaRows = await this.db
      .select()
      .from(mediaFiles)
      .where(inArray(mediaFiles.paymentId, paymentIds));

    const mediaByPaymentId = new Map<string, MediaFileRecord[]>();
    for (const mediaRow of allMediaRows) {
      if (!mediaRow.paymentId) continue;
      const list = mediaByPaymentId.get(mediaRow.paymentId) ?? [];
      list.push(mapMediaRow(mediaRow));
      mediaByPaymentId.set(mediaRow.paymentId, list);
    }

    return rows.map((row) => ({
      payment: mapPaymentRow(row.payment),
      order: mapOrderRow(row.order),
      mediaFiles: mediaByPaymentId.get(row.payment.id) ?? [],
    }));
  }

  async hasPendingPaymentForOrder(orderId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: payments.id })
      .from(payments)
      .where(and(eq(payments.orderId, orderId), eq(payments.status, "PENDING")))
      .limit(1);
    return rows.length > 0;
  }

  async createManualPaymentAndTransitionOrder(
    input: CreateManualPaymentTxInput,
  ): Promise<PaymentWithDetails> {
    return this.db.transaction(async (tx) => {
      const now = new Date();

      const existingPending = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.orderId, input.orderId), eq(payments.status, "PENDING")))
        .limit(1);
      if (existingPending.length > 0) {
        throw new ConflictException(
          "Un paiement est déjà en attente de vérification pour cette commande.",
        );
      }

      const updatedOrders = await tx
        .update(orders)
        .set({ status: "PAYMENT_VERIFICATION", updatedAt: now })
        .where(and(eq(orders.id, input.orderId), eq(orders.status, "QUOTE_READY")))
        .returning();
      const updatedOrder = updatedOrders[0];
      if (!updatedOrder) {
        throw new ConflictException(
          "La commande n'est plus dans un statut éligible au paiement (QUOTE_READY requis).",
        );
      }

      if (input.quoteCurrentStatus === "SENT") {
        await tx.update(quotes).set({ status: "ACCEPTED" }).where(eq(quotes.id, input.quoteId));
      }

      const paymentId = crypto.randomUUID();
      const insertedPayments = await tx
        .insert(payments)
        .values({
          id: paymentId,
          orderId: input.orderId,
          quoteId: input.quoteId,
          method: input.method,
          gateway: "MANUAL",
          amountFcfa: input.amountFcfa,
          transactionReference: input.transactionReference,
          payerPhone: input.payerPhone,
          status: "PENDING",
          createdAt: now,
        })
        .returning();
      const createdPayment = insertedPayments[0];
      if (!createdPayment) {
        throw new Error("Échec de création de l'enregistrement de paiement.");
      }

      const linkedMedia = await tx
        .update(mediaFiles)
        .set({ paymentId, orderId: input.orderId })
        .where(and(eq(mediaFiles.id, input.mediaFileId), isNull(mediaFiles.paymentId)))
        .returning();
      if (linkedMedia.length === 0) {
        throw new ConflictException(
          "Cette capture justificative est déjà associée à un paiement précédent.",
        );
      }

      await tx.insert(orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId: input.orderId,
        fromStatus: "QUOTE_READY",
        toStatus: "PAYMENT_VERIFICATION",
        changedByUserId: input.actorUserId,
        note: input.note,
        createdAt: now,
      });

      await this.auditLog.recordInTransaction(tx, {
        actorUserId: input.actorUserId,
        action: "payment.manual_submitted",
        entityType: "payment",
        entityId: paymentId,
        before: { orderStatus: "QUOTE_READY" },
        after: {
          orderId: input.orderId,
          orderStatus: "PAYMENT_VERIFICATION",
          paymentStatus: "PENDING",
          gateway: "MANUAL",
          gatewayTransactionId: input.gatewayTransactionId,
          transactionReference: input.transactionReference,
          amountFcfa: input.amountFcfa,
          mediaFileId: input.mediaFileId,
        },
      });

      return {
        payment: mapPaymentRow(createdPayment),
        order: mapOrderRow(updatedOrder),
        mediaFiles: linkedMedia.map(mapMediaRow),
      };
    });
  }

  async createGatewayPaymentAndSyncOrder(
    input: CreateGatewayPaymentTxInput,
  ): Promise<PaymentWithDetails> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const existingPending = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.orderId, input.orderId), eq(payments.status, "PENDING")))
        .limit(1);
      if (existingPending.length > 0) {
        throw new ConflictException(
          "Un paiement est déjà en attente de vérification pour cette commande.",
        );
      }

      const paymentId = crypto.randomUUID();
      const isSucceeded = input.outcome === "succeeded";
      const isPending = input.outcome === "pending_verification";
      const paymentStatus: PaymentStatus = isSucceeded
        ? "CONFIRMED"
        : isPending
          ? "PENDING"
          : "REJECTED";

      let targetOrderStatus: OrderStatus = "QUOTE_READY";
      if (isSucceeded) targetOrderStatus = "ORDER_CONFIRMED";
      if (isPending) targetOrderStatus = "PAYMENT_VERIFICATION";

      let orderRow: typeof orders.$inferSelect | undefined;
      if (isSucceeded || isPending) {
        const updated = await tx
          .update(orders)
          .set({ status: targetOrderStatus, updatedAt: now })
          .where(and(eq(orders.id, input.orderId), eq(orders.status, "QUOTE_READY")))
          .returning();
        orderRow = updated[0];
        if (!orderRow) {
          throw new ConflictException(
            "La commande n'est plus dans un statut éligible au paiement (QUOTE_READY requis).",
          );
        }
        if (input.quoteCurrentStatus === "SENT") {
          await tx.update(quotes).set({ status: "ACCEPTED" }).where(eq(quotes.id, input.quoteId));
        }
      } else {
        const existing = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, input.orderId))
          .limit(1);
        orderRow = existing[0];
        if (!orderRow) {
          throw new NotFoundException("Commande introuvable.");
        }
      }

      const inserted = await tx
        .insert(payments)
        .values({
          id: paymentId,
          orderId: input.orderId,
          quoteId: input.quoteId,
          method: input.method,
          gateway: input.gateway,
          amountFcfa: input.amountFcfa,
          transactionReference: input.transactionReference,
          payerPhone: input.payerPhone,
          status: paymentStatus,
          confirmedAt: isSucceeded ? now : null,
          rejectionReason: !isSucceeded && !isPending ? (input.failureReason ?? null) : null,
          createdAt: now,
        })
        .returning();
      const createdPayment = inserted[0];
      if (!createdPayment) {
        throw new Error("Échec de création du paiement PSP.");
      }

      if (isSucceeded || isPending) {
        await tx.insert(orderStatusHistory).values({
          id: crypto.randomUUID(),
          orderId: input.orderId,
          fromStatus: "QUOTE_READY",
          toStatus: targetOrderStatus,
          changedByUserId: input.actorUserId,
          note: `Paiement ${input.gateway} (${input.gatewayTransactionId})`,
          createdAt: now,
        });
      }

      await this.auditLog.recordInTransaction(tx, {
        actorUserId: input.actorUserId,
        action: "payment.gateway_initiated",
        entityType: "payment",
        entityId: paymentId,
        before: { orderStatus: "QUOTE_READY" },
        after: {
          orderId: input.orderId,
          orderStatus: orderRow.status,
          paymentStatus,
          gateway: input.gateway,
          gatewayTransactionId: input.gatewayTransactionId,
          outcome: input.outcome,
        },
      });

      return {
        payment: mapPaymentRow(createdPayment),
        order: mapOrderRow(orderRow),
        mediaFiles: [],
      };
    });
  }

  async confirmPaymentAtomically(input: ConfirmPaymentTxInput): Promise<PaymentWithDetails> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const updatedPayments = await tx
        .update(payments)
        .set({
          status: "CONFIRMED",
          confirmedByUserId: input.actorUserId,
          confirmedAt: now,
          rejectionReason: null,
        })
        .where(and(eq(payments.id, input.paymentId), eq(payments.status, "PENDING")))
        .returning();

      const updatedPayment = updatedPayments[0];
      if (!updatedPayment) {
        const existing = await tx
          .select({ id: payments.id })
          .from(payments)
          .where(eq(payments.id, input.paymentId))
          .limit(1);
        if (!existing[0]) {
          throw new NotFoundException("Paiement introuvable.");
        }
        throw new ConflictException(
          "Ce paiement a déjà été traité (double confirmation interdite).",
        );
      }

      const orderRows = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, updatedPayment.orderId))
        .limit(1);
      const currentOrder = orderRows[0];
      if (!currentOrder) {
        throw new NotFoundException("Commande associée introuvable.");
      }

      if (currentOrder.status !== "PAYMENT_VERIFICATION" && currentOrder.status !== "QUOTE_READY") {
        throw new ConflictException(
          `Transition impossible depuis le statut commande ${currentOrder.status}.`,
        );
      }

      const updatedOrders = await tx
        .update(orders)
        .set({ status: "ORDER_CONFIRMED", updatedAt: now })
        .where(eq(orders.id, currentOrder.id))
        .returning();
      const updatedOrder = updatedOrders[0] ?? currentOrder;

      await tx.insert(orderStatusHistory).values({
        id: crypto.randomUUID(),
        orderId: currentOrder.id,
        fromStatus: currentOrder.status,
        toStatus: "ORDER_CONFIRMED",
        changedByUserId: input.actorUserId,
        note: input.note?.trim() || "Paiement confirmé ; commande confirmée.",
        createdAt: now,
      });

      await this.auditLog.recordInTransaction(tx, {
        actorUserId: input.actorUserId,
        action: input.action ?? "payment.confirmed",
        entityType: "payment",
        entityId: updatedPayment.id,
        before: { paymentStatus: "PENDING", orderStatus: currentOrder.status },
        after: {
          paymentStatus: "CONFIRMED",
          orderId: currentOrder.id,
          orderStatus: "ORDER_CONFIRMED",
          note: input.note ?? null,
        },
      });

      const mediaRows = await tx
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.paymentId, updatedPayment.id));

      return {
        payment: mapPaymentRow(updatedPayment),
        order: mapOrderRow(updatedOrder),
        mediaFiles: mediaRows.map(mapMediaRow),
      };
    });
  }

  async rejectPaymentAtomically(input: RejectPaymentTxInput): Promise<PaymentWithDetails> {
    return this.db.transaction(async (tx) => {
      const now = new Date();
      const updatedPayments = await tx
        .update(payments)
        .set({
          status: "REJECTED",
          rejectionReason: input.rejectionReason,
        })
        .where(and(eq(payments.id, input.paymentId), eq(payments.status, "PENDING")))
        .returning();

      const updatedPayment = updatedPayments[0];
      if (!updatedPayment) {
        const existing = await tx
          .select({ id: payments.id })
          .from(payments)
          .where(eq(payments.id, input.paymentId))
          .limit(1);
        if (!existing[0]) {
          throw new NotFoundException("Paiement introuvable.");
        }
        throw new ConflictException("Ce paiement a déjà été traité.");
      }

      const orderRows = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, updatedPayment.orderId))
        .limit(1);
      const currentOrder = orderRows[0];
      if (!currentOrder) {
        throw new NotFoundException("Commande associée introuvable.");
      }

      let finalOrder = currentOrder;
      if (currentOrder.status === "PAYMENT_VERIFICATION") {
        const updatedOrders = await tx
          .update(orders)
          .set({ status: "QUOTE_READY", updatedAt: now })
          .where(eq(orders.id, currentOrder.id))
          .returning();
        finalOrder = updatedOrders[0] ?? currentOrder;

        await tx.insert(orderStatusHistory).values({
          id: crypto.randomUUID(),
          orderId: currentOrder.id,
          fromStatus: "PAYMENT_VERIFICATION",
          toStatus: "QUOTE_READY",
          changedByUserId: input.actorUserId,
          note: `Paiement rejeté : ${input.rejectionReason}`,
          createdAt: now,
        });
      }

      await this.auditLog.recordInTransaction(tx, {
        actorUserId: input.actorUserId,
        action: input.action ?? "payment.rejected",
        entityType: "payment",
        entityId: updatedPayment.id,
        before: { paymentStatus: "PENDING", orderStatus: currentOrder.status },
        after: {
          paymentStatus: "REJECTED",
          orderId: currentOrder.id,
          orderStatus: finalOrder.status,
          rejectionReason: input.rejectionReason,
        },
      });

      const mediaRows = await tx
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.paymentId, updatedPayment.id));

      return {
        payment: mapPaymentRow(updatedPayment),
        order: mapOrderRow(finalOrder),
        mediaFiles: mediaRows.map(mapMediaRow),
      };
    });
  }
}

export class InMemoryPaymentsRepository implements PaymentsRepository {
  readonly orders = new Map<string, OrderRecord>();
  readonly quotes = new Map<string, QuoteRecord>();
  readonly payments = new Map<string, PaymentRecord>();
  readonly mediaFiles = new Map<string, MediaFileRecord>();
  readonly statusHistory: OrderStatusHistoryRecord[] = [];
  private readonly uploadsRepo?: InMemoryUploadsRepository;

  constructor(
    private readonly auditLog: AuditLogService,
    options?: { uploadsRepo?: InMemoryUploadsRepository },
  ) {
    this.uploadsRepo = options?.uploadsRepo;
  }

  clear(): void {
    this.orders.clear();
    this.quotes.clear();
    this.payments.clear();
    this.mediaFiles.clear();
    this.statusHistory.length = 0;
  }

  seedOrder(order: OrderRecord): void {
    this.orders.set(order.id, order);
    this.uploadsRepo?.orders.set(order.id, { id: order.id, userId: order.userId });
  }

  seedQuote(quote: QuoteRecord): void {
    this.quotes.set(quote.id, quote);
  }

  seedMediaFile(media: MediaFileRecord): void {
    this.mediaFiles.set(media.id, media);
    this.uploadsRepo?.mediaFiles.set(media.id, media);
  }

  private getMediaFilesForPayment(paymentId: string): MediaFileRecord[] {
    const merged = new Map<string, MediaFileRecord>();
    for (const item of this.mediaFiles.values()) {
      if (item.paymentId === paymentId) merged.set(item.id, item);
    }
    if (this.uploadsRepo) {
      for (const item of this.uploadsRepo.mediaFiles.values()) {
        if (item.paymentId === paymentId) merged.set(item.id, item);
      }
    }
    return Array.from(merged.values());
  }

  async findOrderById(orderId: string): Promise<OrderRecord | null> {
    return this.orders.get(orderId) ?? null;
  }

  async findQuoteForOrder(orderId: string, quoteId?: string): Promise<QuoteRecord | null> {
    if (quoteId) {
      const q = this.quotes.get(quoteId);
      return q && q.orderId === orderId ? q : null;
    }
    const candidates = Array.from(this.quotes.values())
      .filter((q) => q.orderId === orderId)
      .sort((a, b) => b.version - a.version || b.createdAt.getTime() - a.createdAt.getTime());
    if (candidates.length === 0) return null;
    return (
      candidates.find((q) => q.status === "SENT" || q.status === "ACCEPTED") ??
      candidates[0] ??
      null
    );
  }

  async findMediaProof(params: {
    mediaFileId?: string;
    r2ObjectKey?: string;
  }): Promise<MediaFileRecord | null> {
    const sources = [
      ...this.mediaFiles.values(),
      ...(this.uploadsRepo ? this.uploadsRepo.mediaFiles.values() : []),
    ];
    if (params.mediaFileId) {
      return sources.find((m) => m.id === params.mediaFileId) ?? null;
    }
    if (params.r2ObjectKey) {
      return sources.find((m) => m.r2ObjectKey === params.r2ObjectKey) ?? null;
    }
    return null;
  }

  async findPaymentById(paymentId: string): Promise<PaymentWithDetails | null> {
    const payment = this.payments.get(paymentId);
    if (!payment) return null;
    const order = this.orders.get(payment.orderId);
    if (!order) return null;
    return {
      payment,
      order,
      mediaFiles: this.getMediaFilesForPayment(payment.id),
    };
  }

  async findPaymentByTransactionReference(reference: string): Promise<PaymentWithDetails | null> {
    const matches = Array.from(this.payments.values())
      .filter((p) => p.transactionReference === reference)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const payment = matches[0];
    if (!payment) return null;
    const order = this.orders.get(payment.orderId);
    if (!order) return null;
    return {
      payment,
      order,
      mediaFiles: this.getMediaFilesForPayment(payment.id),
    };
  }

  async listPaymentsForOrder(orderId: string): Promise<PaymentRecord[]> {
    return Array.from(this.payments.values())
      .filter((p) => p.orderId === orderId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async listOrderStatusHistory(orderId: string): Promise<OrderStatusHistoryRecord[]> {
    return this.statusHistory
      .filter((h) => h.orderId === orderId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async listPayments(status?: PaymentStatus): Promise<PaymentWithDetails[]> {
    const list = Array.from(this.payments.values())
      .filter((p) => (!status ? true : p.status === status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const results: PaymentWithDetails[] = [];
    for (const payment of list) {
      const order = this.orders.get(payment.orderId);
      if (!order) continue;
      results.push({
        payment,
        order,
        mediaFiles: this.getMediaFilesForPayment(payment.id),
      });
    }
    return results;
  }

  async hasPendingPaymentForOrder(orderId: string): Promise<boolean> {
    return Array.from(this.payments.values()).some(
      (p) => p.orderId === orderId && p.status === "PENDING",
    );
  }

  async createManualPaymentAndTransitionOrder(
    input: CreateManualPaymentTxInput,
  ): Promise<PaymentWithDetails> {
    const order = this.orders.get(input.orderId);
    if (!order) throw new NotFoundException("Commande introuvable.");
    if (await this.hasPendingPaymentForOrder(input.orderId)) {
      throw new ConflictException(
        "Un paiement est déjà en attente de vérification pour cette commande.",
      );
    }
    if (order.status !== "QUOTE_READY") {
      throw new ConflictException(
        "La commande n'est plus dans un statut éligible au paiement (QUOTE_READY requis).",
      );
    }

    const now = new Date();
    order.status = "PAYMENT_VERIFICATION";
    order.updatedAt = now;

    const quote = this.quotes.get(input.quoteId);
    if (quote && input.quoteCurrentStatus === "SENT") {
      quote.status = "ACCEPTED";
    }

    const payment: PaymentRecord = {
      id: crypto.randomUUID(),
      orderId: input.orderId,
      quoteId: input.quoteId,
      method: input.method,
      gateway: "MANUAL",
      amountFcfa: input.amountFcfa,
      transactionReference: input.transactionReference,
      payerPhone: input.payerPhone,
      status: "PENDING",
      confirmedByUserId: null,
      confirmedAt: null,
      rejectionReason: null,
      createdAt: now,
    };
    this.payments.set(payment.id, payment);
    this.uploadsRepo?.payments.set(payment.id, { id: payment.id, orderId: payment.orderId });

    const media =
      this.mediaFiles.get(input.mediaFileId) ?? this.uploadsRepo?.mediaFiles.get(input.mediaFileId);
    if (media) {
      if (media.paymentId !== null && media.paymentId !== undefined) {
        throw new ConflictException(
          "Cette capture justificative est déjà associée à un paiement précédent.",
        );
      }
      media.paymentId = payment.id;
      media.orderId = input.orderId;
      this.mediaFiles.set(media.id, media);
    }

    this.statusHistory.push({
      id: crypto.randomUUID(),
      orderId: input.orderId,
      fromStatus: "QUOTE_READY",
      toStatus: "PAYMENT_VERIFICATION",
      changedByUserId: input.actorUserId,
      note: input.note,
      createdAt: now,
    });

    await this.auditLog.record({
      actorUserId: input.actorUserId,
      action: "payment.manual_submitted",
      entityType: "payment",
      entityId: payment.id,
      before: { orderStatus: "QUOTE_READY" },
      after: {
        orderId: input.orderId,
        orderStatus: "PAYMENT_VERIFICATION",
        paymentStatus: "PENDING",
        gateway: "MANUAL",
        gatewayTransactionId: input.gatewayTransactionId,
        transactionReference: input.transactionReference,
        amountFcfa: input.amountFcfa,
        mediaFileId: input.mediaFileId,
      },
    });

    return {
      payment,
      order: { ...order },
      mediaFiles: this.getMediaFilesForPayment(payment.id),
    };
  }

  async createGatewayPaymentAndSyncOrder(
    input: CreateGatewayPaymentTxInput,
  ): Promise<PaymentWithDetails> {
    const order = this.orders.get(input.orderId);
    if (!order) throw new NotFoundException("Commande introuvable.");
    if (await this.hasPendingPaymentForOrder(input.orderId)) {
      throw new ConflictException(
        "Un paiement est déjà en attente de vérification pour cette commande.",
      );
    }

    const now = new Date();
    const isSucceeded = input.outcome === "succeeded";
    const isPending = input.outcome === "pending_verification";
    const paymentStatus: PaymentStatus = isSucceeded
      ? "CONFIRMED"
      : isPending
        ? "PENDING"
        : "REJECTED";

    if (isSucceeded || isPending) {
      if (order.status !== "QUOTE_READY") {
        throw new ConflictException(
          "La commande n'est plus dans un statut éligible au paiement (QUOTE_READY requis).",
        );
      }
      order.status = isSucceeded ? "ORDER_CONFIRMED" : "PAYMENT_VERIFICATION";
      order.updatedAt = now;
      const quote = this.quotes.get(input.quoteId);
      if (quote && input.quoteCurrentStatus === "SENT") {
        quote.status = "ACCEPTED";
      }
    }

    const payment: PaymentRecord = {
      id: crypto.randomUUID(),
      orderId: input.orderId,
      quoteId: input.quoteId,
      method: input.method,
      gateway: input.gateway,
      amountFcfa: input.amountFcfa,
      transactionReference: input.transactionReference,
      payerPhone: input.payerPhone,
      status: paymentStatus,
      confirmedByUserId: null,
      confirmedAt: isSucceeded ? now : null,
      rejectionReason: !isSucceeded && !isPending ? (input.failureReason ?? null) : null,
      createdAt: now,
    };
    this.payments.set(payment.id, payment);

    if (isSucceeded || isPending) {
      this.statusHistory.push({
        id: crypto.randomUUID(),
        orderId: input.orderId,
        fromStatus: "QUOTE_READY",
        toStatus: order.status,
        changedByUserId: input.actorUserId,
        note: `Paiement ${input.gateway} (${input.gatewayTransactionId})`,
        createdAt: now,
      });
    }

    await this.auditLog.record({
      actorUserId: input.actorUserId,
      action: "payment.gateway_initiated",
      entityType: "payment",
      entityId: payment.id,
      before: { orderStatus: "QUOTE_READY" },
      after: {
        orderId: input.orderId,
        orderStatus: order.status,
        paymentStatus,
        gateway: input.gateway,
        gatewayTransactionId: input.gatewayTransactionId,
        outcome: input.outcome,
      },
    });

    return {
      payment,
      order: { ...order },
      mediaFiles: [],
    };
  }

  async confirmPaymentAtomically(input: ConfirmPaymentTxInput): Promise<PaymentWithDetails> {
    const payment = this.payments.get(input.paymentId);
    if (!payment) {
      throw new NotFoundException("Paiement introuvable.");
    }
    if (payment.status !== "PENDING") {
      throw new ConflictException("Ce paiement a déjà été traité (double confirmation interdite).");
    }

    const order = this.orders.get(payment.orderId);
    if (!order) {
      throw new NotFoundException("Commande associée introuvable.");
    }
    if (order.status !== "PAYMENT_VERIFICATION" && order.status !== "QUOTE_READY") {
      throw new ConflictException(
        `Transition impossible depuis le statut commande ${order.status}.`,
      );
    }

    const now = new Date();
    const previousOrderStatus = order.status;
    payment.status = "CONFIRMED";
    payment.confirmedByUserId = input.actorUserId;
    payment.confirmedAt = now;
    payment.rejectionReason = null;

    order.status = "ORDER_CONFIRMED";
    order.updatedAt = now;

    this.statusHistory.push({
      id: crypto.randomUUID(),
      orderId: order.id,
      fromStatus: previousOrderStatus,
      toStatus: "ORDER_CONFIRMED",
      changedByUserId: input.actorUserId,
      note: input.note?.trim() || "Paiement confirmé ; commande confirmée.",
      createdAt: now,
    });

    await this.auditLog.record({
      actorUserId: input.actorUserId,
      action: input.action ?? "payment.confirmed",
      entityType: "payment",
      entityId: payment.id,
      before: { paymentStatus: "PENDING", orderStatus: previousOrderStatus },
      after: {
        paymentStatus: "CONFIRMED",
        orderId: order.id,
        orderStatus: "ORDER_CONFIRMED",
        note: input.note ?? null,
      },
    });

    return {
      payment: { ...payment },
      order: { ...order },
      mediaFiles: this.getMediaFilesForPayment(payment.id),
    };
  }

  async rejectPaymentAtomically(input: RejectPaymentTxInput): Promise<PaymentWithDetails> {
    const payment = this.payments.get(input.paymentId);
    if (!payment) {
      throw new NotFoundException("Paiement introuvable.");
    }
    if (payment.status !== "PENDING") {
      throw new ConflictException("Ce paiement a déjà été traité.");
    }

    const order = this.orders.get(payment.orderId);
    if (!order) {
      throw new NotFoundException("Commande associée introuvable.");
    }

    const now = new Date();
    const previousOrderStatus = order.status;
    payment.status = "REJECTED";
    payment.rejectionReason = input.rejectionReason;

    if (order.status === "PAYMENT_VERIFICATION") {
      order.status = "QUOTE_READY";
      order.updatedAt = now;

      this.statusHistory.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        fromStatus: "PAYMENT_VERIFICATION",
        toStatus: "QUOTE_READY",
        changedByUserId: input.actorUserId,
        note: `Paiement rejeté : ${input.rejectionReason}`,
        createdAt: now,
      });
    }

    await this.auditLog.record({
      actorUserId: input.actorUserId,
      action: input.action ?? "payment.rejected",
      entityType: "payment",
      entityId: payment.id,
      before: { paymentStatus: "PENDING", orderStatus: previousOrderStatus },
      after: {
        paymentStatus: "REJECTED",
        orderId: order.id,
        orderStatus: order.status,
        rejectionReason: input.rejectionReason,
      },
    });

    return {
      payment: { ...payment },
      order: { ...order },
      mediaFiles: this.getMediaFilesForPayment(payment.id),
    };
  }
}
