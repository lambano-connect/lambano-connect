import {
  type CatalogCategoryPage,
  CatalogCategoryPageSchema,
  type CatalogProduct,
  CatalogProductSchema,
  eurCentsToFcfa,
  type MarketplaceSource,
  type MerchantCurrency,
  type ParcelCategory,
  type SearchCatalogToolInput,
  SearchCatalogToolInputSchema,
} from "@lambano/shared";
import {
  type CatalogProvider,
  InvalidCatalogUrlError,
  UnsupportedCatalogMarketplaceError,
} from "./catalog.types.js";

/**
 * Structure brute interne simulant la réponse hétérogène d'un fournisseur tiers
 * (SetaLabs, RapidAPI, CJdropshipping, OTCommerce). Ne doit JAMAIS fuiter hors de l'adaptateur.
 */
interface RawVendorCatalogRecord {
  vendorSku: string;
  vendorSource: MarketplaceSource;
  vendorCategorySlug: string;
  vendorUrl: string;
  vendorTitle: string;
  vendorImages: string[];
  rawAmount: number;
  rawCurrency: MerchantCurrency;
  vendorWeightGrams?: number;
  vendorParcelCategory: ParcelCategory;
  vendorSizes: string[];
  vendorColors: string[];
  vendorStockQty: number;
  internalVendorPayload: {
    supplierCode: string;
    warehouseRegion: string;
  };
}

const DEFAULT_PAGE_SIZE = 3;

const CURRENCY_TO_EUR_RATE: Record<MerchantCurrency, number> = {
  EUR: 1,
  USD: 0.92,
  GBP: 1.17,
  XAF: 1 / 655.957,
};

