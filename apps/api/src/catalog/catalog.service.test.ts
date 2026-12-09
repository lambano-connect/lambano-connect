import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "../db/index.js";
import { CatalogModule } from "./catalog.module.js";
import { CatalogService } from "./catalog.service.js";
import {
  CATALOG_CACHE_TTL_SECONDS,
  CATALOG_PROVIDER_TOKEN,
  type CatalogProvider,
  CatalogProviderConfigurationError,
  InvalidCatalogUrlError,
} from "./catalog.types.js";
import {
  type CatalogCacheStore,
  InMemoryCatalogCacheStore,
  UpstashRestCatalogCacheStore,
} from "./catalog-cache.store.js";
import { resolveCatalogProvider } from "./catalog-provider.factory.js";
import { MockCatalogProvider } from "./mock-catalog.provider.js";

describe("CatalogService, Cache Upstash 24h & Factory Env (#11)", () => {
  it("met en cache pendant 24h (86 400 s) et réduit les appels fournisseur avant expiration", async () => {
    let nowMs = 1_764_000_000_000;
    const cache = new InMemoryCatalogCacheStore(() => nowMs);
    const underlying = new MockCatalogProvider({ pageSize: 3 });

    const listSpy = vi.spyOn(underlying, "listCategory");
    const getSpy = vi.spyOn(underlying, "getProduct");
    const parseSpy = vi.spyOn(underlying, "parseUrl");

    const service = new CatalogService(underlying, cache, CATALOG_CACHE_TTL_SECONDS);

    // 1. Premier appel listCategory -> miss (1 appel fournisseur)
    const firstPage = await service.listCategory("SHEIN", "women-dresses", null);
    expect(firstPage.items).toHaveLength(3);
    expect(listSpy).toHaveBeenCalledTimes(1);

    // 2. Plusieurs appels avant 24h (+86 399 s) -> hits cache (toujours 1 appel fournisseur)
    nowMs += 86_399 * 1000;
    for (let i = 0; i < 5; i += 1) {
      await service.listCategory("SHEIN", "women-dresses", null);
    }
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(service.getCacheMetrics().hits).toBe(5);

    // 3. Expiration après 24h (+2 s -> 86 401 s) -> miss (2e appel fournisseur)
    nowMs += 2000;
    await service.listCategory("SHEIN", "women-dresses", null);
    expect(listSpy).toHaveBeenCalledTimes(2);

    // 4. getProduct : cache hit puis bypassCache = true pour revérification pré-achat
    await service.getProduct("ZARA", "zr-jkt-001");
    await service.getProduct("ZARA", "zr-jkt-001");
    expect(getSpy).toHaveBeenCalledTimes(1);

    await service.getProduct("ZARA", "zr-jkt-001", { bypassCache: true });
    expect(getSpy).toHaveBeenCalledTimes(2);

    // 5. parseUrl : cache 24h + rejet URL invalide sans toucher au fournisseur
    await service.parseUrl("https://www.amazon.fr/dp/B0CLAMBANO1");
    await service.parseUrl("https://www.amazon.fr/dp/B0CLAMBANO1");
    expect(parseSpy).toHaveBeenCalledTimes(1);

    await expect(service.parseUrl("invalid-url")).rejects.toThrow(InvalidCatalogUrlError);
  });

  it("envoie les commandes SET EX 86400 et GET via UpstashRestCatalogCacheStore /pipeline", async () => {
    const requests: Array<{ url: string; auth: string | null; body: unknown }> = [];
    const memoryBacking = new Map<string, string>();

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const headers = new Headers(init?.headers);
      const commands = JSON.parse(String(init?.body ?? "[]")) as Array<Array<string | number>>;
      requests.push({ url, auth: headers.get("authorization"), body: commands });

      const results = commands.map((cmd) => {
        if (cmd[0] === "SET") {
          memoryBacking.set(String(cmd[1]), String(cmd[2]));
          return { result: "OK" };
        }
        if (cmd[0] === "GET") {
          return { result: memoryBacking.get(String(cmd[1])) ?? null };
        }
        if (cmd[0] === "DEL") {
          memoryBacking.delete(String(cmd[1]));
          return { result: 1 };
        }
        return { result: null };
      });

      return new Response(JSON.stringify(results), { status: 200 });
    };

    const upstash = new UpstashRestCatalogCacheStore(
      "https://lambano-cache.upstash.io/",
      "upstash-secret-token",
      mockFetch,
    );
    const service = new CatalogService(new MockCatalogProvider(), upstash, 86_400);

    const first = await service.getProduct("AMAZON", "amz-elec-001");
    const second = await service.getProduct("AMAZON", "amz-elec-001");

    expect(first?.externalId).toBe("amz-elec-001");
    expect(second?.externalId).toBe("amz-elec-001");
    expect(requests).toHaveLength(3); // GET miss, SET EX 86400, GET hit
    expect(requests[0]?.url).toBe("https://lambano-cache.upstash.io/pipeline");
    expect(requests[0]?.auth).toBe("Bearer upstash-secret-token");
    expect(requests[1]?.body).toEqual([
      ["SET", "lambano:catalog:v1:mock:prod:AMAZON:amz-elec-001", expect.any(String), "EX", 86_400],
    ]);
  });

  it("bascule vers le cache mémoire si le store Upstash/Redis échoue", async () => {
    const failingStore: CatalogCacheStore = {
      async get() {
        throw new Error("Upstash timeout");
      },
      async set() {
        throw new Error("Upstash write error");
      },
      async delete() {
        throw new Error("Upstash delete error");
      },
    };

    const service = new CatalogService(new MockCatalogProvider(), failingStore);
    const first = await service.getProduct("TIKTOK_SHOP", "tt-beauty-001");
    const second = await service.getProduct("TIKTOK_SHOP", "tt-beauty-001");

    expect(first?.externalId).toBe("tt-beauty-001");
    expect(second?.externalId).toBe("tt-beauty-001");
    expect(service.getCacheMetrics().fallbacks).toBeGreaterThanOrEqual(2);
  });

  it("sélectionne le fournisseur via CATALOG_PROVIDER et permet le remplacement par DI sans modifier CatalogService", async () => {
    const defaultProvider = resolveCatalogProvider({});
    expect(defaultProvider.providerName).toBe("mock");

    const explicitMock = resolveCatalogProvider({ CATALOG_PROVIDER: "mock" });
    expect(explicitMock.providerName).toBe("mock");

    expect(() => resolveCatalogProvider({ CATALOG_PROVIDER: "setalabs" })).toThrow(
      CatalogProviderConfigurationError,
    );
    expect(() => resolveCatalogProvider({ CATALOG_PROVIDER: "unknown_vendor" })).toThrow(
      CatalogProviderConfigurationError,
    );

    const customProvider: CatalogProvider = {
      providerName: "custom-stub",
      async listCategory(marketplace, category) {
        return { marketplace, category, items: [], nextCursor: null, hasMore: false };
      },
      async getProduct() {
        return null;
      },
      async parseUrl(url) {
        return {
          id: "custom_1",
          marketplace: "OTHER",
          externalId: "ext_1",
          sourceUrl: url,
          title: "Custom Adapter Product",
          images: ["https://cdn.example.com/custom.webp"],
          merchantPriceEurCents: 1500,
          merchantCurrency: "EUR",
          category: "STANDARD",
          sizes: [],
          colors: [],
          available: true,
          lastSyncedAt: new Date().toISOString(),
        };
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [CatalogModule],
    })
      .overrideProvider(CATALOG_PROVIDER_TOKEN)
      .useValue(customProvider)
      .compile();

    const service = moduleRef.get(CatalogService);
    expect(service.getActiveProviderName()).toBe("custom-stub");
    const parsed = await service.parseUrl("https://example.org/p1");
    expect(parsed.id).toBe("custom_1");
    await moduleRef.close();
  });

  it("génère un filtre SQL insensible aux accents pour les produits persistés", async () => {
    let whereSql = "";
    let whereParams: unknown[] = [];
    const db = {
      select: () => ({
        from: () => ({
          where: (condition: Parameters<PgDialect["sqlToQuery"]>[0]) => ({
            limit: async () => {
              const query = new PgDialect().sqlToQuery(condition);
              whereSql = query.sql;
              whereParams = query.params;
              return [
                {
                  id: "cat_shein_scarf-001",
                  marketplace: "SHEIN",
                  externalId: "scarf-001",
                  sourceUrl: "https://fr.shein.com/echarpe.html",
                  title: "Écharpe mérinos",
                  categorySlug: "accessoires",
                  images: ["https://cdn.lambano.mock/shein/scarf-001.webp"],
                  merchantPriceEurCents: 2500,
                  estimatedWeightGrams: 180,
                  parcelCategory: "STANDARD",
                  sizes: [],
                  colors: [],
                  available: true,
                  lastSyncedAt: new Date("2026-12-03T08:00:00.000Z"),
                },
              ];
            },
          }),
        }),
      }),
    } as unknown as Database;
    const service = new CatalogService(new MockCatalogProvider(), undefined, undefined, db);

    const results = await service.searchCatalog({ query: "écharpe", limit: 20 });

    expect(results.map((product) => product.title)).toEqual(["Écharpe mérinos"]);
    expect(whereSql).toContain("translate(");
    expect(whereSql).toContain("LIKE");
    expect(whereParams).toContain("àáâãäåçèéêëìíîïñòóôõöùúûüýÿ");
    expect(whereParams).toContain("aaaaaaceeeeiiiinooooouuuuyy");
    expect(whereParams).toContain("%echarpe%");
  });
});
