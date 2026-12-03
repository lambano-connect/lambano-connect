import { type AnyOrderStatus, type UserRole, UserRoleSchema } from "@lambano/shared";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";
import type { TokenStorageAdapter } from "./secure-storage";

export interface OperatorParcel {
  id: string;
  orderNumber: string;
  clientName?: string | null;
  status: AnyOrderStatus;
  weightGrams?: number | null;
  receptionMode?: string | null;
}

export interface OperatorParcelsResponse {
  ok: boolean;
  scope: UserRole;
  allowedActions: string[];
  parcels: OperatorParcel[];
}

export interface OperatorClientDeps {
  fetchImpl?: typeof fetch;
  storage?: TokenStorageAdapter;
  token?: string | null;
  baseUrl?: string;
  slowThresholdMs?: number;
  timeoutMs?: number;
  onSlowConnection?: (isSlow: boolean) => void;
}

export const OPERATOR_ACTION_LABELS: Record<string, string> = {
  receive_france: "Réception France",
  weigh_parcel: "Peser le colis",
  ship_transit: "Expédier en transit",
  receive_gabon: "Réception Gabon",
  mark_available: "Marquer disponible",
  deliver_parcel: "Confirmer livraison",
};

export async function fetchOperatorParcels(
  deps: OperatorClientDeps = {},
): Promise<OperatorParcelsResponse> {
  const { response } = await apiFetchRaw("/operator/parcels", {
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

  if (response.status === 401) {
    throw new ApiHttpError("Ta session opérateur a expiré. Reconnecte-toi.", {
      status: 401,
      code: "UNAUTHORIZED",
    });
  }

  if (response.status === 403) {
    throw new ApiHttpError("Ce compte n'a pas accès à l'espace opérateur.", {
      status: 403,
      code: "FORBIDDEN",
    });
  }

  if (!response.ok) {
    throw new ApiHttpError(`Impossible de charger la liste des colis (code ${response.status}).`, {
      status: response.status,
    });
  }

  const payload = await parseJsonSafely<{
    ok?: boolean;
    scope?: string;
    allowedActions?: unknown;
    parcels?: unknown;
  }>(response);

  const parsedScope = UserRoleSchema.safeParse(payload?.scope);
  const scope: UserRole = parsedScope.success ? parsedScope.data : "operator_fr";
  const allowedActions = Array.isArray(payload?.allowedActions)
    ? payload.allowedActions.filter((entry): entry is string => typeof entry === "string")
    : [];
  const parcels = Array.isArray(payload?.parcels) ? (payload.parcels as OperatorParcel[]) : [];

  return {
    ok: Boolean(payload?.ok ?? true),
    scope,
    allowedActions,
    parcels,
  };
}