const SEEDED_VENDOR_RECORDS: readonly RawVendorCatalogRecord[] = [
  // ========================= SHEIN (women-dresses & shoes-sneakers) =========================
  {
    vendorSku: "sh-dress-001",
    vendorSource: "SHEIN",
    vendorCategorySlug: "women-dresses",
    vendorUrl: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html",
    vendorTitle: "Robe midi plissée col en V — Édition Soirée",
    vendorImages: [
      "https://cdn.lambano.mock/shein/sh-dress-001-front.webp",
      "https://cdn.lambano.mock/shein/sh-dress-001-back.webp",
    ],
    rawAmount: 24.99,
    rawCurrency: "EUR",
    vendorWeightGrams: 380,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["XS", "S", "M", "L", "XL"],
    vendorColors: ["Noir", "Émeraude", "Bordeaux"],
    vendorStockQty: 42,
    internalVendorPayload: { supplierCode: "SH-GZ-88", warehouseRegion: "CN-SOUTH" },
  },
  {
    vendorSku: "sh-dress-002",
    vendorSource: "SHEIN",
    vendorCategorySlug: "women-dresses",
    vendorUrl: "https://fr.shein.com/robe-portefeuille-imprime-floral-p-10002.html",
    vendorTitle: "Robe portefeuille fluide imprimé floral",
    vendorImages: ["https://cdn.lambano.mock/shein/sh-dress-002.webp"],
    rawAmount: 19.5,
    rawCurrency: "EUR",
    vendorWeightGrams: 320,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["S", "M", "L"],
    vendorColors: ["Terracotta", "Ivoire"],
    vendorStockQty: 18,
    internalVendorPayload: { supplierCode: "SH-GZ-89", warehouseRegion: "CN-SOUTH" },
  },
  {
    vendorSku: "sh-dress-003",
    vendorSource: "SHEIN",
    vendorCategorySlug: "women-dresses",
    vendorUrl: "https://fr.shein.com/robe-chemise-lin-ceinturee-p-10003.html",
    vendorTitle: "Robe-chemise en mélange de lin ceinturée",
    vendorImages: ["https://cdn.lambano.mock/shein/sh-dress-003.webp"],
    rawAmount: 28.0,
    rawCurrency: "EUR",
    vendorWeightGrams: 410,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["XS", "S", "M", "L"],
    vendorColors: ["Beige sable", "Blanc cassé"],
    vendorStockQty: 25,
    internalVendorPayload: { supplierCode: "SH-GZ-90", warehouseRegion: "CN-SOUTH" },
  },
  {
    vendorSku: "sh-dress-004",
    vendorSource: "SHEIN",
    vendorCategorySlug: "women-dresses",
    vendorUrl: "https://fr.shein.com/robe-moulante-maille-cotes-p-10004.html",
    vendorTitle: "Robe moulante en maille côtelée manches longues",
    vendorImages: ["https://cdn.lambano.mock/shein/sh-dress-004.webp"],
    rawAmount: 22.4,
    rawCurrency: "EUR",
    vendorWeightGrams: 460,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["S", "M", "L", "XL"],
    vendorColors: ["Chocolat", "Noir"],
    vendorStockQty: 9,
    internalVendorPayload: { supplierCode: "SH-GZ-91", warehouseRegion: "CN-SOUTH" },
  },
  {
    vendorSku: "sh-dress-005",
    vendorSource: "SHEIN",
    vendorCategorySlug: "women-dresses",
    vendorUrl: "https://fr.shein.com/robe-satinee-dos-nu-rupture-p-10005.html",
    vendorTitle: "Robe satinée dos nu (Édition limitée)",
    vendorImages: ["https://cdn.lambano.mock/shein/sh-dress-005.webp"],
    rawAmount: 31.9,
    rawCurrency: "EUR",
    vendorWeightGrams: 350,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["S", "M"],
    vendorColors: ["Champagne"],
    vendorStockQty: 0, // Rupture de stock volontaire pour test getProduct()
    internalVendorPayload: { supplierCode: "SH-GZ-92", warehouseRegion: "CN-SOUTH" },
  },
  {
    vendorSku: "sh-bag-001",
    vendorSource: "SHEIN",
    vendorCategorySlug: "accessories-bags",
    vendorUrl: "https://fr.shein.com/sac-bandouliere-matelasse-chaine-p-10101.html",
    vendorTitle: "Sac bandoulière matelassé chaîne dorée",
    vendorImages: ["https://cdn.lambano.mock/shein/sh-bag-001.webp"],
    rawAmount: 16.99,
    rawCurrency: "EUR",
    vendorWeightGrams: 520,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["Unique"],
    vendorColors: ["Noir", "Crème"],
    vendorStockQty: 30,
    internalVendorPayload: { supplierCode: "SH-GZ-101", warehouseRegion: "CN-SOUTH" },
  },

  // ========================= ZARA (men-jackets & women-dresses) =========================
  {
    vendorSku: "zr-jkt-001",
    vendorSource: "ZARA",
    vendorCategorySlug: "men-jackets",
    vendorUrl: "https://www.zara.com/fr/fr/blouson-bomber-technique-p04341720.html",
    vendorTitle: "Blouson bomber technique déperlant",
    vendorImages: [
      "https://cdn.lambano.mock/zara/zr-jkt-001-1.webp",
      "https://cdn.lambano.mock/zara/zr-jkt-001-2.webp",
    ],
    rawAmount: 59.95,
    rawCurrency: "EUR",
    vendorWeightGrams: 850,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["S", "M", "L", "XL"],
    vendorColors: ["Kaki foncé", "Noir"],
    vendorStockQty: 14,
    internalVendorPayload: { supplierCode: "ITX-ES-401", warehouseRegion: "ES-MAD" },
  },
  {
    vendorSku: "zr-jkt-002",
    vendorSource: "ZARA",
    vendorCategorySlug: "men-jackets",
    vendorUrl: "https://www.zara.com/fr/fr/surchemise-effet-daim-p04341721.html",
    vendorTitle: "Surchemise structurée effet daim",
    vendorImages: ["https://cdn.lambano.mock/zara/zr-jkt-002.webp"],
    rawAmount: 49.95,
    rawCurrency: "EUR",
    vendorWeightGrams: 720,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["M", "L", "XL"],
    vendorColors: ["Camel", "Taupe"],
    vendorStockQty: 11,
    internalVendorPayload: { supplierCode: "ITX-ES-402", warehouseRegion: "ES-MAD" },
  },
  {
    vendorSku: "zr-jkt-003",
    vendorSource: "ZARA",
    vendorCategorySlug: "men-jackets",
    vendorUrl: "https://www.zara.com/fr/fr/veste-denim-delavee-p04341722.html",
    vendorTitle: "Veste en denim rigide délavage vintage",
    vendorImages: ["https://cdn.lambano.mock/zara/zr-jkt-003.webp"],
    rawAmount: 65.0,
    rawCurrency: "EUR",
    vendorWeightGrams: 980,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["S", "M", "L"],
    vendorColors: ["Bleu indigo"],
    vendorStockQty: 7,
    internalVendorPayload: { supplierCode: "ITX-ES-403", warehouseRegion: "ES-MAD" },
  },
  {
    vendorSku: "zr-jkt-004",
    vendorSource: "ZARA",
    vendorCategorySlug: "men-jackets",
    vendorUrl: "https://www.zara.com/fr/fr/blazer-coupe-slim-laine-p04341723.html",
    vendorTitle: "Veste de costume coupe slim mélange laine",
    vendorImages: ["https://cdn.lambano.mock/zara/zr-jkt-004.webp"],
    rawAmount: 89.95,
    rawCurrency: "EUR",
    vendorWeightGrams: 920,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["48", "50", "52"],
    vendorColors: ["Bleu marine", "Anthracite"],
    vendorStockQty: 6,
    internalVendorPayload: { supplierCode: "ITX-ES-404", warehouseRegion: "ES-MAD" },
  },
  {
    vendorSku: "zr-shoe-001",
    vendorSource: "ZARA",
    vendorCategorySlug: "shoes-sneakers",
    vendorUrl: "https://www.zara.com/fr/fr/baskets-cuir-semelle-epaisse-p12214310.html",
    vendorTitle: "Baskets minimalistes cuir lisse semelle épaisse",
    vendorImages: ["https://cdn.lambano.mock/zara/zr-shoe-001.webp"],
    rawAmount: 55.95,
    rawCurrency: "EUR",
    vendorWeightGrams: 1150,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["40", "41", "42", "43", "44"],
    vendorColors: ["Blanc pur"],
    vendorStockQty: 15,
    internalVendorPayload: { supplierCode: "ITX-ES-501", warehouseRegion: "ES-MAD" },
  },

  // ========================= AMAZON (electronics-accessories & home-appliances) =========================
  {
    vendorSku: "amz-elec-001",
    vendorSource: "AMAZON",
    vendorCategorySlug: "electronics-accessories",
    vendorUrl: "https://www.amazon.fr/dp/B0CLAMBANO1",
    vendorTitle: "Écouteurs sans fil ANC Bluetooth 5.4 — Boîtier USB-C",
    vendorImages: [
      "https://cdn.lambano.mock/amazon/amz-elec-001-1.webp",
      "https://cdn.lambano.mock/amazon/amz-elec-001-2.webp",
    ],
    rawAmount: 79.99,
    rawCurrency: "EUR",
    vendorWeightGrams: 260,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Unique"],
    vendorColors: ["Noir mat", "Argent"],
    vendorStockQty: 60,
    internalVendorPayload: { supplierCode: "AMZ-EU-FR-11", warehouseRegion: "FR-ORY" },
  },
  {
    vendorSku: "amz-elec-002",
    vendorSource: "AMAZON",
    vendorCategorySlug: "electronics-accessories",
    vendorUrl: "https://www.amazon.fr/dp/B0CLAMBANO2",
    vendorTitle: "Batterie externe 20 000 mAh charge rapide 65W PD",
    vendorImages: ["https://cdn.lambano.mock/amazon/amz-elec-002.webp"],
    rawAmount: 49.9,
    rawCurrency: "EUR",
    vendorWeightGrams: 480,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Unique"],
    vendorColors: ["Gris sidéral"],
    vendorStockQty: 35,
    internalVendorPayload: { supplierCode: "AMZ-EU-FR-12", warehouseRegion: "FR-ORY" },
  },
  {
    vendorSku: "amz-elec-003",
    vendorSource: "AMAZON",
    vendorCategorySlug: "electronics-accessories",
    vendorUrl: "https://www.amazon.com/dp/B0CLAMBANO3",
    vendorTitle: "Hub USB-C 8-en-1 HDMI 4K + Ethernet + lecteur SD",
    vendorImages: ["https://cdn.lambano.mock/amazon/amz-elec-003.webp"],
    rawAmount: 45.0,
    rawCurrency: "USD",
    vendorWeightGrams: 210,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Unique"],
    vendorColors: ["Aluminium"],
    vendorStockQty: 22,
    internalVendorPayload: { supplierCode: "AMZ-US-13", warehouseRegion: "US-EWR" },
  },
  {
    vendorSku: "amz-elec-004",
    vendorSource: "AMAZON",
    vendorCategorySlug: "electronics-accessories",
    vendorUrl: "https://www.amazon.fr/dp/B0CLAMBANO4",
    vendorTitle: "Webcam Full HD 1080p double micro antibruit",
    vendorImages: ["https://cdn.lambano.mock/amazon/amz-elec-004.webp"],
    rawAmount: 54.5,
    rawCurrency: "EUR",
    vendorWeightGrams: 310,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Unique"],
    vendorColors: ["Noir"],
    vendorStockQty: 19,
    internalVendorPayload: { supplierCode: "AMZ-EU-FR-14", warehouseRegion: "FR-ORY" },
  },
  {
    vendorSku: "amz-home-001",
    vendorSource: "AMAZON",
    vendorCategorySlug: "home-gadgets",
    vendorUrl: "https://www.amazon.fr/dp/B0CLAMBANO5",
    vendorTitle: "Friteuse sans huile AirFryer 5,5 L écran tactile",
    vendorImages: ["https://cdn.lambano.mock/amazon/amz-home-001.webp"],
    rawAmount: 109.0,
    rawCurrency: "EUR",
    vendorWeightGrams: 4600,
    vendorParcelCategory: "BULKY",
    vendorSizes: ["5.5L"],
    vendorColors: ["Noir inox"],
    vendorStockQty: 8,
    internalVendorPayload: { supplierCode: "AMZ-EU-FR-15", warehouseRegion: "FR-ORY" },
  },

  // ========================= TIKTOK_SHOP (beauty-skincare & home-gadgets) =========================
  {
    vendorSku: "tt-beauty-001",
    vendorSource: "TIKTOK_SHOP",
    vendorCategorySlug: "beauty-skincare",
    vendorUrl: "https://shop.tiktok.com/view/product/172930001",
    vendorTitle: "Sérum éclat vitamine C 15 % + acide hyaluronique",
    vendorImages: [
      "https://cdn.lambano.mock/tiktok/tt-beauty-001-1.webp",
      "https://cdn.lambano.mock/tiktok/tt-beauty-001-2.webp",
    ],
    rawAmount: 18.5,
    rawCurrency: "EUR",
    vendorWeightGrams: 180,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["30 ml"],
    vendorColors: ["Ambre"],
    vendorStockQty: 80,
    internalVendorPayload: { supplierCode: "TTS-UK-01", warehouseRegion: "EU-WEST" },
  },
  {
    vendorSku: "tt-beauty-002",
    vendorSource: "TIKTOK_SHOP",
    vendorCategorySlug: "beauty-skincare",
    vendorUrl: "https://shop.tiktok.com/view/product/172930002",
    vendorTitle: "Brosse nettoyante visage silicone sonique rechargeable",
    vendorImages: ["https://cdn.lambano.mock/tiktok/tt-beauty-002.webp"],
    rawAmount: 24.0,
    rawCurrency: "EUR",
    vendorWeightGrams: 240,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Unique"],
    vendorColors: ["Rose poudré", "Menthe"],
    vendorStockQty: 34,
    internalVendorPayload: { supplierCode: "TTS-UK-02", warehouseRegion: "EU-WEST" },
  },
  {
    vendorSku: "tt-beauty-003",
    vendorSource: "TIKTOK_SHOP",
    vendorCategorySlug: "beauty-skincare",
    vendorUrl: "https://shop.tiktok.com/view/product/172930003",
    vendorTitle: "Coffret 4 brumes corporelles vanille & monoï",
    vendorImages: ["https://cdn.lambano.mock/tiktok/tt-beauty-003.webp"],
    rawAmount: 22.0,
    rawCurrency: "GBP",
    vendorWeightGrams: 620,
    vendorParcelCategory: "STANDARD",
    vendorSizes: ["4 x 75 ml"],
    vendorColors: ["Doré"],
    vendorStockQty: 27,
    internalVendorPayload: { supplierCode: "TTS-UK-03", warehouseRegion: "UK-LON" },
  },
  {
    vendorSku: "tt-beauty-004",
    vendorSource: "TIKTOK_SHOP",
    vendorCategorySlug: "beauty-skincare",
    vendorUrl: "https://shop.tiktok.com/view/product/172930004",
    vendorTitle: "Miroir LED de voyage tactile pliable 3 intensités",
    vendorImages: ["https://cdn.lambano.mock/tiktok/tt-beauty-004.webp"],
    rawAmount: 21.9,
    rawCurrency: "EUR",
    vendorWeightGrams: 490,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Compact"],
    vendorColors: ["Blanc nacré"],
    vendorStockQty: 15,
    internalVendorPayload: { supplierCode: "TTS-EU-04", warehouseRegion: "EU-WEST" },
  },
  {
    vendorSku: "tt-gadget-001",
    vendorSource: "TIKTOK_SHOP",
    vendorCategorySlug: "home-gadgets",
    vendorUrl: "https://shop.tiktok.com/view/product/172930005",
    vendorTitle: "Mini projecteur galaxie étoilée avec télécommande",
    vendorImages: ["https://cdn.lambano.mock/tiktok/tt-gadget-001.webp"],
    rawAmount: 29.99,
    rawCurrency: "EUR",
    vendorWeightGrams: 540,
    vendorParcelCategory: "ELECTRICAL",
    vendorSizes: ["Unique"],
    vendorColors: ["Blanc", "Noir"],
    vendorStockQty: 21,
    internalVendorPayload: { supplierCode: "TTS-EU-05", warehouseRegion: "EU-WEST" },
  },
];

