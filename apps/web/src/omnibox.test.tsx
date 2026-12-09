import type { AiUiCardPayload, CatalogProduct } from "@lambano/shared";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AiUiCards } from "@/components/omnibox/ai-ui-cards";
import { C3Omnibox } from "@/components/omnibox/c3-omnibox";
import { queryOmniboxAssistant } from "@/lib/assistant-api";
import { addQuotedProductToCart, createEmptyLocalCart } from "@/lib/cart-storage";

const SAMPLE_PRODUCT: CatalogProduct = {
  id: "cat_shein_sh-dress-001",
  marketplace: "SHEIN",
  externalId: "sh-dress-001",
  sourceUrl: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html",
  title: "Robe midi plissée col en V",
  categorySlug: "women-dresses",
  images: ["https://cdn.lambano.mock/shein/sh-dress-001.webp"],
  merchantPriceEurCents: 2499,
  merchantCurrency: "EUR",
  estimatedWeightGrams: 380,
  category: "STANDARD",
  sizes: ["S", "M"],
  colors: ["Noir"],
  available: true,
  lastSyncedAt: "2026-12-03T08:00:00.000Z",
};

describe("@lambano/web — Omnibox C3 & Generative UI (#17)", () => {
  it("route une URL collée vers /assistant/query (url_direct) avec 0 appel LLM et valide les cartes", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          mode: "url_direct",
          llmCalled: false,
          aiEnabled: false,
          manualFallbackRecommended: false,
          messageFr: "Lien produit analysé directement sans appel IA.",
          cards: [
            {
              cardType: "product_card",
              product: SAMPLE_PRODUCT,
              indicativePriceFcfa: 16392,
            },
            {
              cardType: "provisional_quote_card",
              merchandiseTotalEurCents: 2499,
              serviceCommissionEurCents: 500,
              transportFeeEurCents: 1800,
              handlingFeeEurCents: 500,
              deliveryFeeEurCents: 0,
              totalEurCents: 5299,
              totalFcfa: 34759,
              receptionMode: "RELAY_POINT",
              disclaimerFr:
                "Estimation provisoire soumise à la pesée réelle en France et validation opérateur.",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const res = await queryOmniboxAssistant(
      {
        query: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html",
        receptionMode: "RELAY_POINT",
      },
      { fetchImpl: fetchSpy, baseUrl: "http://localhost:4000" },
    );

    expect(res.mode).toBe("url_direct");
    expect(res.inputKind).toBe("url");
    expect(res.llmCalled).toBe(false);
    expect(res.cards).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0]?.[0]).toBe("http://localhost:4000/assistant/query");
  });

  it("uses the same-origin assistant proxy in the browser and forwards cookies during SSR", async () => {
    const browserFetch = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            mode: "ai_assisted",
            cards: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    await queryOmniboxAssistant({ query: "LAM-2026-0042" }, { fetchImpl: browserFetch });
    expect(browserFetch.mock.calls[0]?.[0]).toBe("/api/assistant/query");
    expect(browserFetch.mock.calls[0]?.[1]?.credentials).toBe("include");

    const serverFetch = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ mode: "ai_assisted", cards: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    await queryOmniboxAssistant(
      { query: "LAM-2026-0042" },
      {
        fetchImpl: serverFetch,
        baseUrl: "http://localhost:4000",
        cookieHeader: "better-auth.session_token=session",
      },
    );
    expect(new Headers(serverFetch.mock.calls[0]?.[1]?.headers).get("cookie")).toBe(
      "better-auth.session_token=session",
    );
  });

  it("adds the selected product variant, quantity, and quote reception mode to the cart", () => {
    const nextCart = addQuotedProductToCart(createEmptyLocalCart(), SAMPLE_PRODUCT, 3, {
      receptionMode: "HOME_DELIVERY_LBV",
      size: "S",
      color: "Noir",
    });
    expect(nextCart.items).toHaveLength(1);
    expect(nextCart.receptionMode).toBe("HOME_DELIVERY_LBV");
    expect(nextCart.items[0]).toMatchObject({
      catalogProductId: SAMPLE_PRODUCT.id,
      title: SAMPLE_PRODUCT.title,
      quantity: 3,
      size: "S",
      color: "Noir",
      unitPriceEurCents: SAMPLE_PRODUCT.merchantPriceEurCents,
    });
  });

  it("requires an explicit variant when the quoted product has multiple sizes", () => {
    expect(() =>
      addQuotedProductToCart(createEmptyLocalCart(), SAMPLE_PRODUCT, 1, {
        receptionMode: "RELAY_POINT",
      }),
    ).toThrow("Choisis une taille");
  });

  it("bascule vers la recherche catalogue déterministe si /assistant/query est indisponible (AC4)", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/assistant/query")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      if (url.includes("/catalog/categories/SHEIN/all")) {
        return new Response(
          JSON.stringify({
            marketplace: "SHEIN",
            category: "all",
            items: [SAMPLE_PRODUCT],
            nextCursor: null,
            hasMore: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          marketplace: "OTHER",
          category: "all",
          items: [],
          nextCursor: null,
          hasMore: false,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const res = await queryOmniboxAssistant(
      { query: "robe midi", marketplace: "SHEIN", receptionMode: "RELAY_POINT" },
      { fetchImpl: fetchSpy, baseUrl: "http://127.0.0.1:4123" },
    );

    expect(res.mode).toBe("manual_fallback");
    expect(res.llmCalled).toBe(false);
    expect(res.manualFallbackRecommended).toBe(true);
    expect(res.cards).toHaveLength(1);
    expect(res.cards[0]?.cardType).toBe("product_card");
    expect(
      fetchSpy.mock.calls.every(([url]) => String(url).startsWith("http://127.0.0.1:4123/")),
    ).toBe(true);

    const urlFallbackSpy = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/assistant/query")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      return new Response(JSON.stringify(SAMPLE_PRODUCT), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    const urlFallbackRes = await queryOmniboxAssistant(
      { query: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html" },
      { fetchImpl: urlFallbackSpy, baseUrl: "http://127.0.0.1:4123" },
    );
    expect(urlFallbackRes.mode).toBe("url_direct");
    expect(
      urlFallbackSpy.mock.calls.every(([url]) => String(url).startsWith("http://127.0.0.1:4123/")),
    ).toBe(true);

    const emptyQuerySpy = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          marketplace: "SHEIN",
          category: "all",
          items: [SAMPLE_PRODUCT],
          nextCursor: null,
          hasMore: false,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    await queryOmniboxAssistant(
      { query: "   ", marketplace: "SHEIN" },
      { fetchImpl: emptyQuerySpy, baseUrl: "http://127.0.0.1:4123" },
    );
    expect(
      emptyQuerySpy.mock.calls.every(([url]) => String(url).startsWith("http://127.0.0.1:4123/")),
    ).toBe(true);
  });

  it("rend les 4 cartes Generative UI et C3Omnibox avec FCFA primaire, EUR secondaire et cibles >= 44px", () => {
    const cards: AiUiCardPayload[] = [
      {
        cardType: "product_card",
        product: SAMPLE_PRODUCT,
        indicativePriceFcfa: 16392,
      },
      {
        cardType: "provisional_quote_card",
        merchandiseTotalEurCents: 2499,
        serviceCommissionEurCents: 500,
        transportFeeEurCents: 1800,
        handlingFeeEurCents: 76,
        deliveryFeeEurCents: 0,
        totalEurCents: 4875,
        totalFcfa: 31978,
        receptionMode: "RELAY_POINT",
        disclaimerFr:
          "Estimation provisoire soumise à la pesée réelle en France et validation opérateur.",
      },
      {
        cardType: "order_tracking_card",
        orderNumber: "LAM-2026-0042",
        currentStatus: "IN_TRANSIT",
        stepIndex: 6,
        updatedAt: "2026-12-03T08:00:00.000Z",
      },
      {
        cardType: "weight_anomaly_alert_card",
        orderNumber: "LAM-2026-0042",
        declaredWeightGrams: 1000,
        expectedMinWeightGrams: 100,
        expectedMaxWeightGrams: 5000,
        recommendationFr: "Anomalie de poids détectée (> 10 %).",
      },
    ];

    const cardsHtml = renderToStaticMarkup(React.createElement(AiUiCards, { cards }));
    expect(cardsHtml).toContain("Pré-devis provisoire tout compris");
    expect(cardsHtml).toContain('aria-label="Taille"');
    expect(cardsHtml).toContain("Choisir une taille");
    expect(cardsHtml).toContain("31\u202f978\u00a0FCFA");
    expect(cardsHtml).toContain("48,75\u00a0€");
    expect(cardsHtml).toContain("LAM-2026-0042");
    expect(cardsHtml).toContain("Étape 6 / 10");
    expect(cardsHtml).toContain("Anomalie de poids détectée");
    expect(cardsHtml).toContain("min-h-[44px]");

    const omniboxHtml = renderToStaticMarkup(
      React.createElement(C3Omnibox, {
        initialQuery: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html",
        initialResult: {
          mode: "url_direct",
          inputKind: "url",
          llmCalled: false,
          aiEnabled: false,
          manualFallbackRecommended: false,
          messageFr: "Lien produit analysé directement.",
          cards,
          apiReachable: true,
          error: null,
        },
      }),
    );
    expect(omniboxHtml).toContain("Lien produit détecté — analyse directe sans appel IA");
    expect(omniboxHtml).toContain("Mode de réception au Gabon");
    expect(omniboxHtml).toContain("min-h-[44px]");
  });
});
