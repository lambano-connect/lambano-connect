import { ORDER_NUMBER_REGEX, ORDER_STATUSES } from "@lambano/shared";
import { z } from "zod";

export const McpMarketplaceSourceSchema = z.enum([
  "SHEIN",
  "ZARA",
  "AMAZON",
  "TIKTOK_SHOP",
  "ASOS",
  "OTHER",
]);

export const McpParcelCategorySchema = z.enum(["STANDARD", "ELECTRICAL", "BULKY", "DOCUMENT"]);

export const McpMerchantCurrencySchema = z.enum(["EUR", "USD", "GBP", "XAF"]);

export const McpReceptionModeSchema = z.enum([
  "RELAY_POINT",
  "COURIER_MEETING_LBV",
  "HOME_DELIVERY_LBV",
  "HOME_DELIVERY_OWENDO_AKANDA",
]);

export const McpCatalogProductSchema = z.object({
  id: z.string().min(1),
  marketplace: McpMarketplaceSourceSchema,
  externalId: z.string().min(1),
  sourceUrl: z.url(),
  title: z.string().min(1),
  categorySlug: z.string().min(1).optional(),
  images: z.array(z.url()).min(1),
  merchantPriceEurCents: z.number().int().positive(),
  merchantCurrency: McpMerchantCurrencySchema.default("EUR"),
  estimatedWeightGrams: z.number().int().positive().optional(),
  category: McpParcelCategorySchema.default("STANDARD"),
  sizes: z.array(z.string()).default([]),
  colors: z.array(z.string()).default([]),
  available: z.boolean().default(true),
  lastSyncedAt: z.iso.datetime(),
});

/** 1. Entrée MCP : search_catalog */
export const McpSearchCatalogInputSchema = z.object({
  query: z.string().min(2).max(200),
  marketplace: McpMarketplaceSourceSchema.optional(),
  category: McpParcelCategorySchema.optional(),
  maxPriceFcfa: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(20).default(6),
});

/** 2. Entrée MCP : parse_product_url */
export const McpParseProductUrlInputSchema = z.object({
  url: z.url(),
});

/** 3. Entrée MCP : simulate_quote */
export const McpSimulateQuoteInputSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string().min(1),
        unitPriceEurCents: z.number().int().nonnegative(),
        quantity: z.number().int().min(1).max(50).default(1),
        estimatedWeightGrams: z.number().int().positive(),
        category: McpParcelCategorySchema.default("STANDARD"),
      }),
    )
    .min(1),
  originCountry: z.literal("FR").default("FR"),
  destinationCity: z.enum(["LIBREVILLE", "OWENDO", "AKANDA"]).default("LIBREVILLE"),
  receptionMode: McpReceptionModeSchema,
});

/** 4. Entrée MCP : get_order_tracking */
export const McpGetOrderTrackingInputSchema = z.object({
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX, "Format attendu : LAM-YYYY-NNNN"),
});

/** 5. Entrée MCP : audit_order_anomaly */
export const McpAuditOrderAnomalyInputSchema = z.object({
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX),
  declaredWeightGrams: z.number().int().positive(),
  category: McpParcelCategorySchema,
});

export const McpProductUiCardSchema = z.object({
  cardType: z.literal("product_card"),
  product: McpCatalogProductSchema,
  indicativePriceFcfa: z.number().int().positive(),
});

export const McpProvisionalQuoteCardSchema = z.object({
  cardType: z.literal("provisional_quote_card"),
  merchandiseTotalEurCents: z.number().int().nonnegative(),
  serviceCommissionEurCents: z.number().int().nonnegative(),
  transportFeeEurCents: z.number().int().nonnegative(),
  handlingFeeEurCents: z.number().int().nonnegative(),
  deliveryFeeEurCents: z.number().int().nonnegative(),
  totalEurCents: z.number().int().positive(),
  totalFcfa: z.number().int().positive(),
  receptionMode: McpReceptionModeSchema,
  disclaimerFr: z
    .string()
    .default("Estimation provisoire soumise à la pesée réelle en France et validation opérateur."),
});

export const McpOrderTrackingUiCardSchema = z.object({
  cardType: z.literal("order_tracking_card"),
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX),
  currentStatus: z.enum(ORDER_STATUSES),
  stepIndex: z.number().int().min(1).max(10),
  updatedAt: z.iso.datetime(),
});

export const McpWeightAnomalyAlertCardSchema = z.object({
  cardType: z.literal("weight_anomaly_alert_card"),
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX),
  declaredWeightGrams: z.number().int().positive(),
  expectedMinWeightGrams: z.number().int().positive(),
  expectedMaxWeightGrams: z.number().int().positive(),
  recommendationFr: z.string().min(1),
});

export const McpSearchCatalogOutputSchema = z.object({
  items: z.array(McpCatalogProductSchema),
  totalCount: z.number().int().nonnegative(),
  cards: z.array(McpProductUiCardSchema),
});

export const McpParseProductUrlOutputSchema = z.object({
  product: McpCatalogProductSchema,
  card: McpProductUiCardSchema,
});

export const McpOrderTrackingTimelineEntrySchema = z.object({
  fromStatus: z.string().nullable(),
  toStatus: z.string(),
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export const McpGetOrderTrackingOutputSchema = z.object({
  card: McpOrderTrackingUiCardSchema,
  parallelStatus: z.string().nullable(),
  timeline: z.array(McpOrderTrackingTimelineEntrySchema),
});
