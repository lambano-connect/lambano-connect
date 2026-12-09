import crypto from "node:crypto";
import {
  type CatalogCategoryPage,
  CatalogCategoryPageSchema,
  type CatalogProduct,
  CatalogProductSchema,
  eurCentsToFcfa,
  LAMBANO_MCP_TOOLS,
  type MarketplaceSource,
  MarketplaceSourceSchema,
  type ParcelCategory,
  type ParseProductUrlToolInput,
  ParseProductUrlToolInputSchema,
  ProductUiCardSchema,
  type SearchCatalogToolInput,
  SearchCatalogToolInputSchema,
} from "@lambano/shared";
import { BadRequestException, Inject, Injectable, Logger, Optional } from "@nestjs/common";
import { type McpContext, Tool } from "@nestjs/mcp";
import { and, eq, or, sql } from "drizzle-orm";
import { DB_TOKEN } from "../db/database.module.js";
import type { Database } from "../db/index.js";
import { catalogProducts } from "../db/schema.js";
import {
  McpParseProductUrlInputSchema,
  McpParseProductUrlOutputSchema,
  McpSearchCatalogInputSchema,
  McpSearchCatalogOutputSchema,
} from "../mcp/mcp-tool-schemas.js";
import {
  CATALOG_CACHE_STORE_TOKEN,
  CATALOG_CACHE_TTL_SECONDS,
  CATALOG_CACHE_TTL_SECONDS_TOKEN,
  CATALOG_PROVIDER_TOKEN,
  type CatalogProvider,
  InvalidCatalogUrlError,
} from "./catalog.types.js";
import { type CatalogCacheStore, InMemoryCatalogCacheStore } from "./catalog-cache.store.js";

const DEFAULT_SEARCH_MARKETPLACES: readonly MarketplaceSource[] = [
  "SHEIN",
  "ZARA",
  "AMAZON",
  "TIKTOK_SHOP",
];

const ACCENT_FOLD_SOURCE = "àáâãäåçèéêëìíîïñòóôõöùúûüýÿ";
const ACCENT_FOLD_TARGET = "aaaaaaceeeeiiiinooooouuuuyy";

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function toProductUiCard(product: CatalogProduct) {
  return ProductUiCardSchema.parse({
    cardType: "product_card",
    product,
    indicativePriceFcfa: eurCentsToFcfa(product.merchantPriceEurCents),
  });
}

export interface GetProductOptions {
  bypassCache?: boolean;
}

