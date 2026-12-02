import crypto from "node:crypto";
import {
  type CatalogCategoryPage,
  CatalogCategoryPageSchema,
  type CatalogProduct,
  CatalogProductSchema,
  type MarketplaceSource,
  MarketplaceSourceSchema,
} from "@lambano/shared";
import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import {
  CATALOG_CACHE_STORE_TOKEN,
  CATALOG_CACHE_TTL_SECONDS,
  CATALOG_CACHE_TTL_SECONDS_TOKEN,
  CATALOG_PROVIDER_TOKEN,
  type CatalogProvider,
  InvalidCatalogUrlError,
} from "./catalog.types.js";
import { type CatalogCacheStore, InMemoryCatalogCacheStore } from "./catalog-cache.store.js";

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
}
