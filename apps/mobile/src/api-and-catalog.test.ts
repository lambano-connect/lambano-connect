import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiHttpError,
  apiFetchRaw,
  getSlowConnectionState,
  resetSlowConnectionForTesting,
} from "./lib/api-client";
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

  it("rejette les payloads 200 OK malformés ou statuts inconnus via Zod dans orders-api et operator-api", async () => {
    const fetchBadOrders = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            orders: [
              { id: "ord_1", orderNumber: "LAM-2026-0001", status: "FUTURE_UNKNOWN_STATUS" },
            ],
          }),
          { status: 200 },
        ),
    ) as unknown as typeof fetch;

    await expect(
      fetchClientOrders({
        fetchImpl: fetchBadOrders,
        token: "tok_client",
        baseUrl: "https://api.lambano.test",
      }),
    ).rejects.toBeInstanceOf(ApiHttpError);

    const fetchNonObjectOrders = vi.fn(
      async () => new Response(JSON.stringify([123, "bad"]), { status: 200 }),
    ) as unknown as typeof fetch;

    await expect(
      fetchClientOrders({
        fetchImpl: fetchNonObjectOrders,
        token: "tok_client",
        baseUrl: "https://api.lambano.test",
      }),
    ).rejects.toBeInstanceOf(ApiHttpError);

    const fetchCorruptedDetail = vi.fn(
      async () => new Response(JSON.stringify({ order: "corrupted" }), { status: 200 }),
    ) as unknown as typeof fetch;

    const detailRes = await fetchOrderById("ord_1", {
      fetchImpl: fetchCorruptedDetail,
      token: "tok_client",
      baseUrl: "https://api.lambano.test",
    });
    expect(detailRes).toEqual({
      detail: null,
      notFound: false,
      error: "Réponse de commande inattendue.",
    });

    const fetchBadNotifications = vi.fn(
      async () => new Response(JSON.stringify({ notifications: "corrupted" }), { status: 200 }),
    ) as unknown as typeof fetch;

    await expect(
      fetchNotifications({
        fetchImpl: fetchBadNotifications,
        token: "tok_client",
        baseUrl: "https://api.lambano.test",
      }),
    ).rejects.toBeInstanceOf(ApiHttpError);

    const fetchBadParcels = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            ok: true,
            scope: "operator_fr",
            allowedActions: ["weigh_parcel"],
            parcels: [{ id: "p1", orderNumber: "LAM-2026-0002", status: "BAD_STATUS" }],
          }),
          { status: 200 },
        ),
    ) as unknown as typeof fetch;

    await expect(
      fetchOperatorParcels({
        fetchImpl: fetchBadParcels,
        token: "tok_op",
        baseUrl: "https://api.lambano.test",
      }),
    ).rejects.toBeInstanceOf(ApiHttpError);
  });

  it("maintient le suivi connexion lente et le timeout pendant la lecture du corps de réponse et normalise Content-Type", async () => {
    vi.useFakeTimers();
    const slowEvents: boolean[] = [];

    const fetchSlowBody = vi.fn(async (_url, init) => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          const timer = setTimeout(() => {
            controller.enqueue(new TextEncoder().encode(JSON.stringify({ ok: true })));
            controller.close();
          }, 120);
          init?.signal?.addEventListener("abort", () => {
            clearTimeout(timer);
            controller.error(new DOMException("Aborted", "AbortError"));
          });
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const slowPromise = apiFetchRaw("/orders", {
      fetchImpl: fetchSlowBody,
      includeAuth: false,
      baseUrl: "https://api.lambano.test",
      slowThresholdMs: 30,
      timeoutMs: 300,
      onSlowConnection: (isSlow) => slowEvents.push(isSlow),
    });

    await vi.advanceTimersByTimeAsync(50);
    expect(getSlowConnectionState()).toBe(true);
    expect(slowEvents).toEqual([true]);

    await vi.advanceTimersByTimeAsync(100);
    const slowResult = await slowPromise;
    expect(slowResult.wasSlow).toBe(true);
    expect(slowResult.parsedJson).toEqual({ ok: true });
    expect(getSlowConnectionState()).toBe(false);
    expect(slowEvents).toEqual([true, false]);

    const timeoutPromise = apiFetchRaw("/orders", {
      fetchImpl: fetchSlowBody,
      includeAuth: false,
      baseUrl: "https://api.lambano.test",
      slowThresholdMs: 20,
      timeoutMs: 60,
    });
    const timeoutExpectation = expect(timeoutPromise).rejects.toMatchObject({
      name: "ApiHttpError",
      isTimeout: true,
      isNetworkError: true,
    });

    await vi.advanceTimersByTimeAsync(70);
    await timeoutExpectation;
    expect(getSlowConnectionState()).toBe(false);

    vi.useRealTimers();

    let capturedHeaders: Record<string, string> = {};
    const fetchCaptureHeaders = vi.fn(async (_url, init) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;

    await apiFetchRaw("/custom", {
      method: "POST",
      body: { hello: "world" },
      headers: { "Content-Type": "text/plain" },
      includeAuth: false,
      fetchImpl: fetchCaptureHeaders,
      baseUrl: "https://api.lambano.test",
    });

    expect(capturedHeaders["content-type"]).toBe("text/plain");
    expect(Object.keys(capturedHeaders).filter((k) => k.toLowerCase() === "content-type")).toEqual([
      "content-type",
    ]);
  });

  it("retourne un message en tutoiement français si l'URL produit est invalide", async () => {
    const invalidRes = await parseCatalogUrl("not-a-valid-url");
    expect(invalidRes.product).toBeNull();
    expect(invalidRes.error).toBe("Indique une URL produit valide.");
  });
});
