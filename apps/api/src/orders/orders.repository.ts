import type { AnyOrderStatus } from "@lambano/shared";
import { asc, desc, eq } from "drizzle-orm";
import type { Database } from "../db/index.js";
import { orderStatusHistory, orders, shipments } from "../db/schema.js";
import type {
  OrderStatusHistorySummary,
  OrderSummaryRecord,
  ShipmentWeightSummary,
} from "./orders.types.js";

export interface OrdersRepository {
  findByOrderNumber(orderNumber: string): Promise<OrderSummaryRecord | null>;
  listStatusHistory(orderId: string): Promise<OrderStatusHistorySummary[]>;
  getLatestShipment(orderId: string): Promise<ShipmentWeightSummary | null>;
}

export class DrizzleOrdersRepository implements OrdersRepository {
  constructor(private readonly db: Database) {}

  async findByOrderNumber(orderNumber: string): Promise<OrderSummaryRecord | null> {
    const rows = await this.db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        userId: orders.userId,
        serviceType: orders.serviceType,
        status: orders.status,
        parallelStatus: orders.parallelStatus,
        estimatedWeightGrams: orders.estimatedWeightGrams,
        actualWeightGrams: orders.actualWeightGrams,
        updatedAt: orders.updatedAt,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      ...row,
      status: row.status as AnyOrderStatus,
    };
  }

  async listStatusHistory(orderId: string): Promise<OrderStatusHistorySummary[]> {
    return this.db
      .select({
        id: orderStatusHistory.id,
        orderId: orderStatusHistory.orderId,
        fromStatus: orderStatusHistory.fromStatus,
        toStatus: orderStatusHistory.toStatus,
        note: orderStatusHistory.note,
        createdAt: orderStatusHistory.createdAt,
      })
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(asc(orderStatusHistory.createdAt));
  }

  async getLatestShipment(orderId: string): Promise<ShipmentWeightSummary | null> {
    const rows = await this.db
      .select({
        id: shipments.id,
        orderId: shipments.orderId,
        declaredWeightGrams: shipments.declaredWeightGrams,
        verifiedWeightGrams: shipments.verifiedWeightGrams,
      })
      .from(shipments)
      .where(eq(shipments.orderId, orderId))
      .orderBy(desc(shipments.createdAt))
      .limit(1);

    return rows[0] ?? null;
  }
}

export class InMemoryOrdersRepository implements OrdersRepository {
  private readonly ordersByNumber = new Map<string, OrderSummaryRecord>();
  private readonly historyByOrderId = new Map<string, OrderStatusHistorySummary[]>();
  private readonly shipmentsByOrderId = new Map<string, ShipmentWeightSummary>();

  clear(): void {
    this.ordersByNumber.clear();
    this.historyByOrderId.clear();
    this.shipmentsByOrderId.clear();
  }

  seedOrder(order: OrderSummaryRecord): void {
    this.ordersByNumber.set(order.orderNumber, order);
  }

  seedStatusHistory(entry: OrderStatusHistorySummary): void {
    const existing = this.historyByOrderId.get(entry.orderId) ?? [];
    existing.push(entry);
    existing.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    this.historyByOrderId.set(entry.orderId, existing);
  }

  seedShipment(shipment: ShipmentWeightSummary): void {
    this.shipmentsByOrderId.set(shipment.orderId, shipment);
  }

  async findByOrderNumber(orderNumber: string): Promise<OrderSummaryRecord | null> {
    return this.ordersByNumber.get(orderNumber) ?? null;
  }

  async listStatusHistory(orderId: string): Promise<OrderStatusHistorySummary[]> {
    return [...(this.historyByOrderId.get(orderId) ?? [])];
  }

  async getLatestShipment(orderId: string): Promise<ShipmentWeightSummary | null> {
    return this.shipmentsByOrderId.get(orderId) ?? null;
  }
}
