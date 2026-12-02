import { Module } from "@nestjs/common";
import { CatalogController } from "./catalog.controller.js";
import { CatalogService } from "./catalog.service.js";
import {
  CATALOG_CACHE_STORE_TOKEN,
  CATALOG_CACHE_TTL_SECONDS_TOKEN,
  CATALOG_PROVIDER_TOKEN,
} from "./catalog.types.js";
import {
  createCatalogCacheStoreFromEnv,
  resolveCatalogCacheTtlSeconds,
} from "./catalog-cache.store.js";
import { resolveCatalogProvider } from "./catalog-provider.factory.js";

@Module({
  controllers: [CatalogController],
  providers: [
    {
      provide: CATALOG_PROVIDER_TOKEN,
      useFactory: () => resolveCatalogProvider(process.env),
    },
    {
      provide: CATALOG_CACHE_STORE_TOKEN,
      useFactory: () => createCatalogCacheStoreFromEnv(process.env),
    },
    {
      provide: CATALOG_CACHE_TTL_SECONDS_TOKEN,
      useFactory: () => resolveCatalogCacheTtlSeconds(process.env),
    },
    CatalogService,
  ],
  exports: [
    CatalogService,
    CATALOG_PROVIDER_TOKEN,
    CATALOG_CACHE_STORE_TOKEN,
    CATALOG_CACHE_TTL_SECONDS_TOKEN,
  ],
})
export class CatalogModule {}
