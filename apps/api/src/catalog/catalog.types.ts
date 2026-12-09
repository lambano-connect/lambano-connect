import type {
  CatalogCategoryPage,
  CatalogProduct,
  MarketplaceSource,
  SearchCatalogToolInput,
} from "@lambano/shared";

export const CATALOG_PROVIDER_TOKEN = Symbol("LAMBANO_CATALOG_PROVIDER");
export const CATALOG_CACHE_STORE_TOKEN = Symbol("LAMBANO_CATALOG_CACHE_STORE");
export const CATALOG_CACHE_TTL_SECONDS_TOKEN = Symbol("LAMBANO_CATALOG_CACHE_TTL_SECONDS");

/** Durée de mise en cache Upstash Redis par défaut : 24 heures (86 400 s). */
export const CATALOG_CACHE_TTL_SECONDS = 86_400;

export interface CatalogProvider {
  readonly providerName: string;
  listCategory(
    marketplace: MarketplaceSource,
    category: string,
    cursor?: string | null,
  ): Promise<CatalogCategoryPage>;
  getProduct(marketplace: MarketplaceSource, externalId: string): Promise<CatalogProduct | null>;
  parseUrl(url: string): Promise<CatalogProduct>;
  search?(input: SearchCatalogToolInput): Promise<CatalogProduct[]>;
}

export class InvalidCatalogUrlError extends Error {
  constructor(message = "L'URL produit fournie est invalide ou non prise en charge.") {
    super(message);
    this.name = "InvalidCatalogUrlError";
  }
}

export class UnsupportedCatalogMarketplaceError extends Error {
  constructor(message = "Cette marketplace n'est pas encore prise en charge par l'adaptateur.") {
    super(message);
    this.name = "UnsupportedCatalogMarketplaceError";
  }
}

export class CatalogProductNotFoundError extends Error {
  constructor(message = "Produit introuvable dans le catalogue fournisseur.") {
    super(message);
    this.name = "CatalogProductNotFoundError";
  }
}

export class CatalogProviderConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogProviderConfigurationError";
  }
}
