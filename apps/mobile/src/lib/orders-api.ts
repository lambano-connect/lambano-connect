import { type AnyOrderStatus, type ReceptionMode } from "@lambano/shared";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";
import type { TokenStorageAdapter } from "./secure-storage";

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

  const payload = await parseJsonSafely<{ orders?: OrderSummary[] } | OrderSummary[]>(response);
  const orders = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.orders)
      ? payload.orders
      : [];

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

    const payload = await parseJsonSafely<OrderDetailPayload>(response);
    if (!payload?.order) {
      return {
        detail: null,
        notFound: false,
        error: "Réponse de commande inattendue.",
      };
    }

    return {
      detail: payload,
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

  const payload = await parseJsonSafely<
    { notifications?: ClientNotificationItem[] } | ClientNotificationItem[]
  >(response);
  const notifications = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.notifications)
      ? payload.notifications
      : [];

  return { notifications, endpointPending: false };
}
