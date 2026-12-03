import {
  type CatalogCategoryPage,
  CatalogCategoryPageSchema,
  type CatalogProduct,
  CatalogProductSchema,
  type MarketplaceSource,
  MarketplaceSourceSchema,
  ParseCatalogUrlRequestSchema,
} from "@lambano/shared";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";

export const STORE_MARKETPLACES: ReadonlyArray<{
  id: MarketplaceSource;
  label: string;
  tagline: string;
  defaultCategory: string;
}> = [
  {
    id: "SHEIN",
    label: "Shein",
    tagline: "Mode femme, robes & accessoires tendance",
    defaultCategory: "women-dresses",
  },
  {
    id: "ZARA",
    label: "Zara",
    tagline: "Prêt-à-porter, vestes & chaussures",
    defaultCategory: "men-jackets",
  },
  {
    id: "AMAZON",
    label: "Amazon",
    tagline: "Électronique, maison & essentiels du quotidien",
    defaultCategory: "electronics-accessories",
  },
  {
    id: "TIKTOK_SHOP",
    label: "TikTok Shop",
    tagline: "Beauté virale, soins & gadgets pratiques",
    defaultCategory: "beauty-skincare",
  },
];

export const FEATURED_CATEGORIES: ReadonlyArray<{
  slug: string;
  label: string;
  marketplace: MarketplaceSource;
  description: string;
}> = [
  {
    slug: "women-dresses",
    label: "Robes & tenues",
    marketplace: "SHEIN",
    description: "Coupes fluides, soirées et tenues de tous les jours.",
  },
  {
    slug: "accessories-bags",
    label: "Sacs & accessoires",
    marketplace: "SHEIN",
    description: "Sacs à main, pochettes et finitions soignées.",
  },
  {
    slug: "men-jackets",
    label: "Vestes & manteaux",
    marketplace: "ZARA",
    description: "Coupes structurées et pièces de saison.",
  },
  {
    slug: "shoes-sneakers",
    label: "Chaussures & sneakers",
    marketplace: "ZARA",
    description: "Modèles urbains et confortables.",
  },
  {
    slug: "electronics-accessories",
    label: "Tech & accessoires",
    marketplace: "AMAZON",
    description: "Chargeurs rapides, audio et périphériques utiles.",
  },
  {
    slug: "beauty-skincare",
    label: "Beauté & soins",
    marketplace: "TIKTOK_SHOP",
    description: "Soins visage et indispensables beauté.",
  },
  {
    slug: "home-gadgets",
    label: "Maison & gadgets",
    marketplace: "AMAZON",
    description: "Objets malins pour la maison et la cuisine.",
  },
];

export interface CatalogClientDeps {
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  slowThresholdMs?: number;
  timeoutMs?: number;
  onSlowConnection?: (isSlow: boolean) => void;
}

export interface CatalogCategoryFetchResult {
  page: CatalogCategoryPage | null;
  apiReachable: boolean;
  error: string | null;
}

export interface CatalogProductFetchResult {
  product: CatalogProduct | null;
  notFound: boolean;
  apiReachable: boolean;
  error: string | null;
}

export interface CatalogSearchResult {
  items: CatalogProduct[];
  parsedProduct: CatalogProduct | null;
  apiReachable: boolean;
  error: string | null;
}

export function getMarketplaceLabel(marketplace: MarketplaceSource): string {
  const found = STORE_MARKETPLACES.find((entry) => entry.id === marketplace);
  if (found) {
    return found.label;
  }
  return marketplace === "ASOS" ? "ASOS" : "Autre boutique";
}

export function getCategoryLabel(slug: string): string {
  if (slug === "all") {
    return "Tout le catalogue";
  }
  return FEATURED_CATEGORIES.find((category) => category.slug === slug)?.label ?? slug;
}

export function parseCatalogProductId(
  rawId: string,
  queryMarketplace?: string,
  queryExternalId?: string,
): { marketplace: MarketplaceSource; externalId: string } | null {
  if (queryMarketplace && queryExternalId) {
    const parsedMarket = MarketplaceSourceSchema.safeParse(queryMarketplace.toUpperCase());
    if (parsedMarket.success && queryExternalId.trim().length > 0) {
      return {
        marketplace: parsedMarket.data,
        externalId: queryExternalId.trim(),
      };
    }
  }

  const trimmed = decodeURIComponent(rawId).trim();
  const doubleDashMatch = trimmed.match(/^([A-Z_]+)--(.+)$/);
  if (doubleDashMatch?.[1] && doubleDashMatch[2]) {
    const parsedMarket = MarketplaceSourceSchema.safeParse(doubleDashMatch[1].toUpperCase());
    if (parsedMarket.success) {
      return {
        marketplace: parsedMarket.data,
        externalId: doubleDashMatch[2],
      };
    }
  }

  if (trimmed.toLowerCase().startsWith("cat_")) {
    const remainder = trimmed.slice(4);
    const knownMarkets = [...MarketplaceSourceSchema.options].sort((a, b) => b.length - a.length);
    for (const market of knownMarkets) {
      const prefix = `${market.toLowerCase()}_`;
      if (remainder.toLowerCase().startsWith(prefix)) {
        const externalId = remainder.slice(prefix.length);
        if (externalId.length > 0) {
          return {
            marketplace: market,
            externalId,
          };
        }
      }
    }
  }

  return null;
}

