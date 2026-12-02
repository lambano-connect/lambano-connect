import { z } from "zod";
import {
  CatalogProductSchema,
  MarketplaceSourceSchema,
  ORDER_NUMBER_REGEX,
  ParcelCategorySchema,
  ReceptionModeSchema,
} from "./schemas.js";
import { ORDER_STATUSES, type UserRole } from "./statuses.js";

/**
 * Règle d'or IA Lambano Connect (Business Model 2026 §14 & ADR 0002) :
 * Tous les outils MCP exposés à l'assistant IA sont en lecture/simulation uniquement (readOnly: true).
 * L'IA ne fixe jamais un prix librement et n'exécute jamais un achat ou un paiement seule.
 */
export const LAMBANO_MCP_TOOL_NAMES = [
  "search_catalog",
  "parse_product_url",
  "simulate_quote",
  "get_order_tracking",
  "audit_order_anomaly",
] as const;

export type LambanoMcpToolName = (typeof LAMBANO_MCP_TOOL_NAMES)[number];

export interface LambanoMcpToolDescriptor {
  name: LambanoMcpToolName;
  descriptionFr: string;
  allowedRoles: readonly UserRole[];
  readOnly: true;
}

export const LAMBANO_MCP_TOOLS: Record<LambanoMcpToolName, LambanoMcpToolDescriptor> = {
  search_catalog: {
    name: "search_catalog",
    descriptionFr:
      "Recherche des produits dans le catalogue synchronisé (Shein, Zara, Amazon, TikTok Shop) par mots-clés, catégorie et budget max en FCFA.",
    allowedRoles: ["client", "operator_fr", "operator_ga", "admin"],
    readOnly: true,
  },
  parse_product_url: {
    name: "parse_product_url",
    descriptionFr:
      "Extrait la fiche produit normalisée (titre, prix marchand EUR, images, poids estimé) depuis une URL collée en C3.",
    allowedRoles: ["client", "operator_fr", "operator_ga", "admin"],
    readOnly: true,
  },
  simulate_quote: {
    name: "simulate_quote",
    descriptionFr:
      "Calcule un pré-devis provisoire déterministe (EUR centimes + FCFA au taux fixe 655,957) via le moteur tarifaire A6.",
    allowedRoles: ["client", "operator_fr", "operator_ga", "admin"],
    readOnly: true,
  },
  get_order_tracking: {
    name: "get_order_tracking",
    descriptionFr:
      "Retourne le statut actuel (parmi les 10 états officiels) et la chronologie d'une commande LAM-YYYY-NNNN.",
    allowedRoles: ["client", "operator_fr", "operator_ga", "admin"],
    readOnly: true,
  },
  audit_order_anomaly: {
    name: "audit_order_anomaly",
    descriptionFr:
      "Vérifie pour un opérateur (A2/A4) si le poids déclaré d'un article diverge du poids moyen de sa catégorie.",
    allowedRoles: ["operator_fr", "operator_ga", "admin"],
    readOnly: true,
  },
};

/** 1. Entrée MCP : search_catalog */
export const SearchCatalogToolInputSchema = z.object({
  query: z.string().min(2).max(200),
  marketplace: MarketplaceSourceSchema.optional(),
  category: ParcelCategorySchema.optional(),
  maxPriceFcfa: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(20).default(6),
});
export type SearchCatalogToolInput = z.infer<typeof SearchCatalogToolInputSchema>;

/** 2. Entrée MCP : parse_product_url */
export const ParseProductUrlToolInputSchema = z.object({
  url: z.string().url(),
});
export type ParseProductUrlToolInput = z.infer<typeof ParseProductUrlToolInputSchema>;

/** 3. Entrée MCP : simulate_quote */
export const SimulateQuoteToolInputSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string().min(1),
        unitPriceEurCents: z.number().int().nonnegative(),
        quantity: z.number().int().min(1).max(50).default(1),
        estimatedWeightGrams: z.number().int().positive(),
        category: ParcelCategorySchema.default("STANDARD"),
      }),
    )
    .min(1),
  originCountry: z.literal("FR").default("FR"),
  destinationCity: z.enum(["LIBREVILLE", "OWENDO", "AKANDA"]).default("LIBREVILLE"),
  receptionMode: ReceptionModeSchema,
});
export type SimulateQuoteToolInput = z.infer<typeof SimulateQuoteToolInputSchema>;

/** 4. Entrée MCP : get_order_tracking */
export const GetOrderTrackingToolInputSchema = z.object({
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX, "Format attendu : LAM-YYYY-NNNN"),
});
export type GetOrderTrackingToolInput = z.infer<typeof GetOrderTrackingToolInputSchema>;

/** 5. Entrée MCP : audit_order_anomaly (Copilote Opérateur A2/A4) */
export const AuditOrderAnomalyToolInputSchema = z.object({
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX),
  declaredWeightGrams: z.number().int().positive(),
  category: ParcelCategorySchema,
});
export type AuditOrderAnomalyToolInput = z.infer<typeof AuditOrderAnomalyToolInputSchema>;

/** Cartes Generative UI (rendues nativement sur Web Radix UI & Mobile RN Reusables) */
export const ProvisionalQuoteCardSchema = z.object({
  cardType: z.literal("provisional_quote_card"),
  merchandiseTotalEurCents: z.number().int().nonnegative(),
  serviceCommissionEurCents: z.number().int().nonnegative(),
  transportFeeEurCents: z.number().int().nonnegative(),
  handlingFeeEurCents: z.number().int().nonnegative(),
  deliveryFeeEurCents: z.number().int().nonnegative(),
  totalEurCents: z.number().int().positive(),
  totalFcfa: z.number().int().positive(),
  receptionMode: ReceptionModeSchema,
  disclaimerFr: z
    .string()
    .default("Estimation provisoire soumise à la pesée réelle en France et validation opérateur."),
});

export const ProductUiCardSchema = z.object({
  cardType: z.literal("product_card"),
  product: CatalogProductSchema,
  indicativePriceFcfa: z.number().int().positive(),
});

export const OrderTrackingUiCardSchema = z.object({
  cardType: z.literal("order_tracking_card"),
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX),
  currentStatus: z.enum(ORDER_STATUSES),
  stepIndex: z.number().int().min(1).max(10),
  updatedAt: z.string().datetime(),
});

export const WeightAnomalyAlertCardSchema = z.object({
  cardType: z.literal("weight_anomaly_alert_card"),
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX),
  declaredWeightGrams: z.number().int().positive(),
  expectedMinWeightGrams: z.number().int().positive(),
  expectedMaxWeightGrams: z.number().int().positive(),
  recommendationFr: z.string().min(1),
});

export const AiUiCardPayloadSchema = z.discriminatedUnion("cardType", [
  ProductUiCardSchema,
  ProvisionalQuoteCardSchema,
  OrderTrackingUiCardSchema,
  WeightAnomalyAlertCardSchema,
]);
export type AiUiCardPayload = z.infer<typeof AiUiCardPayloadSchema>;

/**
 * Détecteur déterministe pour l'Omnibox C3 / E1 :
 * Si l'utilisateur colle une URL http(s), inutile d'appeler un LLM pour router :
 * on déclenche directement l'outil MCP `parse_product_url`.
 */
export function classifyOmniboxInput(
  rawInput: string,
): { kind: "url"; url: string } | { kind: "natural_language"; query: string } {
  const trimmed = rawInput.trim();
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    const parsed = z.string().url().safeParse(trimmed);
    if (parsed.success) {
      return { kind: "url", url: parsed.data };
    }
  }
  return { kind: "natural_language", query: trimmed };
}
