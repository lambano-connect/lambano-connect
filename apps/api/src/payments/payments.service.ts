import {
  ConfirmPaymentRequestSchema,
  canTransitionOrderStatus,
  ORDER_STATUS_META,
  type PaymentStatus,
  PaymentStatusSchema,
  RejectPaymentRequestSchema,
  SubmitManualPaymentRequestSchema,
} from "@lambano/shared";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import { z } from "zod";
import { AuditLogService } from "../auth/audit-log.service.js";
import type { AuthenticatedUser } from "../auth/decorators.js";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import { ManualPaymentGateway } from "./manual-payment.gateway.js";
import {
  MANUAL_PAYMENT_GATEWAY_TOKEN,
  PAYMENT_GATEWAY_TOKEN,
  type PaymentGateway,
  toDbPaymentMethod,
  toGatewayMethod,
  type WebhookVerificationRequest,
} from "./payment-gateway.interface.js";
import {
  DrizzlePaymentsRepository,
  PAYMENTS_REPOSITORY_TOKEN,
  type PaymentsRepository,
  type PaymentWithDetails,
} from "./payments.repository.js";

const InitiateOrderPaymentRequestSchema = z.object({
  orderId: z.string().min(1),
  quoteId: z.string().min(1).optional(),
  method: z.enum(["AIRTEL_MONEY", "MOBICASH", "airtel", "mobicash"]),
  msisdn: z.string().trim().min(8).max(25),
  reference: z.string().trim().min(3).max(120).optional(),
  proofObjectKey: z.string().min(1).optional(),
  metadata: z.record(z.string(), z.string()).optional(),
});

@Injectable()
export class PaymentsService {
  private readonly repository: PaymentsRepository | null;
  private readonly auditLog: AuditLogService;

  constructor(
    @Inject(PAYMENT_GATEWAY_TOKEN)
    private readonly activeGateway: PaymentGateway,
    @Inject(MANUAL_PAYMENT_GATEWAY_TOKEN)
    private readonly manualGateway: ManualPaymentGateway,
    @Inject(AuditLogService)
    auditLog: AuditLogService,
    @Optional()
    @Inject(DB_TOKEN)
    db: Database | null,
    @Optional()
    @Inject(PAYMENTS_REPOSITORY_TOKEN)
    injectedRepository?: PaymentsRepository,
  ) {
    this.auditLog = auditLog;
    if (injectedRepository) {
      this.repository = injectedRepository;
    } else if (db) {
      this.repository = new DrizzlePaymentsRepository(db, auditLog);
    } else {
      this.repository = null;
    }
  }

  private requireRepository(): PaymentsRepository {
    if (!this.repository) {
      throw new ServiceUnavailableException(
        "Base de données indisponible pour la gestion des paiements.",
      );
    }
    return this.repository;
  }

  getActiveGatewayName(): string {
    return this.activeGateway.name;
  }

  async getOrderDetails(user: AuthenticatedUser, orderId: string) {
    const repo = this.requireRepository();
    const order = await repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundException("Commande introuvable.");
    }
    if (user.role === "client" && order.userId !== user.id) {
      throw new ForbiddenException("Vous n'êtes pas autorisé à consulter cette commande.");
    }

    const [orderPayments, statusHistory] = await Promise.all([
      repo.listPaymentsForOrder(orderId),
      repo.listOrderStatusHistory(orderId),
    ]);

