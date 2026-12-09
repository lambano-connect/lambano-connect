import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import type { AuthenticatedUser } from "../auth/decorators.js";
import { resolveWeightAnomalyConfig } from "./orders.config.js";
import { InMemoryOrdersRepository } from "./orders.repository.js";
import { OrderService } from "./orders.service.js";

const clientOwner: AuthenticatedUser = {
  id: "usr_client_1",
  email: "grace@example.com",
  name: "Grace Mba",
  role: "client",
};

const otherClient: AuthenticatedUser = {
  id: "usr_client_2",
  email: "autre@example.com",
  name: "Autre Client",
  role: "client",
};

const operatorFr: AuthenticatedUser = {
  id: "usr_op_fr",
  email: "op@lambano.ga",
  name: "Opérateur France",
  role: "operator_fr",
};

describe("OrderService tracking & audit anomalie poids (#17)", () => {
  it("uses safe category defaults when a configured weight interval is reversed", () => {
    const config = resolveWeightAnomalyConfig({
      WEIGHT_BOUNDS_STANDARD_MIN_G: "5001",
    } as NodeJS.ProcessEnv);
    expect(config.categoryBounds.STANDARD).toEqual({ minGrams: 100, maxGrams: 5000 });
  });

  it("applique la propriété client sur getOrderTracking et scrubbe toute PII de la chronologie", async () => {
    const repo = new InMemoryOrdersRepository();
    const service = new OrderService(repo, resolveWeightAnomalyConfig({}));

    const now = new Date("2026-12-03T08:00:00.000Z");
    repo.seedOrder({
      id: "ord_1",
      orderNumber: "LAM-2026-0001",
      userId: clientOwner.id,
      serviceType: "SHOP",
      status: "IN_TRANSIT",
      parallelStatus: null,
      estimatedWeightGrams: 900,
      actualWeightGrams: 950,
      createdAt: now,
      updatedAt: now,
    });
    repo.seedStatusHistory({
      id: "hist_1",
      orderId: "ord_1",
      fromStatus: "RECEIVED_IN_FRANCE",
      toStatus: "IN_TRANSIT",
      note: "Colis contrôlé pour grace@example.com (+241062001122)",
      createdAt: now,
    });

    const ownTracking = await service.getOrderTracking(clientOwner, {
      orderNumber: "LAM-2026-0001",
    });
    expect(ownTracking.card.cardType).toBe("order_tracking_card");
    expect(ownTracking.card.currentStatus).toBe("IN_TRANSIT");
    expect(ownTracking.card.stepIndex).toBe(6);
    expect(ownTracking.timeline[0]?.note).toBeNull();

    await expect(
      service.getOrderTracking(otherClient, { orderNumber: "LAM-2026-0001" }),
    ).rejects.toThrow(ForbiddenException);

    const operatorTracking = await service.getOrderTracking(operatorFr, {
      orderNumber: "LAM-2026-0001",
    });
    expect(operatorTracking.card.orderNumber).toBe("LAM-2026-0001");

    await expect(
      service.getOrderTracking(clientOwner, { orderNumber: "LAM-2026-9999" }),
    ).rejects.toThrow(NotFoundException);
  });

  it("détecte les anomalies de poids par rapport aux bornes configurables et au seuil de 10 %", async () => {
    const repo = new InMemoryOrdersRepository();
    const service = new OrderService(repo, resolveWeightAnomalyConfig({}));

    const now = new Date("2026-12-03T08:00:00.000Z");
    repo.seedOrder({
      id: "ord_2",
      orderNumber: "LAM-2026-0042",
      userId: clientOwner.id,
      serviceType: "SHOP",
      status: "RECEIVED_IN_FRANCE",
      parallelStatus: null,
      estimatedWeightGrams: 1000,
      actualWeightGrams: null,
      createdAt: now,
      updatedAt: now,
    });
    repo.seedShipment({
      id: "ship_2",
      orderId: "ord_2",
      declaredWeightGrams: 1000,
      verifiedWeightGrams: 1350,
    });

    const anomaly = await service.auditOrderAnomaly({
      orderNumber: "LAM-2026-0042",
      declaredWeightGrams: 1000,
      category: "STANDARD",
    });
    expect(anomaly.cardType).toBe("weight_anomaly_alert_card");
    expect(anomaly.recommendationFr).toContain("Anomalie de poids détectée");
    expect(anomaly.recommendationFr).toContain("WEIGHT_TOPUP_REQUESTED");

    repo.seedOrder({
      id: "ord_3",
      orderNumber: "LAM-2026-0043",
      userId: clientOwner.id,
      serviceType: "SHOP",
      status: "RECEIVED_IN_FRANCE",
      parallelStatus: null,
      estimatedWeightGrams: 1000,
      actualWeightGrams: null,
      createdAt: now,
      updatedAt: now,
    });
    repo.seedShipment({
      id: "ship_3",
      orderId: "ord_3",
      declaredWeightGrams: 1000,
      verifiedWeightGrams: 1104,
    });
    const measuredAnomaly = await service.auditOrderAnomaly({
      orderNumber: "LAM-2026-0043",
      declaredWeightGrams: 1000,
      category: "STANDARD",
    });
    expect(measuredAnomaly.recommendationFr).toContain("Anomalie de poids détectée");
    expect(measuredAnomaly.recommendationFr).toContain("10 % au poids estimé");

    repo.seedOrder({
      id: "ord_4",
      orderNumber: "LAM-2026-0044",
      userId: clientOwner.id,
      serviceType: "SHOP",
      status: "RECEIVED_IN_FRANCE",
      parallelStatus: null,
      estimatedWeightGrams: 1000,
      actualWeightGrams: null,
      createdAt: now,
      updatedAt: now,
    });
    repo.seedShipment({
      id: "ship_4",
      orderId: "ord_4",
      declaredWeightGrams: 1000,
      verifiedWeightGrams: 1100,
    });
    const thresholdAnomaly = await service.auditOrderAnomaly({
      orderNumber: "LAM-2026-0044",
      declaredWeightGrams: 1000,
      category: "STANDARD",
    });
    expect(thresholdAnomaly.recommendationFr).toContain("conforme");

    const okCard = await service.auditOrderAnomaly({
      orderNumber: "LAM-2026-0099",
      declaredWeightGrams: 450,
      category: "STANDARD",
    });
    expect(okCard.recommendationFr).toContain("conforme");
  });
});
