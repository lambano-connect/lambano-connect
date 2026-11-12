import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. IDENTITÉ, AUTHENTIFICATION (Better-Auth) & PROFILS (C1, C15, A8)
// ============================================================================

export const users = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  phone: text("phone").unique(),
  /** Rôles : 'client' | 'operator_fr' | 'operator_ga' | 'admin' */
  role: text("role").notNull().default("client"),
  preferredNeighborhood: text("preferred_neighborhood"),
  preferredRelayPoint: text("preferred_relay_point"),
  internalNotes: text("internal_notes"),
  cgvAcceptedAt: timestamp("cgv_accepted_at", { withTimezone: true }),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
});

export const accounts = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verifications = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

/** C15 — Carnet d'adresses client (Libreville, Owendo, Akanda, points relais) */
export const userAddresses = pgTable("user_address", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  recipientName: text("recipient_name").notNull(),
  recipientPhone: text("recipient_phone").notNull(),
  city: text("city").notNull().default("Libreville"),
  neighborhood: text("neighborhood").notNull(),
  addressDetails: text("address_details"),
  /** 'RELAY_POINT' | 'COURIER_MEETING_LBV' | 'HOME_DELIVERY_LBV' | 'HOME_DELIVERY_OWENDO_AKANDA' */
  receptionMode: text("reception_mode").notNull().default("RELAY_POINT"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 2. CATALOGUE MARKETPLACES SYNCHRONISÉ & PANIER MULTI-APPAREILS (E1–E6)
// ============================================================================

/** E1–E4 — Produits synchronisés depuis Shein, TikTok Shop, Zara, Amazon */
export const catalogProducts = pgTable(
  "catalog_product",
  {
    id: text("id").primaryKey(),
    /** 'SHEIN' | 'ZARA' | 'AMAZON' | 'TIKTOK_SHOP' | 'ASOS' | 'OTHER' */
    marketplace: text("marketplace").notNull(),
    externalId: text("external_id").notNull(),
    sourceUrl: text("source_url").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    categorySlug: text("category_slug").notNull(),
    /** 'STANDARD' | 'ELECTRICAL' | 'BULKY' | 'DOCUMENT' */
    parcelCategory: text("parcel_category").notNull().default("STANDARD"),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    merchantPriceEurCents: integer("merchant_price_eur_cents").notNull(),
    estimatedWeightGrams: integer("estimated_weight_grams"),
    sizes: jsonb("sizes").$type<string[]>().notNull().default([]),
    colors: jsonb("colors").$type<string[]>().notNull().default([]),
    available: boolean("available").notNull().default(true),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("catalog_product_marketplace_ext_idx").on(table.marketplace, table.externalId),
    index("catalog_product_category_idx").on(table.categorySlug),
  ],
);

/** E6 — Panier persisté côté serveur (synchronisé Web Next.js <-> Mobile Expo) */
export const carts = pgTable("cart", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  receptionMode: text("reception_mode").notNull().default("RELAY_POINT"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cartItems = pgTable("cart_item", {
  id: text("id").primaryKey(),
  cartId: text("cart_id")
    .notNull()
    .references(() => carts.id, { onDelete: "cascade" }),
  catalogProductId: text("catalog_product_id").references(() => catalogProducts.id, {
    onDelete: "set null",
  }),
  sourceUrl: text("source_url"),
  title: text("title").notNull(),
  quantity: integer("quantity").notNull().default(1),
  size: text("size"),
  color: text("color"),
  note: text("note"),
  unitPriceEurCents: integer("unit_price_eur_cents").notNull(),
  estimatedWeightGrams: integer("estimated_weight_grams"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 3. MOTEUR DE TARIFICATION CONFIGURABLE & HISTORIQUE (A6)
// ============================================================================

/** A6 — Routes logistiques et tarifs par catégorie (jamais codés en dur) */
export const tariffRoutes = pgTable("tariff_route", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(), // ex: 'FR_GA_SOLVIA', 'SN_GA_SAMBA'
  originCountry: text("origin_country").notNull(), // ex: 'FR', 'SN'
  destinationCountry: text("destination_country").notNull(), // ex: 'GA'
  destinationZone: text("destination_zone").notNull().default("LIBREVILLE"),
  partnerName: text("partner_name").notNull(), // ex: 'Solvia Service', 'Samba Transit'
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tariffRules = pgTable("tariff_rule", {
  id: text("id").primaryKey(),
  routeId: text("route_id")
    .notNull()
    .references(() => tariffRoutes.id, { onDelete: "cascade" }),
  /** 'STANDARD' | 'ELECTRICAL' | 'BULKY' | 'DOCUMENT' */
  parcelCategory: text("parcel_category").notNull(),
  forwarderCostPerKgEurCents: integer("forwarder_cost_per_kg_eur_cents").notNull(),
  clientPricePerKgEurCents: integer("client_price_per_kg_eur_cents").notNull(),
  minBillableWeightGrams: integer("min_billable_weight_grams").notNull().default(1000),
  weightStepGrams: integer("weight_step_grams").notNull().default(500),
  highValueThresholdEurCents: integer("high_value_threshold_eur_cents").notNull().default(20000),
  highValueSurchargeBp: integer("high_value_surcharge_bp").notNull().default(1000), // 1000 bp = 10 %
  updatedByUserId: text("updated_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A6 — Paliers de commission d'achat Shop (<50€: 5€ min, 50-150€: 8%, 151-300€: 7%, 301-500€: 6%, >500€: 5%) */
export const commissionTiers = pgTable("commission_tier", {
  id: text("id").primaryKey(),
  minAmountEurCents: integer("min_amount_eur_cents").notNull(),
  maxAmountEurCents: integer("max_amount_eur_cents"),
  rateBp: integer("rate_bp").notNull(), // ex: 800 = 8 %
  minimumFeeEurCents: integer("minimum_fee_eur_cents").notNull().default(500), // 5,00 €
  active: boolean("active").notNull().default(true),
});

/** A6 — Historique immuable de chaque modification tarifaire (qui, quand, ancienne et nouvelle valeur) */
export const tariffHistory = pgTable("tariff_history", {
  id: text("id").primaryKey(),
  tariffRuleId: text("tariff_rule_id")
    .notNull()
    .references(() => tariffRules.id, { onDelete: "cascade" }),
  changedByUserId: text("changed_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  oldValues: jsonb("old_values").notNull(),
  newValues: jsonb("new_values").notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 4. COMMANDES (10 ÉTATS), DEVIS (48H TTL) & LIGNES DE DEVIS (C3–C10, A2–A4)
// ============================================================================

/** C8, C9, A2, A3 — Commandes Shop & Send avec machine à 10 états + 4 états parallèles */
export const orders = pgTable(
  "order",
  {
    id: text("id").primaryKey(),
    /** Numéro lisible client : LAM-2026-0001 */
    orderNumber: text("order_number").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    /** 'SHOP' (achat produit) | 'SEND' (envoi colis existant) */
    serviceType: text("service_type").notNull(),
    /** Un des 10 états principaux : 'REQUEST_RECEIVED' .. 'DELIVERED' */
    status: text("status").notNull().default("REQUEST_RECEIVED"),
    /** État parallèle optionnel : 'WEIGHT_TOPUP_REQUESTED' | 'DISPUTE_OPEN' | 'CANCELLED' | 'REFUNDED' */
    parallelStatus: text("parallel_status"),
    routeId: text("route_id").references(() => tariffRoutes.id, { onDelete: "set null" }),
    receptionMode: text("reception_mode").notNull().default("RELAY_POINT"),
    deliveryAddressId: text("delivery_address_id").references(() => userAddresses.id, {
      onDelete: "set null",
    }),
    recipientName: text("recipient_name").notNull(),
    recipientPhone: text("recipient_phone").notNull(),
    estimatedWeightGrams: integer("estimated_weight_grams"),
    actualWeightGrams: integer("actual_weight_grams"),
    /** Coût réel facturé par le transitaire (pour calcul de la marge nette dans A3) */
    actualForwarderCostEurCents: integer("actual_forwarder_cost_eur_cents"),
    netMarginEurCents: integer("net_margin_eur_cents"),
    internalNotes: text("internal_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("order_user_idx").on(table.userId), index("order_status_idx").on(table.status)],
);

/** Articles rattachés à une commande Shop (C3 / E6) ou description de colis Send (C4) */
export const orderItems = pgTable("order_item", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  catalogProductId: text("catalog_product_id").references(() => catalogProducts.id, {
    onDelete: "set null",
  }),
  productUrl: text("product_url"),
  title: text("title").notNull(),
  description: text("description"),
  parcelCategory: text("parcel_category").notNull().default("STANDARD"),
  quantity: integer("quantity").notNull().default(1),
  size: text("size"),
  color: text("color"),
  unitPriceEurCents: integer("unit_price_eur_cents").notNull(),
});

/** C5, A4, C10 — Devis détaillé (valable 48 h, en EUR et FCFA, avec mention « risques et périls ») */
export const quotes = pgTable("quote", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  version: integer("version").notNull().default(1),
  /** 'INITIAL' | 'WEIGHT_TOPUP' (complément de poids C10) */
  quoteType: text("quote_type").notNull().default("INITIAL"),
  /** 'PENDING_VALIDATION' (A4) | 'SENT' | 'ACCEPTED' | 'EXPIRED' | 'REFUSED' */
  status: text("status").notNull().default("PENDING_VALIDATION"),
  productSubtotalEurCents: integer("product_subtotal_eur_cents").notNull().default(0),
  lambanoCommissionEurCents: integer("lambano_commission_eur_cents").notNull().default(0),
  transportCostEurCents: integer("transport_cost_eur_cents").notNull().default(0),
  /** Ligne « Valeur de l'article (10 %) » uniquement si > 200 € */
  highValueSurchargeEurCents: integer("high_value_surcharge_eur_cents").notNull().default(0),
  packagingFeeFcfa: integer("packaging_fee_fcfa").notNull().default(0),
  deliveryFeeFcfa: integer("delivery_fee_fcfa").notNull().default(0),
  processingFeeFcfa: integer("processing_fee_fcfa").notNull().default(0),
  totalEurCents: integer("total_eur_cents").notNull(),
  totalFcfa: integer("total_fcfa").notNull(),
  exchangeRateUsed: text("exchange_rate_used").notNull().default("655.957"),
  risksAndPerilsAcceptedAt: timestamp("risks_and_perils_accepted_at", {
    withTimezone: true,
  }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  validatedByUserId: text("validated_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Historique complet des changements de statut de commande (C9 timeline, A3 historique) */
export const orderStatusHistory = pgTable("order_status_history", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  changedByUserId: text("changed_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 5. PAIEMENTS (PSP + PREUVE MANUELLE), RÉCEPTION COLIS (O1), MÉDIAS R2 & LITIGES
// ============================================================================

/** C6, C7, A5 — Paiements Mobile Money (Airtel Money / MobiCash : PSP ou preuve manuelle) */
export const payments = pgTable("payment", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "restrict" }),
  quoteId: text("quote_id")
    .notNull()
    .references(() => quotes.id, { onDelete: "restrict" }),
  /** 'AIRTEL_MONEY' | 'MOBICASH' | 'WAVE' */
  method: text("method").notNull(),
  /** 'MANUAL' (C6/A5) | 'PAWAPAY' | 'CINETPAY' | 'NOTCHPAY' */
  gateway: text("gateway").notNull().default("MANUAL"),
  amountFcfa: integer("amount_fcfa").notNull(),
  /** ID de transaction saisi par le client (C6) ou retourné par le PSP */
  transactionReference: text("transaction_reference").notNull(),
  payerPhone: text("payer_phone"),
  /** 'PENDING' (C7/A5) | 'CONFIRMED' | 'REJECTED' | 'REFUNDED' */
  status: text("status").notNull().default("PENDING"),
  confirmedByUserId: text("confirmed_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** O1 — Colis physiques, pesée France et remise Gabon */
export const shipments = pgTable("shipment", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  trackingNumber: text("tracking_number").unique(),
  forwarderBatchRef: text("forwarder_batch_ref"),
  declaredWeightGrams: integer("declared_weight_grams"),
  verifiedWeightGrams: integer("verified_weight_grams"),
  weighedByOperatorId: text("weighed_by_operator_id").references(() => users.id, {
    onDelete: "set null",
  }),
  weighedAt: timestamp("weighed_at", { withTimezone: true }),
  deliveredByOperatorId: text("delivered_by_operator_id").references(() => users.id, {
    onDelete: "set null",
  }),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Fichiers stockés sur Cloudflare R2 (< 200 Ko WebP) : captures paiement (C6), photos colis (O1/C9), litiges (C12) */
export const mediaFiles = pgTable("media_file", {
  id: text("id").primaryKey(),
  ownerUserId: text("owner_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  /** 'PAYMENT_PROOF' | 'PARCEL_RECEPTION' | 'DELIVERY_PROOF' | 'DISPUTE_EVIDENCE' */
  purpose: text("purpose").notNull(),
  orderId: text("order_id").references(() => orders.id, { onDelete: "cascade" }),
  paymentId: text("payment_id").references(() => payments.id, { onDelete: "cascade" }),
  shipmentId: text("shipment_id").references(() => shipments.id, { onDelete: "cascade" }),
  r2ObjectKey: text("r2_object_key").notNull().unique(),
  mimeType: text("mime_type").notNull().default("image/webp"),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** C12, A7 — Litiges et signalements de problèmes */
export const disputes = pgTable("dispute", {
  id: text("id").primaryKey(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "restrict" }),
  openedByUserId: text("opened_by_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  /** 'NON_COMPLIANT' | 'DELAY' | 'DAMAGE' | 'OTHER' */
  reason: text("reason").notNull(),
  description: text("description").notNull(),
  /** Qualification admin (A7) : 'LAMBANO_ERROR' | 'MERCHANT_ERROR' | 'TRANSPORT_ERROR' | 'CLIENT_REQUEST' */
  qualification: text("qualification"),
  /** 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED' */
  status: text("status").notNull().default("OPEN"),
  decisionNotes: text("decision_notes"),
  resolvedByUserId: text("resolved_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 6. NOTIFICATIONS (C14) & JOURNAL D'AUDIT SÉCURITÉ
// ============================================================================

/** C14 — Notifications in-app, push Expo, e-mail Resend et WhatsApp */
export const notifications = pgTable("notification", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  orderId: text("order_id").references(() => orders.id, { onDelete: "cascade" }),
  /** 'IN_APP' | 'EXPO_PUSH' | 'EMAIL' | 'WHATSAPP' */
  channel: text("channel").notNull().default("IN_APP"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Journal d'audit des actions sensibles (cahier des charges §15 / §18 / §27) */
export const auditLogs = pgTable("audit_log", {
  id: text("id").primaryKey(),
  actorUserId: text("actor_user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