export async function fetchCategoryPage(
  marketplace: MarketplaceSource,
  category: string,
  cursor?: string | null,
  deps: CatalogClientDeps = {},
): Promise<CatalogCategoryFetchResult> {
  const params = new URLSearchParams();
  if (cursor) {
    params.set("cursor", cursor);
  }
  const queryString = params.toString();
  const path = `/catalog/categories/${encodeURIComponent(marketplace)}/${encodeURIComponent(category)}${queryString ? `?${queryString}` : ""}`;

  try {
    const { response } = await apiFetchRaw(path, {
      method: "GET",
      includeAuth: false,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    if (!response.ok) {
      return {
        page: null,
        apiReachable: true,
        error: `Impossible de charger cette catégorie (code ${response.status}).`,
      };
    }

    const raw = await parseJsonSafely<unknown>(response);
    const parsed = CatalogCategoryPageSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        page: null,
        apiReachable: true,
        error: "Réponse catalogue inattendue.",
      };
    }

    return {
      page: parsed.data,
      apiReachable: true,
      error: null,
    };
  } catch (error) {
    return {
      page: null,
      apiReachable: false,
      error:
        error instanceof ApiHttpError
          ? error.message
          : "Le catalogue en ligne est momentanément inaccessible.",
    };
  }
}

export async function fetchCategoryAcrossMarketplaces(
  category: string,
  marketplaceFilter?: string,
  cursor?: string | null,
  deps: CatalogClientDeps = {},
): Promise<{
  items: CatalogProduct[];
  activeMarketplace: MarketplaceSource | null;
  nextCursor: string | null;
  hasMore: boolean;
  apiReachable: boolean;
  error: string | null;
}> {
  if (marketplaceFilter && marketplaceFilter !== "ALL") {
    const parsedMarket = MarketplaceSourceSchema.safeParse(marketplaceFilter.toUpperCase());
    if (parsedMarket.success) {
      const result = await fetchCategoryPage(parsedMarket.data, category, cursor, deps);
      return {
        items: result.page?.items ?? [],
        activeMarketplace: parsedMarket.data,
        nextCursor: result.page?.nextCursor ?? null,
        hasMore: result.page?.hasMore ?? false,
        apiReachable: result.apiReachable,
        error: result.error,
      };
    }
  }

  const results = await Promise.all(
    STORE_MARKETPLACES.map((entry) => fetchCategoryPage(entry.id, category, null, deps)),
  );

  const items: CatalogProduct[] = [];
  let anyReachable = false;
  let firstError: string | null = null;

  for (const result of results) {
    if (result.apiReachable) {
      anyReachable = true;
    }
    if (result.page) {
      items.push(...result.page.items);
    } else if (!firstError && result.error) {
      firstError = result.error;
    }
  }

  return {
    items,
    activeMarketplace: null,
    nextCursor: null,
    hasMore: false,
    apiReachable: anyReachable,
    error: items.length > 0 ? null : firstError,
  };
}

export async function fetchMarketplaceHighlights(deps: CatalogClientDeps = {}): Promise<{
  items: CatalogProduct[];
  apiReachable: boolean;
  error: string | null;
}> {
  const results = await Promise.all(
    STORE_MARKETPLACES.map((entry) =>
      fetchCategoryPage(entry.id, entry.defaultCategory, null, deps),
    ),
  );

  const items: CatalogProduct[] = [];
  let apiReachable = false;
  let firstError: string | null = null;

  for (const result of results) {
    if (result.apiReachable) {
      apiReachable = true;
    }
    if (result.page?.items[0]) {
      items.push(result.page.items[0]);
    } else if (!firstError && result.error) {
      firstError = result.error;
    }
  }

  return {
    items,
    apiReachable,
    error: apiReachable ? null : (firstError ?? "Le catalogue est momentanément hors ligne."),
  };
}

export async function fetchProductById(
  rawId: string,
  queryMarketplace?: string,
  queryExternalId?: string,
  deps: CatalogClientDeps = {},
): Promise<CatalogProductFetchResult> {
  const parsedId = parseCatalogProductId(rawId, queryMarketplace, queryExternalId);
  if (!parsedId) {
    return {
      product: null,
      notFound: true,
      apiReachable: true,
      error: "Identifiant produit invalide.",
    };
  }

  const path = `/catalog/products/${encodeURIComponent(parsedId.marketplace)}/${encodeURIComponent(parsedId.externalId)}`;

  try {
    const { response } = await apiFetchRaw(path, {
      method: "GET",
      includeAuth: false,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    if (response.status === 404) {
      return {
        product: null,
        notFound: true,
        apiReachable: true,
        error: "Produit introuvable dans le catalogue.",
      };
    }

    if (!response.ok) {
      return {
        product: null,
        notFound: false,
        apiReachable: true,
        error: `Impossible de récupérer ce produit (code ${response.status}).`,
      };
    }

    const raw = await parseJsonSafely<unknown>(response);
    const parsed = CatalogProductSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        product: null,
        notFound: false,
        apiReachable: true,
        error: "Format de fiche produit inattendu.",
      };
    }

    return {
      product: parsed.data,
      notFound: false,
      apiReachable: true,
      error: null,
    };
  } catch (error) {
    return {
      product: null,
      notFound: false,
      apiReachable: false,
      error:
        error instanceof ApiHttpError
          ? error.message
          : "Le catalogue est temporairement hors ligne. Réessaie dans quelques instants.",
    };
  }
}

