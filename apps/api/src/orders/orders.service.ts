import {
  type AuditOrderAnomalyToolInput,
  AuditOrderAnomalyToolInputSchema,
  type GetOrderTrackingToolInput,
  GetOrderTrackingToolInputSchema,
  LAMBANO_MCP_TOOLS,
  ORDER_STATUSES,
  type OrderStatus,
  OrderTrackingUiCardSchema,
  WeightAnomalyAlertCardSchema,
} from "@lambano/shared";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { type McpContext, Tool } from "@nestjs/mcp";
import { type AuthenticatedUser, Roles } from "../auth/decorators.js";
import {
  McpAuditOrderAnomalyInputSchema,
  McpGetOrderTrackingInputSchema,
  McpGetOrderTrackingOutputSchema,
  McpWeightAnomalyAlertCardSchema,
} from "../mcp/mcp-tool-schemas.js";
import { type OrdersRepository } from "./orders.repository.js";
import {
  ORDERS_REPOSITORY_TOKEN,
  type OrderStatusHistorySummary,
  type OrderTrackingResult,
  WEIGHT_ANOMALY_CONFIG_TOKEN,
  type WeightAnomalyAlertCard,
  type WeightAnomalyConfig,
} from "./orders.types.js";

function resolveMainStatus(
  status: string,
  history: OrderStatusHistorySummary[],
): { mainStatus: OrderStatus; stepIndex: number } {
  const directIdx = (ORDER_STATUSES as readonly string[]).indexOf(status);
  if (directIdx >= 0) {
    return {
      mainStatus: ORDER_STATUSES[directIdx] as OrderStatus,
      stepIndex: directIdx + 1,
    };
  }

  for (let i = history.length - 1; i >= 0; i -= 1) {
    const entry = history[i];
    if (!entry) continue;
    const toIdx = (ORDER_STATUSES as readonly string[]).indexOf(entry.toStatus);
    if (toIdx >= 0) {
      return {
        mainStatus: ORDER_STATUSES[toIdx] as OrderStatus,
        stepIndex: toIdx + 1,
      };
    }
    if (entry.fromStatus) {
      const fromIdx = (ORDER_STATUSES as readonly string[]).indexOf(entry.fromStatus);
      if (fromIdx >= 0) {
        return {
          mainStatus: ORDER_STATUSES[fromIdx] as OrderStatus,
          stepIndex: fromIdx + 1,
        };
      }
    }
  }

  return {
    mainStatus: "REQUEST_RECEIVED",
    stepIndex: 1,
  };
}

@Injectable()
export class OrderService {
  constructor(
    @Inject(ORDERS_REPOSITORY_TOKEN)
    private readonly repository: OrdersRepository,
    @Inject(WEIGHT_ANOMALY_CONFIG_TOKEN)
    private readonly anomalyConfig: WeightAnomalyConfig,
  ) {}