    return {
      order,
      statusMeta: ORDER_STATUS_META[order.status],
      payments: orderPayments,
      statusHistory,
    };
  }

  async submitManualPayment(
    actor: AuthenticatedUser,
    orderId: string,
    rawBody: unknown,
  ): Promise<{
    payment: PaymentWithDetails["payment"];
    order: PaymentWithDetails["order"];
    statusLabel: string;
    mediaFiles: PaymentWithDetails["mediaFiles"];
    gatewayTransactionId: string;
  }> {
    if (!this.manualGateway.isEnabled()) {
      throw new ServiceUnavailableException(
        "Le paiement manuel par preuve est actuellement désactivé.",
      );
    }

    const parsed = SubmitManualPaymentRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message ?? "Paramètres de paiement invalides.";
      throw new BadRequestException(issue);
    }

    const repo = this.requireRepository();
    const order = await repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundException("Commande introuvable.");
    }

    if (actor.role === "client" && order.userId !== actor.id) {
      throw new ForbiddenException(
        "Vous ne pouvez pas soumettre un paiement pour la commande d'un autre client.",
      );
    }

    if (order.status !== "QUOTE_READY") {
      throw new ConflictException(
        `Un paiement manuel ne peut être soumis que pour une commande au statut QUOTE_READY (actuel : ${order.status}).`,
      );
    }

    if (!canTransitionOrderStatus(order.status, "PAYMENT_VERIFICATION", actor.role)) {
      throw new ForbiddenException(
        `Le rôle ${actor.role} ne peut pas soumettre un paiement pour vérification.`,
      );
    }

    if (await repo.hasPendingPaymentForOrder(orderId)) {
      throw new ConflictException(
        "Un paiement est déjà en attente de vérification pour cette commande.",
      );
    }

    const input = parsed.data;
    const quote = await repo.findQuoteForOrder(orderId, input.quoteId);
    if (!quote) {
      throw new NotFoundException("Devis introuvable pour cette commande.");
    }
    if (quote.quoteType !== "INITIAL") {
      throw new ConflictException(
        "Ce flux gère uniquement le règlement du devis initial (QUOTE_READY).",
      );
    }
    if (quote.status !== "SENT" && quote.status !== "ACCEPTED") {
      throw new ConflictException(`Ce devis ne peut pas être payé (statut : ${quote.status}).`);
    }
    if (quote.expiresAt.getTime() <= Date.now()) {
      throw new ConflictException("Ce devis est expiré. Veuillez demander une actualisation.");
    }

    const media = await repo.findMediaProof({
      mediaFileId: input.mediaFileId,
      r2ObjectKey: input.r2ObjectKey,
    });
    if (!media) {
      throw new BadRequestException(
        "Capture justificative introuvable. Téléversez d'abord la preuve via /uploads/presign.",
      );
    }
    if (media.purpose !== "PAYMENT_PROOF") {
      throw new BadRequestException("Le fichier fourni n'a pas le type PAYMENT_PROOF requis.");
    }
    if (actor.role === "client" && media.ownerUserId !== actor.id) {
      throw new ForbiddenException(
        "Vous ne pouvez pas utiliser une capture justificative appartenant à un autre utilisateur.",
      );
    }
    if (media.orderId && media.orderId !== orderId) {
      throw new BadRequestException("La capture justificative est rattachée à une autre commande.");
    }
    if (media.paymentId !== null && media.paymentId !== undefined) {
      throw new ConflictException(
        "Cette capture justificative est déjà associée à un paiement précédent. Veuillez téléverser une nouvelle preuve.",
      );
    }
    if (input.r2ObjectKey && media.r2ObjectKey !== input.r2ObjectKey) {
      throw new BadRequestException("Incohérence entre mediaFileId et r2ObjectKey fournis.");
    }

    const gatewayResult = await this.manualGateway.initiate({
      amountFcfa: quote.totalFcfa,
      method: toGatewayMethod(input.method),
      msisdn: input.payerPhone ?? order.recipientPhone,
      reference: input.transactionReference,
      proofObjectKey: media.r2ObjectKey,
      mediaFileId: media.id,
    });

    const persisted = await repo.createManualPaymentAndTransitionOrder({
      orderId: order.id,
      quoteId: quote.id,
      quoteCurrentStatus: quote.status,
      actorUserId: actor.id,
      method: toDbPaymentMethod(input.method),
      amountFcfa: quote.totalFcfa,
      transactionReference: input.transactionReference,
      payerPhone: input.payerPhone ?? null,
      mediaFileId: media.id,
      gatewayTransactionId: gatewayResult.gatewayTransactionId,
      note: `Preuve de paiement manuel soumise (${input.transactionReference})`,
    });

    return {
      payment: persisted.payment,
      order: persisted.order,
      statusLabel: ORDER_STATUS_META[persisted.order.status].clientLabel,
      mediaFiles: persisted.mediaFiles,
      gatewayTransactionId: gatewayResult.gatewayTransactionId,
    };
  }

  async listPaymentsForAdmin(rawStatus?: string): Promise<{ payments: PaymentWithDetails[] }> {
    let status: PaymentStatus | undefined;
    if (rawStatus !== undefined && rawStatus.trim() !== "") {
      const parsed = PaymentStatusSchema.safeParse(rawStatus.trim().toUpperCase());
      if (!parsed.success) {
        throw new BadRequestException(
          "Statut de paiement invalide (PENDING, CONFIRMED, REJECTED, REFUNDED).",
        );
      }
      status = parsed.data;
    }

    const repo = this.requireRepository();
    const list = await repo.listPayments(status);
    return { payments: list };
  }

  async confirmManualPayment(actorUserId: string, paymentId: string, rawBody: unknown) {
    const parsed = ConfirmPaymentRequestSchema.safeParse(rawBody ?? {});
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message ?? "Paramètres de confirmation invalides.";
      throw new BadRequestException(issue);
    }

    const repo = this.requireRepository();
    const existing = await repo.findPaymentById(paymentId);
    if (!existing) {
      throw new NotFoundException("Paiement introuvable.");
    }
    if (existing.payment.status !== "PENDING") {
      throw new ConflictException("Ce paiement a déjà été traité (double confirmation interdite).");
    }
    if (!canTransitionOrderStatus(existing.order.status, "ORDER_CONFIRMED", "admin")) {
      throw new ConflictException(
        `La commande ${existing.order.orderNumber} ne peut pas passer à ORDER_CONFIRMED depuis ${existing.order.status}.`,
      );
    }

    const updated = await repo.confirmPaymentAtomically({
      paymentId,
      actorUserId,
      note: parsed.data.note,
      action: "payment.manual_confirmed",
    });

    return {
      payment: updated.payment,
      order: updated.order,
      statusLabel: ORDER_STATUS_META.ORDER_CONFIRMED.clientLabel,
      mediaFiles: updated.mediaFiles,
    };
  }

  async rejectManualPayment(actorUserId: string, paymentId: string, rawBody: unknown) {
    const parsed = RejectPaymentRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message ?? "Motif de rejet invalide.";
      throw new BadRequestException(issue);
    }

    const repo = this.requireRepository();
    const existing = await repo.findPaymentById(paymentId);
    if (!existing) {
      throw new NotFoundException("Paiement introuvable.");
    }
    if (existing.payment.status !== "PENDING") {
      throw new ConflictException("Ce paiement a déjà été traité.");
    }
    if (
      existing.order.status === "PAYMENT_VERIFICATION" &&
      !canTransitionOrderStatus(existing.order.status, "QUOTE_READY", "admin")
    ) {
      throw new ConflictException(
        `Transition de rejet impossible depuis le statut ${existing.order.status}.`,
      );
    }

    const updated = await repo.rejectPaymentAtomically({
      paymentId,
      actorUserId,
      rejectionReason: parsed.data.rejectionReason,
      action: "payment.manual_rejected",
    });

    return {
      payment: updated.payment,
      order: updated.order,
      statusLabel: ORDER_STATUS_META[updated.order.status].clientLabel,
      mediaFiles: updated.mediaFiles,
    };
  }

  async initiateActiveGatewayPayment(actor: AuthenticatedUser, rawBody: unknown) {
    if (this.activeGateway.kind === "MANUAL") {
      throw new BadRequestException(
        "La passerelle active est en mode manuel. Utilisez POST /orders/:orderId/payments/manual avec une capture justificative validée.",
      );
    }

    const parsed = InitiateOrderPaymentRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message ?? "Requête d'initiation paiement invalide.";
      throw new BadRequestException(issue);
    }

    const input = parsed.data;
    const repo = this.requireRepository();
    const order = await repo.findOrderById(input.orderId);
    if (!order) {
      throw new NotFoundException("Commande introuvable.");
    }
    if (actor.role === "client" && order.userId !== actor.id) {
      throw new ForbiddenException("Accès refusé à cette commande.");
    }
    if (order.status !== "QUOTE_READY") {
      throw new ConflictException(
        `La commande doit être au statut QUOTE_READY pour initier un paiement (actuel : ${order.status}).`,
      );
    }

    if (await repo.hasPendingPaymentForOrder(order.id)) {
      throw new ConflictException(
        "Un paiement est déjà en attente de vérification pour cette commande.",
      );
    }

    const quote = await repo.findQuoteForOrder(order.id, input.quoteId);
    if (!quote) {
      throw new NotFoundException("Devis introuvable.");
    }
    if (quote.quoteType !== "INITIAL") {
      throw new ConflictException(
        "Ce flux gère uniquement le règlement du devis initial (QUOTE_READY).",
      );
    }
    if (quote.status !== "SENT" && quote.status !== "ACCEPTED") {
      throw new ConflictException(`Ce devis ne peut pas être payé (statut : ${quote.status}).`);
    }
    if (quote.expiresAt.getTime() <= Date.now()) {
      throw new ConflictException("Ce devis est expiré.");
    }

    const reference = input.reference ?? `${order.orderNumber}-${quote.version}`;
    const gatewayResult = await this.activeGateway.initiate({
      amountFcfa: quote.totalFcfa,
      method: toGatewayMethod(input.method),
      msisdn: input.msisdn,
      reference,
      proofObjectKey: input.proofObjectKey,
      metadata: input.metadata,
    });

    const persisted = await repo.createGatewayPaymentAndSyncOrder({
      orderId: order.id,
      quoteId: quote.id,
      quoteCurrentStatus: quote.status,
      actorUserId: actor.id,
      method: toDbPaymentMethod(input.method),
      gateway: gatewayResult.gateway,
      amountFcfa: quote.totalFcfa,
      transactionReference: reference,
      payerPhone: input.msisdn,
      outcome: gatewayResult.status,
      failureReason: gatewayResult.failureReason,
      gatewayTransactionId: gatewayResult.gatewayTransactionId,
    });

    return {
      gatewayResult,
      payment: persisted.payment,
      order: persisted.order,
      statusLabel: ORDER_STATUS_META[persisted.order.status].clientLabel,
    };
  }

  async handleWebhook(req: WebhookVerificationRequest) {
    const verification = await this.activeGateway.verifyWebhook(req);
    if (!verification.valid) {
      throw new UnauthorizedException(verification.reason ?? "Signature webhook invalide.");
    }

    if (!this.repository) {
      return {
        received: true,
        verified: true,
        gateway: verification.gateway,
        status: verification.status,
      };
    }

    const lookupKey = verification.reference ?? verification.gatewayTransactionId;
    if (!lookupKey) {
      throw new BadRequestException("Le webhook ne contient ni reference ni gatewayTransactionId.");
    }

    const existing = await this.repository.findPaymentByTransactionReference(lookupKey);
    if (!existing) {
      throw new NotFoundException(`Paiement introuvable pour la référence ${lookupKey}.`);
    }

    if (existing.payment.gateway !== verification.gateway) {
      await this.auditLog.record({
        actorUserId: null,
        action: "payment.webhook_gateway_mismatch",
        entityType: "payment",
        entityId: existing.payment.id,
        before: {
          paymentGateway: existing.payment.gateway,
          paymentStatus: existing.payment.status,
        },
        after: {
          webhookGateway: verification.gateway,
          transactionReference: existing.payment.transactionReference,
          gatewayTransactionId: verification.gatewayTransactionId ?? null,
        },
      });
      throw new ConflictException(
        `Passerelle webhook incohérente (${verification.gateway} != ${existing.payment.gateway}).`,
      );
    }

    if (
      typeof verification.amountFcfa !== "number" ||
      verification.amountFcfa !== existing.payment.amountFcfa
    ) {
      await this.auditLog.record({
        actorUserId: null,
        action: "payment.webhook_amount_mismatch",
        entityType: "payment",
        entityId: existing.payment.id,
        before: {
          expectedAmountFcfa: existing.payment.amountFcfa,
          paymentStatus: existing.payment.status,
        },
        after: {
          receivedAmountFcfa: verification.amountFcfa ?? null,
          webhookGateway: verification.gateway,
          transactionReference: existing.payment.transactionReference,
          gatewayTransactionId: verification.gatewayTransactionId ?? null,
        },
      });
      throw new BadRequestException(
        "Le montant du webhook est manquant ou ne correspond pas au paiement attendu.",
      );
    }

    if (existing.payment.status !== "PENDING") {
      return {
        received: true,
        alreadyProcessed: true,
        payment: existing.payment,
        order: existing.order,
        statusLabel: ORDER_STATUS_META[existing.order.status].clientLabel,
      };
    }

    if (verification.status === "succeeded") {
      const confirmed = await this.repository.confirmPaymentAtomically({
        paymentId: existing.payment.id,
        actorUserId: null,
        note: `Webhook ${verification.gateway} confirmé (${verification.gatewayTransactionId ?? lookupKey})`,
        action: "payment.webhook_confirmed",
      });
      return {
        received: true,
        alreadyProcessed: false,
        payment: confirmed.payment,
        order: confirmed.order,
        statusLabel: ORDER_STATUS_META.ORDER_CONFIRMED.clientLabel,
      };
    }

    if (verification.status === "failed" || verification.status === "timeout") {
      const rejected = await this.repository.rejectPaymentAtomically({
        paymentId: existing.payment.id,
        actorUserId: null,
        rejectionReason:
          verification.failureReason ??
          `Échec PSP via webhook ${verification.gateway} (${verification.status})`,
        action: "payment.webhook_rejected",
      });
      return {
        received: true,
        alreadyProcessed: false,
        payment: rejected.payment,
        order: rejected.order,
        statusLabel: ORDER_STATUS_META[rejected.order.status].clientLabel,
      };
    }

    return {
      received: true,
      alreadyProcessed: false,
      payment: existing.payment,
      order: existing.order,
      statusLabel: ORDER_STATUS_META[existing.order.status].clientLabel,
    };
  }
}
