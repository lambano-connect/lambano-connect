import {
  type AnyOrderStatus,
  ORDER_STATUSES,
  PARALLEL_ORDER_STATUSES,
  type ReceptionMode,
} from "@lambano/shared";
import { z } from "zod";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";
import type { TokenStorageAdapter } from "./secure-storage";

const MobileOrderStatusSchema = z.enum([...ORDER_STATUSES, ...PARALLEL_ORDER_STATUSES]);

export const OrderSummarySchema = z.object({
  id: z.string().min(1),
  orderNumber: z.string().min(1),
  status: MobileOrderStatusSchema,
  totalFcfa: z.number().nullable().optional(),
  receptionMode: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

export const OrderStatusHistoryEntrySchema = z
  .object({
    id: z.string().min(1).optional(),
    orderId: z.string().min(1).optional(),
    status: MobileOrderStatusSchema.optional(),
    fromStatus: MobileOrderStatusSchema.nullable().optional(),
    toStatus: MobileOrderStatusSchema.optional(),
    changedByUserId: z.string().min(1).nullable().optional(),
    note: z.string().nullable().optional(),
    createdAt: z.string().nullable().optional(),
  })
  .superRefine((entry, ctx) => {
    if (!entry.toStatus && !entry.status) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Le statut de l'historique (toStatus ou status) est requis.",
        path: ["toStatus"],
      });
    }
  })
  .transform((entry) => {
    const status = entry.toStatus ?? entry.status;
    if (!status) {
      throw new Error("Missing status in OrderStatusHistoryEntry");
    }
    return {
      id: entry.id,
      status,
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus ?? status,
      note: entry.note ?? null,
      createdAt: entry.createdAt ?? null,
    };
  });

const OrderDetailPaymentSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
  amountFcfa: z.number().nullable().optional(),
  method: z.string().nullable().optional(),
});

export const OrderDetailSchema = z.object({
  order: OrderSummarySchema.extend({
    userId: z.string().min(1).optional(),
    recipientName: z.string().nullable().optional(),
    recipientPhone: z.string().nullable().optional(),
  }),
  statusMeta: z
    .object({
      code: MobileOrderStatusSchema,
      clientLabel: z.string(),
      internalLabel: z.string(),
    })
    .optional(),
  payments: z.array(OrderDetailPaymentSchema).optional(),
  statusHistory: z.array(OrderStatusHistoryEntrySchema).optional(),
});

export const ClientNotificationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  message: z.string().min(1),
  read: z.boolean().optional(),
  orderId: z.string().nullable().optional(),
  createdAt: z.string().nullable().optional(),
});

const ClientOrdersPayloadSchema = z.union([
  z.array(OrderSummarySchema),
  z.object({
    orders: z.array(OrderSummarySchema),
  }),
]);

const ClientNotificationsPayloadSchema = z.union([
  z.array(ClientNotificationSchema),
  z.object({
    notifications: z.array(ClientNotificationSchema),
  }),
]);

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: AnyOrderStatus;
  totalFcfa?: number | null;
  receptionMode?: ReceptionMode | string | null;
  createdAt?: string | null;
}

export interface OrderStatusHistoryEntry {
  id?: string;
  status: AnyOrderStatus;
  fromStatus?: AnyOrderStatus | null;
  toStatus?: AnyOrderStatus;
  note?: string | null;
  createdAt?: string | null;
}

export interface OrderDetailPayload {
  order: OrderSummary & {
    userId?: string;
    recipientName?: string | null;
    recipientPhone?: string | null;
  };
  statusMeta?: {
    code: AnyOrderStatus;
    clientLabel: string;
    internalLabel: string;
  };
  payments?: Array<{
    id: string;
    status: string;
    amountFcfa?: number | null;
    method?: string | null;
  }>;
  statusHistory?: OrderStatusHistoryEntry[];
}

export interface ClientNotificationItem {
  id: string;
  title: string;
  message: string;
  read?: boolean;
  orderId?: string | null;
  createdAt?: string | null;
}

export interface OrdersClientDeps {
  fetchImpl?: typeof fetch;
  storage?: TokenStorageAdapter;
  token?: string | null;
  baseUrl?: string;
  slowThresholdMs?: number;
  timeoutMs?: number;
  onSlowConnection?: (isSlow: boolean) => void;
}

export interface ClientOrdersResult {
  orders: OrderSummary[];
  endpointPending: boolean;
  unauthenticated?: boolean;
}

