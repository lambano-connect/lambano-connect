import { z } from "zod";

export const ORDER_NUMBER_REGEX = /^LAM-\d{4}-\d{4,}$/;

export const OrderNumberSchema = z
  .string()
  .regex(ORDER_NUMBER_REGEX, "Format attendu : LAM-YYYY-NNNN");

export function formatOrderNumber(year: number, sequence: number): string {
  return `LAM-${year}-${String(sequence).padStart(4, "0")}`;
}

export const ReceptionModeSchema = z.enum([
  "RELAY_POINT",
  "COURIER_MEETING_LBV",
  "HOME_DELIVERY_LBV",
  "HOME_DELIVERY_OWENDO_AKANDA",
]);
export type ReceptionMode = z.infer<typeof ReceptionModeSchema>;

/** Libellés UI des modes de réception (les prix proviennent des tarifs configurables A6, jamais du code partagé) */
export const RECEPTION_MODE_LABELS: Record<ReceptionMode, string> = {
  RELAY_POINT: "Point relais",
  COURIER_MEETING_LBV: "Rendez-vous livreur (Libreville)",
  HOME_DELIVERY_LBV: "Livraison à domicile (Libreville)",
  HOME_DELIVERY_OWENDO_AKANDA: "Livraison à domicile (Owendo / Akanda)",
};

export const ParcelCategorySchema = z.enum(["STANDARD", "ELECTRICAL", "BULKY", "DOCUMENT"]);
export type ParcelCategory = z.infer<typeof ParcelCategorySchema>;

export const MarketplaceSourceSchema = z.enum([
  "SHEIN",
  "ZARA",
  "AMAZON",
  "TIKTOK_SHOP",
  "ASOS",
  "OTHER",
]);
export type MarketplaceSource = z.infer<typeof MarketplaceSourceSchema>;

export const MerchantCurrencySchema = z.enum(["EUR", "USD", "GBP", "XAF"]);
export type MerchantCurrency = z.infer<typeof MerchantCurrencySchema>;

/** Produit synchronisé depuis une marketplace partenaire (E1–E4) */
export const CatalogProductSchema = z.object({
  id: z.string().min(1),
  marketplace: MarketplaceSourceSchema,
  externalId: z.string().min(1),
  sourceUrl: z.string().url(),
  title: z.string().min(1),
  categorySlug: z.string().min(1).optional(),
  images: z.array(z.string().url()).min(1),
  merchantPriceEurCents: z.number().int().positive(),
  merchantCurrency: MerchantCurrencySchema.default("EUR"),
  estimatedWeightGrams: z.number().int().positive().optional(),
  category: ParcelCategorySchema.default("STANDARD"),
  sizes: z.array(z.string()).default([]),
  colors: z.array(z.string()).default([]),
  available: z.boolean().default(true),
  lastSyncedAt: z.string().datetime(),
});
export type CatalogProduct = z.infer<typeof CatalogProductSchema>;

/** Article dans le panier synchronisé multi-appareils (E6) */
export const CartItemSchema = z
  .object({
    id: z.string().min(1),
    catalogProductId: z.string().min(1).optional(),
    sourceUrl: z.string().url().optional(),
    title: z.string().min(1),
    quantity: z.number().int().min(1).max(50).default(1),
    size: z.string().optional(),
    color: z.string().optional(),
    note: z.string().max(500).optional(),
    unitPriceEurCents: z.number().int().positive(),
    estimatedWeightGrams: z.number().int().positive().optional(),
  })
  .refine((item) => Boolean(item.catalogProductId || item.sourceUrl), {
    message: "Un article du panier doit référencer un produit du catalogue ou un lien collé.",
  });
export type CartItem = z.infer<typeof CartItemSchema>;

/** E6 — Panier synchronisé multi-appareils (Web Next.js <-> Mobile Expo) */
export const CartSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  receptionMode: ReceptionModeSchema.default("RELAY_POINT"),
  items: z.array(CartItemSchema).default([]),
  updatedAt: z.string().datetime(),
});
export type Cart = z.infer<typeof CartSchema>;

/** C3 — Nouvelle demande d'achat (lien collé ou description libre) */
export const ShopPurchaseRequestSchema = z
  .object({
    productUrl: z.string().url().optional(),
    description: z.string().min(3).max(1000).optional(),
    quantity: z.number().int().min(1).max(50).default(1),
    size: z.string().max(50).optional(),
    color: z.string().max(50).optional(),
    note: z.string().max(500).optional(),
    receptionMode: ReceptionModeSchema,
  })
  .refine((data) => Boolean(data.productUrl || data.description), {
    message: "Veuillez fournir un lien produit ou une description.",
  });
export type ShopPurchaseRequest = z.infer<typeof ShopPurchaseRequestSchema>;

/** C4 — Nouvelle demande d'envoi de colis (Send) */
export const SendParcelRequestSchema = z.object({
  category: ParcelCategorySchema,
  estimatedWeightKg: z.number().positive().max(200),
  declaredValueEurCents: z.number().int().nonnegative(),
  contentsDescription: z.string().min(3).max(500),
  recipientName: z.string().min(2).max(120),
  recipientPhone: z.string().min(8).max(25),
  receptionMode: ReceptionModeSchema,
});
export type SendParcelRequest = z.infer<typeof SendParcelRequestSchema>;