  async getOrderTracking(
    actor: AuthenticatedUser,
    rawInput: GetOrderTrackingToolInput,
  ): Promise<OrderTrackingResult> {
    const parsedInput = GetOrderTrackingToolInputSchema.safeParse(rawInput);
    if (!parsedInput.success) {
      const issue = parsedInput.error.issues[0]?.message ?? "Numéro de commande invalide.";
      throw new BadRequestException(issue);
    }

    const order = await this.repository.findByOrderNumber(parsedInput.data.orderNumber);
    if (!order) {
      throw new NotFoundException("Commande introuvable.");
    }

    if (actor.role === "client" && order.userId !== actor.id) {
      throw new ForbiddenException("Tu n'as pas accès au suivi de cette commande.");
    }

    const history = await this.repository.listStatusHistory(order.id);
    const { mainStatus, stepIndex } = resolveMainStatus(order.status, history);

    const card = OrderTrackingUiCardSchema.parse({
      cardType: "order_tracking_card",
      orderNumber: order.orderNumber,
      currentStatus: mainStatus,
      stepIndex,
      updatedAt: order.updatedAt.toISOString(),
    });

    const timeline = history.map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      note: null,
      createdAt: entry.createdAt.toISOString(),
    }));

    return {
      card,
      parallelStatus: order.parallelStatus,
      timeline,
    };
  }

  async auditOrderAnomaly(rawInput: AuditOrderAnomalyToolInput): Promise<WeightAnomalyAlertCard> {
    const parsedInput = AuditOrderAnomalyToolInputSchema.safeParse(rawInput);
    if (!parsedInput.success) {
      const issue = parsedInput.error.issues[0]?.message ?? "Paramètres d'audit invalides.";
      throw new BadRequestException(issue);
    }

    const { orderNumber, declaredWeightGrams, category } = parsedInput.data;
    const bounds = this.anomalyConfig.categoryBounds[category];
    const order = await this.repository.findByOrderNumber(orderNumber);
    const shipment = order ? await this.repository.getLatestShipment(order.id) : null;

    const baselineGrams =
      shipment?.verifiedWeightGrams ?? order?.actualWeightGrams ?? order?.estimatedWeightGrams;
    const thresholdPercent = this.anomalyConfig.varianceThresholdPercent;

    let deltaPercent: number | null = null;
    let rawDeltaPercent: number | null = null;
    if (typeof baselineGrams === "number" && baselineGrams > 0) {
      rawDeltaPercent = (Math.abs(declaredWeightGrams - baselineGrams) / baselineGrams) * 100;
      deltaPercent = Math.round(rawDeltaPercent);
    }

    const outOfCategoryBounds =
      declaredWeightGrams < bounds.minGrams || declaredWeightGrams > bounds.maxGrams;
    const exceedsThreshold = rawDeltaPercent !== null && rawDeltaPercent > thresholdPercent;
    const estimatedWeightGrams = order?.estimatedWeightGrams;
    const verifiedWeightGrams = shipment?.verifiedWeightGrams ?? order?.actualWeightGrams;
    const verifiedWeightExceedsEstimate =
      typeof estimatedWeightGrams === "number" &&
      estimatedWeightGrams > 0 &&
      typeof verifiedWeightGrams === "number" &&
      verifiedWeightGrams > estimatedWeightGrams &&
      ((verifiedWeightGrams - estimatedWeightGrams) / estimatedWeightGrams) * 100 >
        thresholdPercent;
    const hasAnomaly = outOfCategoryBounds || exceedsThreshold || verifiedWeightExceedsEstimate;

    let recommendationFr: string;
    if (hasAnomaly) {
      const detailParts: string[] = [];
      if (outOfCategoryBounds) {
        detailParts.push(`hors bornes ${category} (${bounds.minGrams}–${bounds.maxGrams} g)`);
      }
      if (exceedsThreshold && baselineGrams !== undefined && deltaPercent !== null) {
        detailParts.push(
          `écart de ${deltaPercent} % par rapport à la référence (${baselineGrams} g, seuil ${thresholdPercent} %)`,
        );
      }
      if (verifiedWeightExceedsEstimate && estimatedWeightGrams && verifiedWeightGrams) {
        const measuredDeltaPercent = Math.round(
          ((verifiedWeightGrams - estimatedWeightGrams) / estimatedWeightGrams) * 100,
        );
        detailParts.push(
          `poids vérifié supérieur de ${measuredDeltaPercent} % au poids estimé (${estimatedWeightGrams} g → ${verifiedWeightGrams} g)`,
        );
      }
      recommendationFr = `Anomalie de poids détectée (${detailParts.join(" ; ")}). Contrôler la pesée France (A2/O1) et déclencher WEIGHT_TOPUP_REQUESTED si l'écart dépasse ${thresholdPercent} %.`;
    } else {
      recommendationFr = `Poids déclaré (${declaredWeightGrams} g) conforme aux bornes ${category} (${bounds.minGrams}–${bounds.maxGrams} g). Aucun complément requis.`;
    }

    return WeightAnomalyAlertCardSchema.parse({
      cardType: "weight_anomaly_alert_card",
      orderNumber,
      declaredWeightGrams,
      expectedMinWeightGrams: bounds.minGrams,
      expectedMaxWeightGrams: bounds.maxGrams,
      recommendationFr,
    });
  }

  @Tool({
    name: LAMBANO_MCP_TOOLS.get_order_tracking.name,
    description: LAMBANO_MCP_TOOLS.get_order_tracking.descriptionFr,
    inputSchema: McpGetOrderTrackingInputSchema,
    outputSchema: McpGetOrderTrackingOutputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
  })
  async getOrderTrackingTool(input: GetOrderTrackingToolInput, ctx: McpContext) {
    const actor = ctx.request?.authUser as AuthenticatedUser | undefined;
    if (!actor) {
      throw new UnauthorizedException("Authentification requise.");
    }
    return this.getOrderTracking(actor, input);
  }

  @Roles("operator_fr", "operator_ga", "admin")
  @Tool({
    name: LAMBANO_MCP_TOOLS.audit_order_anomaly.name,
    description: LAMBANO_MCP_TOOLS.audit_order_anomaly.descriptionFr,
    inputSchema: McpAuditOrderAnomalyInputSchema,
    outputSchema: McpWeightAnomalyAlertCardSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
  })
  async auditOrderAnomalyTool(input: AuditOrderAnomalyToolInput, ctx: McpContext) {
    const actor = ctx.request?.authUser as AuthenticatedUser | undefined;
    if (!actor) {
      throw new UnauthorizedException("Authentification requise.");
    }
    if (!["operator_fr", "operator_ga", "admin"].includes(actor.role)) {
      throw new ForbiddenException("Accès refusé pour ce rôle.");
    }
    return this.auditOrderAnomaly(input);
  }
}
