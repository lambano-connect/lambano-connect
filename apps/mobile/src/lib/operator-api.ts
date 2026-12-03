import {
  type AnyOrderStatus,
  ORDER_STATUSES,
  PARALLEL_ORDER_STATUSES,
  USER_ROLES,
  type UserRole,
} from "@lambano/shared";
import { z } from "zod";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";
import type { TokenStorageAdapter } from "./secure-storage";

const MobileOrderStatusSchema = z.enum([...ORDER_STATUSES, ...PARALLEL_ORDER_STATUSES]);
const MobileUserRoleSchema = z.enum(USER_ROLES);

export const OperatorParcelSchema = z.object({
  id: z.string().min(1),
  orderNumber: z.string().min(1),
  clientName: z.string().nullable().optional(),
  status: MobileOrderStatusSchema,
  weightGrams: z.number().nullable().optional(),
  receptionMode: z.string().nullable().optional(),
});

export const OperatorParcelsResponseSchema = z.object({
  ok: z.boolean().optional(),
  scope: MobileUserRoleSchema.optional(),
  allowedActions: z.array(z.string()).optional(),
  parcels: z.array(OperatorParcelSchema),
});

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

  const payload = await parseJsonSafely<unknown>(response);
  const parsed = OperatorParcelsResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiHttpError("Réponse des colis opérateur invalide. Réessaie dans un instant.", {
      status: response.status,
    });
  }

  return {
    ok: parsed.data.ok ?? true,
    scope: parsed.data.scope ?? "operator_fr",
    allowedActions: parsed.data.allowedActions ?? [],
    parcels: parsed.data.parcels,
  };
}
