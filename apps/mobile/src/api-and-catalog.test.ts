import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiHttpError, apiFetchRaw, resetSlowConnectionForTesting } from "./lib/api-client";
import { fetchCategoryPage, fetchProductById, parseCatalogUrl } from "./lib/catalog-api";
import { fetchOperatorParcels } from "./lib/operator-api";
import { fetchClientOrders, fetchNotifications, fetchOrderById } from "./lib/orders-api";

const SAMPLE_PRODUCT = {
  id: "cat_shein_101",
  marketplace: "SHEIN" as const,
  externalId: "101",
  sourceUrl: "https://www.shein.com/product-101.html",
  title: "Robe midi noire",
  categorySlug: "women-dresses",
  images: ["https://cdn.lambano.test/robe.webp"],
  merchantPriceEurCents: 2499,
  merchantCurrency: "EUR" as const,
  estimatedWeightGrams: 350,
  category: "STANDARD" as const,
  sizes: ["S", "M"],
  colors: ["Noir"],
  available: true,
  lastSyncedAt: "2026-12-01T12:00:00.000Z",
};

describe("api-client, catalog-api, orders-api et operator-api", () => {
  afterEach(() => {
    vi.useRealTimers();
    resetSlowConnectionForTesting();
  });

  it("signale une connexion lente sans annuler la requête 3G", async () => {
    vi.useFakeTimers();
    const events: boolean[] = [];

    const fetchImpl = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => {
            resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
          }, 80);
        }),
    ) as unknown as typeof fetch;

    const promise = apiFetchRaw("/health", {
      fetchImpl,
      includeAuth: false,
      baseUrl: "https://api.lambano.test",
      slowThresholdMs: 25,
      timeoutMs: 500,
      onSlowConnection: (isSlow) => events.push(isSlow),
    });

    await vi.advanceTimersByTimeAsync(35);
    expect(events).toEqual([true]);

    await vi.advanceTimersByTimeAsync(60);
    const result = await promise;
    expect(result.wasSlow).toBe(true);
    expect(result.response.status).toBe(200);
    expect(events).toEqual([true, false]);
  });

  it("valide le catalogue via les schémas Zod de @lambano/shared", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/catalog/categories/")) {
        return new Response(
          JSON.stringify({
            marketplace: "SHEIN",
            category: "women-dresses",
            items: [SAMPLE_PRODUCT],
            nextCursor: null,
            hasMore: false,
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify(SAMPLE_PRODUCT), { status: 200 });
    }) as unknown as typeof fetch;

    const pageRes = await fetchCategoryPage("SHEIN", "women-dresses", null, {
      fetchImpl,
      baseUrl: "https://api.lambano.test",
    });
    expect(pageRes.page?.items).toHaveLength(1);
    expect(pageRes.page?.items[0]?.title).toBe("Robe midi noire");

    const prodRes = await fetchProductById("SHEIN--101", undefined, undefined, {
      fetchImpl,
      baseUrl: "https://api.lambano.test",
    });
    expect(prodRes.product?.externalId).toBe("101");

    const parsedRes = await parseCatalogUrl("https://www.shein.com/product-101.html", {
      fetchImpl,
      baseUrl: "https://api.lambano.test",
    });
    expect(parsedRes.product?.id).toBe("cat_shein_101");
  });

  it("gère 404 sur /orders et /notifications sans fausses données et lève une erreur sur 500", async () => {
    const fetch404 = vi.fn(
      async () => new Response("Not Found", { status: 404 }),
    ) as unknown as typeof fetch;
    const ordersEmpty = await fetchClientOrders({
      fetchImpl: fetch404,
      token: "tok_client",
      baseUrl: "https://api.lambano.test",
    });
    expect(ordersEmpty).toEqual({ orders: [], endpointPending: true });

    const notifsEmpty = await fetchNotifications({
      fetchImpl: fetch404,
      token: "tok_client",
      baseUrl: "https://api.lambano.test",
    });
    expect(notifsEmpty).toEqual({ notifications: [], endpointPending: true });

    const fetch500 = vi.fn(
      async () => new Response("Server Error", { status: 500 }),
    ) as unknown as typeof fetch;
    await expect(
      fetchClientOrders({
        fetchImpl: fetch500,
        token: "tok_client",
        baseUrl: "https://api.lambano.test",
      }),
    ).rejects.toBeInstanceOf(ApiHttpError);

    const fetchOrderDetail = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          order: {
            id: "ord_1",
            orderNumber: "LAM-2026-0042",
            status: "QUOTE_READY",
            totalFcfa: 18500,
          },
          statusHistory: [],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
    const detailRes = await fetchOrderById("ord_1", {
      fetchImpl: fetchOrderDetail,
      token: "tok_client",
      baseUrl: "https://api.lambano.test",
    });
    expect(detailRes.detail?.order.orderNumber).toBe("LAM-2026-0042");
  });

  it("récupère GET /operator/parcels et rejette un accès 403", async () => {
    const fetchOk = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          ok: true,
          scope: "operator_fr",
          allowedActions: ["receive_france", "weigh_parcel", "ship_transit"],
          parcels: [],
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const opRes = await fetchOperatorParcels({
      fetchImpl: fetchOk,
      token: "tok_op",
      baseUrl: "https://api.lambano.test",
    });
    expect(opRes.scope).toBe("operator_fr");
    expect(opRes.allowedActions).toContain("weigh_parcel");

    const fetchForbidden = vi.fn(
      async () => new Response("Forbidden", { status: 403 }),
    ) as unknown as typeof fetch;
    await expect(
      fetchOperatorParcels({
        fetchImpl: fetchForbidden,
        token: "tok_client",
        baseUrl: "https://api.lambano.test",
      }),
    ).rejects.toBeInstanceOf(ApiHttpError);
  });
});
