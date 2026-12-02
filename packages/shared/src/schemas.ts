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

/** Page de catalogue paginée retournée par CatalogProvider.listCategory (E1–E4 / synchro) */
export const CatalogCategoryPageSchema = z.object({
  marketplace: MarketplaceSourceSchema,
  category: z.string().min(1),
  items: z.array(CatalogProductSchema),
  nextCursor: z.string().min(1).nullable(),
  hasMore: z.boolean(),
});
export type CatalogCategoryPage = z.infer<typeof CatalogCategoryPageSchema>;

/** C3 — Requête d'extraction d'un produit depuis une URL collée */
export const ParseCatalogUrlRequestSchema = z.object({
  url: z.string().trim().url("Veuillez fournir une URL produit valide."),
});
export type ParseCatalogUrlRequest = z.infer<typeof ParseCatalogUrlRequestSchema>;

export const PAYMENT_METHODS = ["AIRTEL_MONEY", "MOBICASH", "WAVE"] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const MOBILE_MONEY_GATEWAY_METHODS = ["airtel", "mobicash"] as const;
export const MobileMoneyGatewayMethodSchema = z.enum(MOBILE_MONEY_GATEWAY_METHODS);
export type MobileMoneyGatewayMethod = z.infer<typeof MobileMoneyGatewayMethodSchema>;

export const PAYMENT_GATEWAYS = ["MANUAL", "MOCK", "PAWAPAY", "CINETPAY", "NOTCHPAY"] as const;
export const PaymentGatewayKindSchema = z.enum(PAYMENT_GATEWAYS);
export type PaymentGatewayKind = z.infer<typeof PaymentGatewayKindSchema>;

export const PAYMENT_STATUSES = ["PENDING", "CONFIRMED", "REJECTED", "REFUNDED"] as const;
export const PaymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

/** C6 — Soumission d'une preuve de paiement manuel (Mobile Money + capture R2) */
export const SubmitManualPaymentRequestSchema = z
  .object({
    quoteId: z.string().min(1).optional(),
    method: z.enum(["AIRTEL_MONEY", "MOBICASH", "airtel", "mobicash"]),
    transactionReference: z
      .string()
      .trim()
      .min(3, "La référence de transaction doit contenir au moins 3 caractères.")
      .max(120),
    payerPhone: z.string().trim().min(8).max(25).optional(),
    mediaFileId: z.string().min(1).optional(),
    r2ObjectKey: z.string().min(1).optional(),
  })
  .refine((data) => Boolean(data.mediaFileId || data.r2ObjectKey), {
    message: "Une capture d'écran justificative (mediaFileId ou r2ObjectKey) est requise.",
  });
export type SubmitManualPaymentRequest = z.infer<typeof SubmitManualPaymentRequestSchema>;

/** A5 — Confirmation d'un paiement manuel par un administrateur */
export const ConfirmPaymentRequestSchema = z.object({
  note: z.string().trim().max(500).optional(),
});
export type ConfirmPaymentRequest = z.infer<typeof ConfirmPaymentRequestSchema>;

/** A5 — Rejet d'un paiement manuel par un administrateur */
export const RejectPaymentRequestSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(3, "Le motif de rejet doit contenir au moins 3 caractères.")
    .max(500),
});
export type RejectPaymentRequest = z.infer<typeof RejectPaymentRequestSchema>;
