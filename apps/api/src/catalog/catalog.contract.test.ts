import "reflect-metadata";
import { CatalogProductSchema, type MarketplaceSource } from "@lambano/shared";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AppModule } from "../app.module.js";
import { AUDIT_LOG_WRITER_TOKEN, InMemoryAuditLogWriter } from "../auth/audit-log.service.js";
import type { CreateAuthDependencies } from "../auth/auth.config.js";
import { AUTH_OPTIONS_TOKEN } from "../auth/auth.service.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "../auth/rate-limiter.service.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import {
  type CatalogProvider,
  InvalidCatalogUrlError,
  UnsupportedCatalogMarketplaceError,
} from "./catalog.types.js";
import { MockCatalogProvider } from "./mock-catalog.provider.js";

const PRIMARY_CATEGORIES: Array<{ marketplace: MarketplaceSource; category: string }> = [
  { marketplace: "SHEIN", category: "women-dresses" },
  { marketplace: "ZARA", category: "men-jackets" },
  { marketplace: "AMAZON", category: "electronics-accessories" },
  { marketplace: "TIKTOK_SHOP", category: "beauty-skincare" },
];

const SAMPLE_URLS: Array<{ marketplace: MarketplaceSource; url: string }> = [
  { marketplace: "SHEIN", url: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html" },
  { marketplace: "ZARA", url: "https://www.zara.com/fr/fr/manteau-laine-double-p04349999.html" },
  { marketplace: "AMAZON", url: "https://www.amazon.fr/dp/B0CLAMBANO1" },
  { marketplace: "TIKTOK_SHOP", url: "https://shop.tiktok.com/view/product/172930001" },
];

const LEAKED_VENDOR_KEYS = [
  "vendorSku",
  "vendorSource",
  "rawAmount",
  "rawCurrency",
  "vendorStockQty",
  "internalVendorPayload",
];

function runCatalogProviderContractTests(name: string, factory: () => CatalogProvider) {
  describe(`CatalogProvider Contract Suite (${name})`, () => {
    it("pagine listCategory sans doublon et normalise chaque élément vers CatalogProductSchema sur les 4 marketplaces", async () => {
      const provider = factory();

      for (const { marketplace, category } of PRIMARY_CATEGORIES) {
        const seenExternalIds = new Set<string>();
        let cursor: string | null = null;
        let pageCount = 0;

        while (true) {
          const page = await provider.listCategory(marketplace, category, cursor);
          pageCount += 1;
          expect(page.marketplace).toBe(marketplace);
          expect(page.category).toBe(category);
          expect(page.items.length).toBeGreaterThan(0);

          for (const item of page.items) {
            const parsed = CatalogProductSchema.parse(item);
            expect(parsed.marketplace).toBe(marketplace);
            expect(parsed.merchantPriceEurCents).toBeGreaterThan(0);
            expect(parsed.images.length).toBeGreaterThanOrEqual(1);
            expect(seenExternalIds.has(parsed.externalId)).toBe(false);
            seenExternalIds.add(parsed.externalId);

            for (const leaked of LEAKED_VENDOR_KEYS) {
              expect(item).not.toHaveProperty(leaked);
            }
          }

          if (!page.hasMore) {
            expect(page.nextCursor).toBeNull();
            break;
          }
          expect(page.nextCursor).toBeTruthy();
          cursor = page.nextCursor;
          if (pageCount > 10) {
            throw new Error("Pagination infinie détectée dans listCategory");
          }
        }

        expect(pageCount).toBeGreaterThanOrEqual(2);
        expect(seenExternalIds.size).toBeGreaterThanOrEqual(4);
      }
    });

    it("getProduct retourne le produit à jour, signale les ruptures de stock et retourne null si absent", async () => {
      const provider = factory();

      const zaraJacket = await provider.getProduct("ZARA", "zr-jkt-001");
      expect(zaraJacket).not.toBeNull();
      expect(zaraJacket?.available).toBe(true);
      expect(zaraJacket?.merchantPriceEurCents).toBe(5995);

      const outOfStock = await provider.getProduct("SHEIN", "sh-dress-005");
      expect(outOfStock).not.toBeNull();
      expect(outOfStock?.available).toBe(false);

      const usdNormalized = await provider.getProduct("AMAZON", "amz-elec-003");
      expect(usdNormalized).not.toBeNull();
      expect(usdNormalized?.merchantCurrency).toBe("USD");
      expect(usdNormalized?.merchantPriceEurCents).toBe(4140);

      const missing = await provider.getProduct("AMAZON", "unknown-id-404");
      expect(missing).toBeNull();
    });

    it("parseUrl extrait un CatalogProduct normalisé pour Shein, Zara, Amazon, TikTok Shop et rejette les URL invalides", async () => {
      const provider = factory();

      for (const sample of SAMPLE_URLS) {
        const product = await provider.parseUrl(sample.url);
        const parsed = CatalogProductSchema.parse(product);
        expect(parsed.marketplace).toBe(sample.marketplace);
        expect(parsed.title.length).toBeGreaterThan(2);
        expect(parsed.merchantPriceEurCents).toBeGreaterThan(0);
        expect(parsed.images.length).toBeGreaterThanOrEqual(1);
        for (const leaked of LEAKED_VENDOR_KEYS) {
          expect(product).not.toHaveProperty(leaked);
        }
      }

      await expect(provider.parseUrl("not-a-valid-url")).rejects.toThrow(InvalidCatalogUrlError);
      await expect(provider.parseUrl("ftp://example.com/item")).rejects.toThrow(
        InvalidCatalogUrlError,
      );
      await expect(provider.parseUrl("https://unknown-merchant.invalid/item/1")).rejects.toThrow(
        UnsupportedCatalogMarketplaceError,
      );
      await expect(
        provider.parseUrl("https://evil.amazon.attacker.com/dp/B0CLAMBANO1"),
      ).rejects.toThrow(UnsupportedCatalogMarketplaceError);
    });
  });
}

runCatalogProviderContractTests(
  "MockCatalogProvider",
  () => new MockCatalogProvider({ pageSize: 3 }),
);

describe("CatalogController HTTP endpoints (@Public)", () => {
  let app: NestNodeApplication;

  beforeAll(async () => {
    const authOverrides: Partial<CreateAuthDependencies> = {
      secret: "test-secret-lambano-connect-32-chars-minimum",
      baseURL: "http://localhost:4000",
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DB_CONNECTION_TOKEN)
      .useValue(null)
      .overrideProvider(DB_TOKEN)
      .useValue(null)
      .overrideProvider(AUTH_OPTIONS_TOKEN)
      .useValue(authOverrides)
      .overrideProvider(AUDIT_LOG_WRITER_TOKEN)
      .useValue(new InMemoryAuditLogWriter())
      .overrideProvider(RATE_LIMIT_STORE_TOKEN)
      .useValue(new InMemoryRateLimitStore())
      .compile();

    app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("expose GET /catalog/categories, GET /catalog/products et POST /catalog/parse-url sans authentification", async () => {
    const catRes = await app.inject({
      method: "GET",
      url: "/catalog/categories/SHEIN/women-dresses",
    });
    expect(catRes.statusCode).toBe(200);
    const page = catRes.json() as { items: unknown[]; hasMore: boolean; nextCursor: string | null };
    expect(page.items).toHaveLength(3);
    expect(page.hasMore).toBe(true);
    expect(page.nextCursor).toBe("offset:3");

    const prodRes = await app.inject({
      method: "GET",
      url: "/catalog/products/ZARA/zr-jkt-001?fresh=true",
    });
    expect(prodRes.statusCode).toBe(200);
    expect((prodRes.json() as { externalId: string }).externalId).toBe("zr-jkt-001");

    const notFoundRes = await app.inject({
      method: "GET",
      url: "/catalog/products/ZARA/does-not-exist",
    });
    expect(notFoundRes.statusCode).toBe(404);

    const parseRes = await app.inject({
      method: "POST",
      url: "/catalog/parse-url",
      headers: { "content-type": "application/json" },
      payload: { url: "https://shop.tiktok.com/view/product/172930001" },
    });
    expect(parseRes.statusCode).toBe(200);
    expect((parseRes.json() as { marketplace: string }).marketplace).toBe("TIKTOK_SHOP");

    const badParseRes = await app.inject({
      method: "POST",
      url: "/catalog/parse-url",
      headers: { "content-type": "application/json" },
      payload: { url: "not-a-url" },
    });
    expect(badParseRes.statusCode).toBe(400);
  });
});
