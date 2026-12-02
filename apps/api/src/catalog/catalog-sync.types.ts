import type { CatalogProduct, MarketplaceSource, ParcelCategory } from "@lambano/shared";

/**
 * Interfaces du job de synchronisation catalogue (Sprint 2 : contrat + documentation uniquement).
 * L'implémentation QStash / Cron (ou BullMQ sur Hetzner en Phase 2) consommera ces contrats.
 */
export interface CatalogSyncTarget {
  marketplace: MarketplaceSource;
  categorySlug: string;
  parcelCategory?: ParcelCategory;
}

export interface CatalogSyncBatchRequest {
  target: CatalogSyncTarget;
  cursor: string | null;
  batchSize: number;
  syncRunId: string;
  syncStartedAtIso: string;
  maxDurationMs: number;
}

export interface CatalogSyncBatchResult {
  syncRunId: string;
  marketplace: MarketplaceSource;
  categorySlug: string;
  processedCount: number;
  upsertedCount: number;
  markedUnavailableCount: number;
  nextCursor: string | null;
  hasMore: boolean;
  durationMs: number;
}

export interface CatalogSyncRepository {
  /**
   * Upsert idempotent par la contrainte unique `(marketplace, external_id)`
   * (`catalog_product_marketplace_ext_idx`), mettant à jour `last_synced_at`.
   */
  upsertProductsBatch(
    products: readonly CatalogProduct[],
    syncStartedAt: Date,
  ): Promise<{ upsertedCount: number }>;

  /**
   * Marque `available = false` les produits d'une catégorie qui n'ont pas été revus
   * depuis `syncStartedAt` (aucun DELETE afin de préserver les FK `cart_item` / `order_item`).
   */
  markDisappearedUnavailable(params: {
    marketplace: MarketplaceSource;
    categorySlug: string;
    syncStartedAt: Date;
  }): Promise<{ markedUnavailableCount: number }>;
}

export interface CatalogSyncJob {
  runBatch(request: CatalogSyncBatchRequest): Promise<CatalogSyncBatchResult>;
}