export async function parseCatalogUrl(
  productUrl: string,
  deps: CatalogClientDeps = {},
): Promise<CatalogProductFetchResult> {
  const validated = ParseCatalogUrlRequestSchema.safeParse({ url: productUrl });
  if (!validated.success) {
    const rawMessage = validated.error.issues[0]?.message;
    const errorMessage =
      !rawMessage || rawMessage === "Veuillez fournir une URL produit valide."
        ? "Indique une URL produit valide."
        : rawMessage;
    return {
      product: null,
      notFound: false,
      apiReachable: true,
      error: errorMessage,
    };
  }

  try {
    const { response } = await apiFetchRaw("/catalog/parse-url", {
      method: "POST",
      body: { url: validated.data.url },
      includeAuth: false,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    if (!response.ok) {
      const body = await parseJsonSafely<{ message?: string }>(response);
      return {
        product: null,
        notFound: response.status === 404,
        apiReachable: true,
        error: body?.message ?? "Ce lien n'a pas encore pu être analysé automatiquement.",
      };
    }

    const raw = await parseJsonSafely<unknown>(response);
    const parsed = CatalogProductSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        product: null,
        notFound: false,
        apiReachable: true,
        error: "Réponse invalide lors de l'analyse du lien.",
      };
    }

    return {
      product: parsed.data,
      notFound: false,
      apiReachable: true,
      error: null,
    };
  } catch (error) {
    return {
      product: null,
      notFound: false,
      apiReachable: false,
      error:
        error instanceof ApiHttpError
          ? error.message
          : "Impossible d'analyser ce lien pour le moment. Vérifie ta connexion.",
    };
  }
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

async function fetchAllMarketplaceItems(
  marketplace: MarketplaceSource,
  deps: CatalogClientDeps = {},
): Promise<{ items: CatalogProduct[]; apiReachable: boolean }> {
  const collected: CatalogProduct[] = [];
  let cursor: string | null = null;
  let apiReachable = false;

  for (let pageIndex = 0; pageIndex < 6; pageIndex += 1) {
    const result = await fetchCategoryPage(marketplace, "all", cursor, deps);
    if (result.apiReachable) {
      apiReachable = true;
    }
    if (!result.page) {
      break;
    }
    collected.push(...result.page.items);
    if (!result.page.hasMore || !result.page.nextCursor) {
      break;
    }
    cursor = result.page.nextCursor;
  }

  return { items: collected, apiReachable };
}

export async function searchCatalog(
  options: { query?: string; marketplace?: string },
  deps: CatalogClientDeps = {},
): Promise<CatalogSearchResult> {
  const trimmedQuery = options.query?.trim() ?? "";

  if (/^https?:\/\//i.test(trimmedQuery)) {
    const parsed = await parseCatalogUrl(trimmedQuery, deps);
    return {
      items: parsed.product ? [parsed.product] : [],
      parsedProduct: parsed.product,
      apiReachable: parsed.apiReachable,
      error: parsed.error,
    };
  }

  const parsedMarket = options.marketplace
    ? MarketplaceSourceSchema.safeParse(options.marketplace.toUpperCase())
    : null;
  const targetMarketplaces = parsedMarket?.success
    ? [parsedMarket.data]
    : STORE_MARKETPLACES.map((m) => m.id);

  const results = await Promise.all(
    targetMarketplaces.map((marketplace) => fetchAllMarketplaceItems(marketplace, deps)),
  );

  const allItems: CatalogProduct[] = [];
  let anyReachable = false;
  for (const result of results) {
    if (result.apiReachable) {
      anyReachable = true;
    }
    allItems.push(...result.items);
  }

  const normalizedQuery = normalizeSearchText(trimmedQuery);
  const filtered = normalizedQuery
    ? allItems.filter((item) => {
        const haystack = normalizeSearchText(
          `${item.title} ${item.marketplace} ${item.categorySlug ?? ""} ${item.externalId} ${item.colors.join(" ")}`,
        );
        return haystack.includes(normalizedQuery);
      })
    : allItems;

  return {
    items: filtered,
    parsedProduct: null,
    apiReachable: anyReachable,
    error: anyReachable ? null : "Le catalogue est momentanément hors ligne.",
  };
}
