import type { AiUiCardPayload, AnyOrderStatus, ParcelCategory } from "@lambano/shared";

export type OrderTrackingUiCard = Extract<AiUiCardPayload, { cardType: "order_tracking_card" }>;
export type WeightAnomalyAlertCard = Extract<
  AiUiCardPayload,
  { cardType: "weight_anomaly_alert_card" }
>;

export const ORDERS_REPOSITORY_TOKEN = Symbol("LAMBANO_ORDERS_REPOSITORY");
export const WEIGHT_ANOMALY_CONFIG_TOKEN = Symbol("LAMBANO_WEIGHT_ANOMALY_CONFIG");

export interface OrderSummaryRecord {
  id: string;
  orderNumber: string;
  userId: string;
  serviceType: string;
  status: AnyOrderStatus;
  parallelStatus: string | null;
  estimatedWeightGrams: number | null;
  actualWeightGrams: number | null;
  updatedAt: Date;
  createdAt: Date;
}

export interface OrderStatusHistorySummary {
  id: string;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: Date;
}

export interface ShipmentWeightSummary {
  id: string;
  orderId: string;
  declaredWeightGrams: number | null;
  verifiedWeightGrams: number | null;
}

export interface WeightAnomalyBounds {
  minGrams: number;
  maxGrams: number;
}

export interface WeightAnomalyConfig {
  categoryBounds: Record<ParcelCategory, WeightAnomalyBounds>;
  varianceThresholdPercent: number;
}

export interface OrderTrackingTimelineEntry {
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
}

export interface OrderTrackingResult {
  card: OrderTrackingUiCard;
  parallelStatus: string | null;
  timeline: OrderTrackingTimelineEntry[];
}

export type OrderAnomalyAuditResult = WeightAnomalyAlertCard;