export interface CatalogCacheMetrics {
  hits: number;
  misses: number;
  fallbacks: number;
}

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);
  private readonly primaryCache: CatalogCacheStore;
  private readonly fallbackCache = new InMemoryCatalogCacheStore();
  private readonly ttlSeconds: number;
  private metrics: CatalogCacheMetrics = { hits: 0, misses: 0, fallbacks: 0 };

  constructor(
    @Inject(CATALOG_PROVIDER_TOKEN)
    private readonly provider: CatalogProvider,
    @Optional()
    @Inject(CATALOG_CACHE_STORE_TOKEN)
    injectedCacheStore?: CatalogCacheStore,
    @Optional()
    @Inject(CATALOG_CACHE_TTL_SECONDS_TOKEN)
    injectedTtlSeconds?: number,
    @Optional()
    @Inject(DB_TOKEN)
    private readonly db?: Database | null,
  ) {
    this.primaryCache = injectedCacheStore ?? this.fallbackCache;
    this.ttlSeconds =
      typeof injectedTtlSeconds === "number" && injectedTtlSeconds > 0
        ? Math.floor(injectedTtlSeconds)
        : CATALOG_CACHE_TTL_SECONDS;
  }

  getActiveProviderName(): string {
    return this.provider.providerName;
  }

  getCacheTtlSeconds(): number {
    return this.ttlSeconds;
  }

  getCacheMetrics(): CatalogCacheMetrics {
    return { ...this.metrics };
  }

  private async readFromCache<T>(key: string): Promise<T | null> {
    try {
      return await this.primaryCache.get<T>(key);
    } catch (error) {
      this.metrics.fallbacks += 1;
      this.logger.warn(
        `Fallback mémoire lecture cache catalogue (${error instanceof Error ? error.message : String(error)})`,
      );
      return this.fallbackCache.get<T>(key);
    }
  }

  private async writeToCache<T>(key: string, value: T): Promise<void> {
    try {
      await this.primaryCache.set(key, value, this.ttlSeconds);
    } catch (error) {
      this.metrics.fallbacks += 1;
      this.logger.warn(
        `Fallback mémoire écriture cache catalogue (${error instanceof Error ? error.message : String(error)})`,
      );
      await this.fallbackCache.set(key, value, this.ttlSeconds);
    }
  }

  async listCategory(
    marketplace: MarketplaceSource,
    category: string,
    cursor?: string | null,
  ): Promise<CatalogCategoryPage> {
    const validMarketplace = MarketplaceSourceSchema.parse(marketplace);
    const normalizedCategory = category.trim().toLowerCase();
    const normalizedCursor = cursor?.trim() || "first";
    const cacheKey = `lambano:catalog:v1:${this.provider.providerName}:cat:${validMarketplace}:${normalizedCategory}:${normalizedCursor}`;

    const cached = await this.readFromCache<CatalogCategoryPage>(cacheKey);
    if (cached) {
      this.metrics.hits += 1;
      return CatalogCategoryPageSchema.parse(cached);
    }

    this.metrics.misses += 1;
    const page = CatalogCategoryPageSchema.parse(
      await this.provider.listCategory(validMarketplace, normalizedCategory, cursor ?? null),
    );
    await this.writeToCache(cacheKey, page);
    return page;
  }

  async getProduct(
    marketplace: MarketplaceSource,
    externalId: string,
    options?: GetProductOptions,
  ): Promise<CatalogProduct | null> {
    const validMarketplace = MarketplaceSourceSchema.parse(marketplace);
    const normalizedExternalId = externalId.trim();
    const cacheKey = `lambano:catalog:v1:${this.provider.providerName}:prod:${validMarketplace}:${normalizedExternalId}`;

    if (!options?.bypassCache) {
      const cached = await this.readFromCache<CatalogProduct>(cacheKey);
      if (cached) {
        this.metrics.hits += 1;
        return CatalogProductSchema.parse(cached);
      }
    }

    this.metrics.misses += 1;
    const product = await this.provider.getProduct(validMarketplace, normalizedExternalId);
    if (!product) {
      return null;
    }

    const validated = CatalogProductSchema.parse(product);
    await this.writeToCache(cacheKey, validated);
    return validated;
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

    const hash = crypto.createHash("sha256").update(parsedUrl.toString()).digest("hex");
    const cacheKey = `lambano:catalog:v1:${this.provider.providerName}:url:${hash}`;

    const cached = await this.readFromCache<CatalogProduct>(cacheKey);
    if (cached) {
      this.metrics.hits += 1;
      return CatalogProductSchema.parse(cached);
    }

    this.metrics.misses += 1;
    const parsedProduct = CatalogProductSchema.parse(await this.provider.parseUrl(trimmed));
    await this.writeToCache(cacheKey, parsedProduct);
    return parsedProduct;
  }

  async searchCatalog(rawInput: SearchCatalogToolInput): Promise<CatalogProduct[]> {
    const parsed = SearchCatalogToolInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message ?? "Paramètres de recherche invalides.";
      throw new BadRequestException(issue);
    }
    const input = parsed.data;
    const cacheHash = crypto
      .createHash("sha256")
      .update(JSON.stringify(input))
      .digest("hex")
      .slice(0, 16);
    const cacheKey = `lambano:catalog:v1:${this.provider.providerName}:search:${cacheHash}`;

    const cached = await this.readFromCache<CatalogProduct[]>(cacheKey);
    if (cached) {
      this.metrics.hits += 1;
      return cached.map((item) => CatalogProductSchema.parse(item));
    }

    this.metrics.misses += 1;
    let items: CatalogProduct[] = [];

    if (this.db) {
      const conditions = [eq(catalogProducts.available, true)];
      if (input.marketplace) {
        conditions.push(eq(catalogProducts.marketplace, input.marketplace));
      }
      if (input.category) {
        conditions.push(eq(catalogProducts.parcelCategory, input.category));
      }
      if (input.maxPriceFcfa !== undefined) {
        conditions.push(
          sql`round((${catalogProducts.merchantPriceEurCents}::numeric / 100) * 655.957) <= ${input.maxPriceFcfa}`,
        );
      }

      const tokens = normalizeSearchText(input.query)
        .split(/\s+/)
        .filter((token) => token.length >= 2);
      if (tokens.length > 0) {
        const searchableText = sql`translate(
          lower(concat_ws(' ', ${catalogProducts.title}, ${catalogProducts.marketplace}, ${catalogProducts.categorySlug}, ${catalogProducts.colors}::text)),
          ${ACCENT_FOLD_SOURCE},
          ${ACCENT_FOLD_TARGET}
        )`;
        const textCondition = or(
          ...tokens.map((token) => {
            const pattern = `%${token}%`;
            return sql`${searchableText} LIKE ${pattern}`;
          }),
        );
        if (textCondition) conditions.push(textCondition);
      }

      const dbRows = await this.db
        .select()
        .from(catalogProducts)
        .where(and(...conditions))
        .limit(100);

      if (dbRows.length > 0) {
        items = dbRows
          .map((row) =>
            CatalogProductSchema.parse({
              id: row.id,
              marketplace: row.marketplace as MarketplaceSource,
              externalId: row.externalId,
              sourceUrl: row.sourceUrl,
              title: row.title,
              categorySlug: row.categorySlug,
              images: row.images,
              merchantPriceEurCents: row.merchantPriceEurCents,
              merchantCurrency: "EUR",
              estimatedWeightGrams: row.estimatedWeightGrams ?? undefined,
              category: row.parcelCategory as ParcelCategory,
              sizes: row.sizes,
              colors: row.colors,
              available: row.available,
              lastSyncedAt: row.lastSyncedAt.toISOString(),
            }),
          )
          .filter((product) => {
            if (
              input.maxPriceFcfa !== undefined &&
              eurCentsToFcfa(product.merchantPriceEurCents) > input.maxPriceFcfa
            ) {
              return false;
            }
            if (tokens.length === 0) return true;
            const haystack = normalizeSearchText(
              `${product.title} ${product.marketplace} ${product.categorySlug ?? ""} ${product.colors.join(" ")}`,
            );
            return tokens.some((token) => haystack.includes(token));
          })
          .slice(0, input.limit);
      }
    }

    if (items.length === 0) {
      if (this.provider.search) {
        items = (await this.provider.search(input)).map((item) => CatalogProductSchema.parse(item));
      } else {
        const targetMarkets = input.marketplace ? [input.marketplace] : DEFAULT_SEARCH_MARKETPLACES;
        const pages = await Promise.all(
          targetMarkets.map((market) => this.listCategory(market, "all", null)),
        );
        const tokens = normalizeSearchText(input.query)
          .split(/\s+/)
          .filter((token) => token.length >= 2);
        items = pages
          .flatMap((page) => page.items)
          .filter((product) => {
            if (!product.available) return false;
            if (input.category && product.category !== input.category) return false;
            if (
              input.maxPriceFcfa !== undefined &&
              eurCentsToFcfa(product.merchantPriceEurCents) > input.maxPriceFcfa
            ) {
              return false;
            }
            if (tokens.length === 0) return true;
            const haystack = normalizeSearchText(
              `${product.title} ${product.marketplace} ${product.categorySlug ?? ""} ${product.colors.join(" ")}`,
            );
            return tokens.some((token) => haystack.includes(token));
          })
          .slice(0, input.limit);
      }
    }

    await this.writeToCache(cacheKey, items);
    return items;
  }

  @Tool({
    name: LAMBANO_MCP_TOOLS.search_catalog.name,
    description: LAMBANO_MCP_TOOLS.search_catalog.descriptionFr,
    inputSchema: McpSearchCatalogInputSchema,
    outputSchema: McpSearchCatalogOutputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
  })
  async searchCatalogTool(input: SearchCatalogToolInput, _ctx: McpContext) {
    const items = await this.searchCatalog(input);
    return {
      items,
      totalCount: items.length,
      cards: items.map(toProductUiCard),
    };
  }

  @Tool({
    name: LAMBANO_MCP_TOOLS.parse_product_url.name,
    description: LAMBANO_MCP_TOOLS.parse_product_url.descriptionFr,
    inputSchema: McpParseProductUrlInputSchema,
    outputSchema: McpParseProductUrlOutputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
  })
  async parseProductUrlTool(input: ParseProductUrlToolInput, _ctx: McpContext) {
    const valid = ParseProductUrlToolInputSchema.parse(input);
    const product = await this.parseUrl(valid.url);
    return {
      product,
      card: toProductUiCard(product),
    };
  }
}