export interface ClientNotificationsResult {
  notifications: ClientNotificationItem[];
  endpointPending: boolean;
  unauthenticated?: boolean;
}

export interface OrderByIdResult {
  detail: OrderDetailPayload | null;
  notFound: boolean;
  error: string | null;
}

export async function fetchClientOrders(deps: OrdersClientDeps = {}): Promise<ClientOrdersResult> {
  const { response } = await apiFetchRaw("/orders", {
    method: "GET",
    token: deps.token,
    includeAuth: true,
    baseUrl: deps.baseUrl,
    fetchImpl: deps.fetchImpl,
    storage: deps.storage,
    slowThresholdMs: deps.slowThresholdMs,
    timeoutMs: deps.timeoutMs,
    onSlowConnection: deps.onSlowConnection,
  });

  if (response.status === 404) {
    // Endpoint liste non encore déployé côté API (Sprint 2) : état vide honnête sans fausses commandes
    return { orders: [], endpointPending: true };
  }

  if (response.status === 401 || response.status === 403) {
    return { orders: [], endpointPending: false, unauthenticated: true };
  }

  if (!response.ok) {
    throw new ApiHttpError(
      `Impossible de charger tes commandes pour le moment (code ${response.status}).`,
      { status: response.status },
    );
  }

  const payload = await parseJsonSafely<unknown>(response);
  const parsed = ClientOrdersPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiHttpError("Réponse des commandes invalide. Réessaie dans un instant.", {
      status: response.status,
    });
  }

  const orders = Array.isArray(parsed.data) ? parsed.data : parsed.data.orders;
  return { orders, endpointPending: false };
}

export async function fetchOrderById(
  orderId: string,
  deps: OrdersClientDeps = {},
): Promise<OrderByIdResult> {
  const trimmed = orderId.trim();
  if (!trimmed) {
    return {
      detail: null,
      notFound: true,
      error: "Indique un identifiant de commande valide.",
    };
  }

  try {
    const { response } = await apiFetchRaw(`/orders/${encodeURIComponent(trimmed)}`, {
      method: "GET",
      token: deps.token,
      includeAuth: true,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      storage: deps.storage,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    if (response.status === 404) {
      return {
        detail: null,
        notFound: true,
        error: "Aucune commande trouvée avec cet identifiant.",
      };
    }

    if (response.status === 401 || response.status === 403) {
      return {
        detail: null,
        notFound: false,
        error: "Connecte-toi avec le compte associé pour consulter cette commande.",
      };
    }

    if (!response.ok) {
      return {
        detail: null,
        notFound: false,
        error: `Impossible de charger le suivi de la commande (code ${response.status}).`,
      };
    }

    const payload = await parseJsonSafely<unknown>(response);
    const parsed = OrderDetailSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        detail: null,
        notFound: false,
        error: "Réponse de commande inattendue.",
      };
    }

    return {
      detail: parsed.data,
      notFound: false,
      error: null,
    };
  } catch (error) {
    return {
      detail: null,
      notFound: false,
      error:
        error instanceof ApiHttpError
          ? error.message
          : "Impossible de charger cette commande pour le moment.",
    };
  }
}

export async function fetchNotifications(
  deps: OrdersClientDeps = {},
): Promise<ClientNotificationsResult> {
  const { response } = await apiFetchRaw("/notifications", {
    method: "GET",
    token: deps.token,
    includeAuth: true,
    baseUrl: deps.baseUrl,
    fetchImpl: deps.fetchImpl,
    storage: deps.storage,
    slowThresholdMs: deps.slowThresholdMs,
    timeoutMs: deps.timeoutMs,
    onSlowConnection: deps.onSlowConnection,
  });

  if (response.status === 404) {
    return { notifications: [], endpointPending: true };
  }

  if (response.status === 401 || response.status === 403) {
    return { notifications: [], endpointPending: false, unauthenticated: true };
  }

  if (!response.ok) {
    throw new ApiHttpError(
      `Impossible de charger tes notifications pour le moment (code ${response.status}).`,
      { status: response.status },
    );
  }

  const payload = await parseJsonSafely<unknown>(response);
  const parsed = ClientNotificationsPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiHttpError("Réponse des notifications invalide. Réessaie dans un instant.", {
      status: response.status,
    });
  }

  const notifications = Array.isArray(parsed.data) ? parsed.data : parsed.data.notifications;
  return { notifications, endpointPending: false };
}
