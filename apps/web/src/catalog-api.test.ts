import { describe, expect, it, vi } from "vitest";
import { addOrIncrementCartItem, createEmptyLocalCart, parseStoredCart } from "@/lib/cart-storage";
import {
  fetchCategoryPage,
  fetchProductById,
  parseCatalogProductId,
  searchCatalog,
} from "@/lib/catalog-api";

const SAMPLE_PRODUCT = {
  id: "cat_tiktok_shop_tt-beauty-001",
  marketplace: "TIKTOK_SHOP",
  externalId: "tt-beauty-001",
  sourceUrl: "https://shop.tiktok.com/view/product/tt-beauty-001",
  title: "Sérum éclat vitamine C",
  categorySlug: "beauty-skincare",
  images: ["https://cdn.lambano.mock/tiktok/tt-beauty-001.webp"],
  merchantPriceEurCents: 1490,
  merchantCurrency: "EUR",
  estimatedWeightGrams: 180,
  category: "STANDARD",
  sizes: ["30 ml"],
  colors: ["Standard"],
  available: true,
  lastSyncedAt: "2026-12-02T12:00:00.000Z",
};

describe("catalog-api & parseCatalogProductId", () => {
  it("parse correctement les identifiants cat_<marketplace>_<externalId> y compris TIKTOK_SHOP", () => {
    expect(parseCatalogProductId("cat_shein_sh-dress-001")).toEqual({
      marketplace: "SHEIN",
      externalId: "sh-dress-001",
    });

    expect(parseCatalogProductId("cat_tiktok_shop_tt-beauty-001")).toEqual({
      marketplace: "TIKTOK_SHOP",
      externalId: "tt-beauty-001",
    });

    expect(parseCatalogProductId("ZARA--zr-jkt-001")).toEqual({
      marketplace: "ZARA",
      externalId: "zr-jkt-001",
    });

    expect(parseCatalogProductId("inconnu", "AMAZON", "amz-elec-001")).toEqual({
      marketplace: "AMAZON",
      externalId: "amz-elec-001",
    });

    expect(parseCatalogProductId("invalide")).toBeNull();
  });

  it("gère gracieusement un serveur catalogue hors ligne sans faux articles codés en dur", async () => {
    const offlineFetch = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });

    const catResult = await fetchCategoryPage(
      "SHEIN",
      "women-dresses",
      null,
      offlineFetch as unknown as typeof fetch,
    );
    expect(catResult.apiReachable).toBe(false);
    expect(catResult.page).toBeNull();

    const prodResult = await fetchProductById(
      "cat_tiktok_shop_tt-beauty-001",
      undefined,
      undefined,
      offlineFetch as unknown as typeof fetch,
    );
    expect(prodResult.apiReachable).toBe(false);
    expect(prodResult.product).toBeNull();
    expect(prodResult.notFound).toBe(false);
  });

  it("valide les réponses produits et retourne notFound sur 404", async () => {
    const okFetch = vi.fn(
      async () =>
        new Response(JSON.stringify(SAMPLE_PRODUCT), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );

    const found = await fetchProductById(
      "cat_tiktok_shop_tt-beauty-001",
      undefined,
      undefined,
      okFetch as unknown as typeof fetch,
    );
    expect(found.notFound).toBe(false);
    expect(found.product?.title).toBe("Sérum éclat vitamine C");

    const notFoundFetch = vi.fn(async () => new Response(null, { status: 404 }));
    const missing = await fetchProductById(
      "cat_tiktok_shop_missing",
      undefined,
      undefined,
      notFoundFetch as unknown as typeof fetch,
    );
    expect(missing.notFound).toBe(true);
    expect(missing.product).toBeNull();
  });

  it("détecte une URL collée dans /recherche et appelle POST /catalog/parse-url", async () => {
    const parseFetch = vi.fn(
      async () =>
        new Response(JSON.stringify(SAMPLE_PRODUCT), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );

    const result = await searchCatalog(
      { query: "https://shop.tiktok.com/view/product/tt-beauty-001" },
      parseFetch as unknown as typeof fetch,
    );

    expect(result.parsedProduct?.id).toBe(SAMPLE_PRODUCT.id);
    expect(result.items).toHaveLength(1);
    expect(parseFetch).toHaveBeenCalledWith(
      expect.stringContaining("/catalog/parse-url"),
      expect.objectContaining({ method: "POST" }),
    );
  });
});

describe("cart-storage (E6)", () => {
  it("valide, persiste et incrémente les articles du panier selon CartItemSchema", () => {
    const empty = parseStoredCart(null);
    expect(empty.items).toEqual([]);
    expect(empty.receptionMode).toBe("RELAY_POINT");

    const updated = addOrIncrementCartItem(createEmptyLocalCart(), {
      id: "item-1",
      catalogProductId: "cat_shein_sh-dress-001",
      title: "Robe midi plissée",
      quantity: 1,
      size: "M",
      color: "Noir",
      unitPriceEurCents: 2499,
    });
    expect(updated.items).toHaveLength(1);

    const incremented = addOrIncrementCartItem(updated, {
      id: "item-1",
      catalogProductId: "cat_shein_sh-dress-001",
      title: "Robe midi plissée",
      quantity: 2,
      size: "M",
      color: "Noir",
      unitPriceEurCents: 2499,
    });
    expect(incremented.items).toHaveLength(1);
    expect(incremented.items[0]?.quantity).toBe(3);

    const reparsed = parseStoredCart(JSON.stringify(incremented));
    expect(reparsed.items[0]?.quantity).toBe(3);
  });
});
