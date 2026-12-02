import { z } from "zod";

export const ORDER_STATUSES = [
  "REQUEST_RECEIVED",
  "QUOTE_READY",
  "PAYMENT_VERIFICATION",
  "ORDER_CONFIRMED",
  "RECEIVED_IN_FRANCE",
  "IN_TRANSIT",
  "ARRIVED_IN_GABON",
  "AVAILABLE",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const OrderStatusSchema = z.enum(ORDER_STATUSES);

export const PARALLEL_ORDER_STATUSES = [
  "WEIGHT_TOPUP_REQUESTED",
  "DISPUTE_OPEN",
  "CANCELLED",
  "REFUNDED",
] as const;

export type ParallelOrderStatus = (typeof PARALLEL_ORDER_STATUSES)[number];
export const ParallelOrderStatusSchema = z.enum(PARALLEL_ORDER_STATUSES);
export type AnyOrderStatus = OrderStatus | ParallelOrderStatus;
export const AnyOrderStatusSchema = z.enum([...ORDER_STATUSES, ...PARALLEL_ORDER_STATUSES]);

export interface StatusMetadata {
  code: AnyOrderStatus;
  clientLabel: string;
  internalLabel: string;
}

export const ORDER_STATUS_META: Record<AnyOrderStatus, StatusMetadata> = {
  REQUEST_RECEIVED: {
    code: "REQUEST_RECEIVED",
    clientLabel: "Demande reçue",
    internalLabel: "Demande reçue",
  },
  QUOTE_READY: {
    code: "QUOTE_READY",
    clientLabel: "Devis prêt",
    internalLabel: "Devis envoyé",
  },
  PAYMENT_VERIFICATION: {
    code: "PAYMENT_VERIFICATION",
    clientLabel: "Paiement en cours de vérification",
    internalLabel: "Devis accepté, paiement en attente de confirmation",
  },
  ORDER_CONFIRMED: {
    code: "ORDER_CONFIRMED",
    clientLabel: "Commande confirmée",
    internalLabel: "Payée, achat effectué",
  },
  RECEIVED_IN_FRANCE: {
    code: "RECEIVED_IN_FRANCE",
    clientLabel: "Reçue en France",
    internalLabel: "Réceptionnée en France, poids contrôlé",
  },
  IN_TRANSIT: {
    code: "IN_TRANSIT",
    clientLabel: "En transit",
    internalLabel: "Expédiée",
  },
  ARRIVED_IN_GABON: {
    code: "ARRIVED_IN_GABON",
    clientLabel: "Arrivée au Gabon",
    internalLabel: "Arrivée au Gabon",
  },
  AVAILABLE: {
    code: "AVAILABLE",
    clientLabel: "Disponible",
    internalLabel: "Disponible au point relais ou en rendez-vous",
  },
  OUT_FOR_DELIVERY: {
    code: "OUT_FOR_DELIVERY",
    clientLabel: "Livraison en cours",
    internalLabel: "Livraison en cours",
  },
  DELIVERED: {
    code: "DELIVERED",
    clientLabel: "Livrée",
    internalLabel: "Livrée",
  },
  WEIGHT_TOPUP_REQUESTED: {
    code: "WEIGHT_TOPUP_REQUESTED",
    clientLabel: "Complément de paiement demandé",
    internalLabel: "Écart de poids > 10 %, complément attendu avant expédition",
  },
  DISPUTE_OPEN: {
    code: "DISPUTE_OPEN",
    clientLabel: "Litige ouvert",
    internalLabel: "Litige ouvert en cours de qualification",
  },
  CANCELLED: {
    code: "CANCELLED",
    clientLabel: "Annulée",
    internalLabel: "Annulée",
  },
  REFUNDED: {
    code: "REFUNDED",
    clientLabel: "Remboursée",
    internalLabel: "Remboursée",
  },
};

export const USER_ROLES = ["client", "operator_fr", "operator_ga", "admin"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const UserRoleSchema = z.enum(USER_ROLES);

export const ALLOWED_TRANSITIONS: Record<AnyOrderStatus, readonly AnyOrderStatus[]> = {
  REQUEST_RECEIVED: ["QUOTE_READY", "CANCELLED"],
  QUOTE_READY: ["PAYMENT_VERIFICATION", "CANCELLED"],
  PAYMENT_VERIFICATION: ["ORDER_CONFIRMED", "QUOTE_READY", "CANCELLED"],
  ORDER_CONFIRMED: ["RECEIVED_IN_FRANCE", "CANCELLED", "REFUNDED"],
  RECEIVED_IN_FRANCE: ["IN_TRANSIT", "WEIGHT_TOPUP_REQUESTED", "DISPUTE_OPEN"],
  WEIGHT_TOPUP_REQUESTED: ["IN_TRANSIT", "CANCELLED", "REFUNDED"],
  IN_TRANSIT: ["ARRIVED_IN_GABON", "DISPUTE_OPEN"],
  ARRIVED_IN_GABON: ["AVAILABLE", "OUT_FOR_DELIVERY", "DISPUTE_OPEN"],
  AVAILABLE: ["DELIVERED", "OUT_FOR_DELIVERY", "DISPUTE_OPEN"],
  OUT_FOR_DELIVERY: ["DELIVERED", "AVAILABLE", "DISPUTE_OPEN"],
  DELIVERED: ["DISPUTE_OPEN"],
  DISPUTE_OPEN: ["IN_TRANSIT", "AVAILABLE", "DELIVERED", "REFUNDED", "CANCELLED"],
  CANCELLED: ["REFUNDED"],
  REFUNDED: [],
};

export function canTransitionOrderStatus(
  from: AnyOrderStatus,
  to: AnyOrderStatus,
  role: UserRole = "admin",
): boolean {
  if (!ALLOWED_TRANSITIONS[from]?.includes(to)) {
    return false;
  }
  if (role === "client") {
    return (from === "QUOTE_READY" && to === "PAYMENT_VERIFICATION") || to === "DISPUTE_OPEN";
  }
  if (role === "operator_fr") {
    return to === "RECEIVED_IN_FRANCE" || to === "WEIGHT_TOPUP_REQUESTED" || to === "IN_TRANSIT";
  }
  if (role === "operator_ga") {
    return (
      to === "ARRIVED_IN_GABON" ||
      to === "AVAILABLE" ||
      to === "OUT_FOR_DELIVERY" ||
      to === "DELIVERED"
    );
  }
  return true;
}

export const canTransition = canTransitionOrderStatus;

export const QUOTE_STATUSES = [
  "PENDING_VALIDATION",
  "SENT",
  "ACCEPTED",
  "EXPIRED",
  "REFUSED",
] as const;

export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const QuoteStatusSchema = z.enum(QUOTE_STATUSES);

export interface QuoteStatusMetadata {
  code: QuoteStatus;
  label: string;
}

export const QUOTE_STATUS_META: Record<QuoteStatus, QuoteStatusMetadata> = {
  PENDING_VALIDATION: {
    code: "PENDING_VALIDATION",
    label: "En attente de validation",
  },
  SENT: {
    code: "SENT",
    label: "Envoyé",
  },
  ACCEPTED: {
    code: "ACCEPTED",
    label: "Accepté",
  },
  EXPIRED: {
    code: "EXPIRED",
    label: "Expiré",
  },
  REFUSED: {
    code: "REFUSED",
    label: "Refusé",
  },
};