function normalizeCategorySlug(category: string): string {
  return category.trim().toLowerCase();
}

function parseOffsetCursor(cursor?: string | null): number {
  if (!cursor) return 0;
  const trimmed = cursor.trim();
  if (!trimmed) return 0;
  const match = /^offset:(\d+)$/.exec(trimmed);
  if (!match) {
    return 0;
  }
  const offset = Number(match[1]);
  return Number.isInteger(offset) && offset >= 0 ? offset : 0;
}

function normalizeUrlForMatch(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`;
}

const AMAZON_ALLOWED_DOMAINS = [
  "amazon.fr",
  "amazon.com",
  "amazon.co.uk",
  "amazon.de",
  "amazon.es",
  "amazon.it",
  "amazon.ca",
  "amzn.eu",
  "amzn.to",
] as const;

function detectMarketplaceFromHost(hostname: string): MarketplaceSource | null {
  const host = hostname.toLowerCase();
  if (host === "shein.com" || host.endsWith(".shein.com")) return "SHEIN";
  if (host === "zara.com" || host.endsWith(".zara.com")) return "ZARA";
  if (AMAZON_ALLOWED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return "AMAZON";
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "TIKTOK_SHOP";
  if (host === "asos.com" || host.endsWith(".asos.com")) return "ASOS";
  return null;
}

function humanizeSlug(slug: string): string {
  const cleaned = slug
    .replace(/\.html?$/i, "")
    .replace(/-p-\d+$/i, "")
    .replace(/-p\d+$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
  if (!cleaned) return "Article importé";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const FRENCH_STOPWORDS = new Set([
  "de",
  "du",
  "des",
  "la",
  "le",
  "les",
  "un",
  "une",
  "et",
  "ou",
  "en",
  "pour",
  "avec",
  "sans",
  "moins",
  "plus",
  "cher",
  "fcfa",
  "eur",
]);

function matchesSearchToken(haystack: string, token: string): boolean {
  if (haystack.includes(token)) {
    return true;
  }
  if (token.length >= 4 && (token.endsWith("s") || token.endsWith("e"))) {
    return haystack.includes(token.slice(0, -1));
  }
  return false;
}

export class MockCatalogProvider implements CatalogProvider {
  readonly providerName = "mock";
  private readonly pageSize: number;
  private readonly syncedAtIso: string;

  constructor(options?: { pageSize?: number; now?: () => Date }) {
    this.pageSize = Math.max(1, options?.pageSize ?? DEFAULT_PAGE_SIZE);
    this.syncedAtIso = (options?.now ? options.now() : new Date()).toISOString();
  }

  private toNormalizedProduct(raw: RawVendorCatalogRecord): CatalogProduct {
    const rate = CURRENCY_TO_EUR_RATE[raw.rawCurrency] ?? 1;
    const eurCents = Math.max(1, Math.round(raw.rawAmount * rate * 100));

    return CatalogProductSchema.parse({
      id: `cat_${raw.vendorSource.toLowerCase()}_${raw.vendorSku}`,
      marketplace: raw.vendorSource,
      externalId: raw.vendorSku,
      sourceUrl: raw.vendorUrl,
      title: raw.vendorTitle,
      categorySlug: raw.vendorCategorySlug,
      images: raw.vendorImages,
      merchantPriceEurCents: eurCents,
      merchantCurrency: raw.rawCurrency,
      estimatedWeightGrams: raw.vendorWeightGrams,
      category: raw.vendorParcelCategory,
      sizes: raw.vendorSizes,
      colors: raw.vendorColors,
      available: raw.vendorStockQty > 0,
      lastSyncedAt: this.syncedAtIso,
    });
  }

  async listCategory(
    marketplace: MarketplaceSource,
    category: string,
    cursor?: string | null,
  ): Promise<CatalogCategoryPage> {
    const normalizedCategory = normalizeCategorySlug(category);
    const matches = SEEDED_VENDOR_RECORDS.filter(
      (item) =>
        item.vendorSource === marketplace &&
        (normalizedCategory === "all" || item.vendorCategorySlug === normalizedCategory),
    );

    const offset = parseOffsetCursor(cursor);
    const slice = matches.slice(offset, offset + this.pageSize);
    const nextOffset = offset + slice.length;
    const hasMore = nextOffset < matches.length;

    return CatalogCategoryPageSchema.parse({
      marketplace,
      category: normalizedCategory,
      items: slice.map((item) => this.toNormalizedProduct(item)),
      nextCursor: hasMore ? `offset:${nextOffset}` : null,
      hasMore,
    });
  }

  async getProduct(
    marketplace: MarketplaceSource,
    externalId: string,
  ): Promise<CatalogProduct | null> {
    const normalizedId = externalId.trim();
    if (!normalizedId) return null;

    const found = SEEDED_VENDOR_RECORDS.find(
      (item) => item.vendorSource === marketplace && item.vendorSku === normalizedId,
    );
    return found ? this.toNormalizedProduct(found) : null;
  }

  async parseUrl(rawUrl: string): Promise<CatalogProduct> {
    const trimmed = rawUrl.trim();
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      throw new InvalidCatalogUrlError("Le lien fourni n'est pas une URL valide.");
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new InvalidCatalogUrlError("Seuls les liens HTTP et HTTPS sont pris en charge.");
    }

    const normalizedTarget = normalizeUrlForMatch(trimmed);
    const exactMatch = SEEDED_VENDOR_RECORDS.find(
      (item) => normalizeUrlForMatch(item.vendorUrl) === normalizedTarget,
    );
    if (exactMatch) {
      return this.toNormalizedProduct(exactMatch);
    }

    const marketplace = detectMarketplaceFromHost(parsedUrl.hostname);
    if (!marketplace) {
      throw new UnsupportedCatalogMarketplaceError(
        `Le marchand « ${parsedUrl.hostname} » n'est pas pris en charge en mode mock.`,
      );
    }

    const segments = parsedUrl.pathname.split("/").filter(Boolean);
    const lastSegment = segments[segments.length - 1] ?? "article";
    const hash = deterministicHash(normalizedTarget);

    const asinMatch = /\/dp\/([A-Z0-9]{6,})/i.exec(parsedUrl.pathname);
    const asinCode = asinMatch?.[1]?.toUpperCase();
    const externalId = asinCode ?? `${marketplace.toLowerCase()}-${hash}`;

    const inferredTitle =
      marketplace === "AMAZON" && asinCode
        ? `Article Amazon (${asinCode})`
        : marketplace === "TIKTOK_SHOP"
          ? `Article TikTok Shop #${lastSegment}`
          : humanizeSlug(lastSegment);

    const isElectronics =
      /ecouteur|casque|usb|chargeur|batterie|tech|dp\//i.test(parsedUrl.pathname) ||
      marketplace === "AMAZON";
    const parcelCategory: ParcelCategory = isElectronics ? "ELECTRICAL" : "STANDARD";
    const estimatedWeightGrams =
      marketplace === "ZARA"
        ? 650
        : marketplace === "AMAZON"
          ? 420
          : marketplace === "TIKTOK_SHOP"
            ? 300
            : 360;

    const priceEurCents = 1500 + (hash % 75) * 100;

    return CatalogProductSchema.parse({
      id: `cat_${marketplace.toLowerCase()}_url_${hash}`,
      marketplace,
      externalId,
      sourceUrl: parsedUrl.toString(),
      title: inferredTitle,
      categorySlug: isElectronics ? "electronics-accessories" : "imported-url",
      images: [`https://cdn.lambano.mock/${marketplace.toLowerCase()}/${externalId}.webp`],
      merchantPriceEurCents: priceEurCents,
      merchantCurrency: "EUR",
      estimatedWeightGrams,
      category: parcelCategory,
      sizes: [],
      colors: [],
      available: true,
      lastSyncedAt: this.syncedAtIso,
    });
  }

  async search(rawInput: SearchCatalogToolInput): Promise<CatalogProduct[]> {
    const input = SearchCatalogToolInputSchema.parse(rawInput);
    const normalizedQuery = normalizeSearchText(input.query);
    const rawTokens = normalizedQuery.split(/\s+/).filter((t) => t.length >= 2);
    const significantTokens = rawTokens.filter(
      (token) => !FRENCH_STOPWORDS.has(token) && !/^\d+$/.test(token),
    );
    const tokens = significantTokens.length > 0 ? significantTokens : rawTokens;

    const candidates = SEEDED_VENDOR_RECORDS.filter((record) => record.vendorStockQty > 0)
      .map((record) => this.toNormalizedProduct(record))
      .filter((product) => {
        if (input.marketplace && product.marketplace !== input.marketplace) {
          return false;
        }
        if (input.category && product.category !== input.category) {
          return false;
        }
        if (
          input.maxPriceFcfa !== undefined &&
          eurCentsToFcfa(product.merchantPriceEurCents) > input.maxPriceFcfa
        ) {
          return false;
        }
        return true;
      });

    if (tokens.length === 0) {
      return candidates.slice(0, input.limit);
    }

    const scored = candidates
      .map((product) => {
        const haystack = normalizeSearchText(
          `${product.title} ${product.marketplace} ${product.categorySlug ?? ""} ${product.externalId} ${product.colors.join(" ")}`,
        );
        const matchCount = tokens.reduce(
          (count, token) => (matchesSearchToken(haystack, token) ? count + 1 : count),
          0,
        );
        return { product, matchCount };
      })
      .filter((entry) => entry.matchCount > 0)
      .sort((a, b) => b.matchCount - a.matchCount);

    const exactAll = scored.filter((entry) => entry.matchCount === tokens.length);
    const selected = exactAll.length > 0 ? exactAll : scored;
    return selected.slice(0, input.limit).map((entry) => entry.product);
  }
}
