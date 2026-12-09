import type { AiUiCardPayload, CatalogProduct } from "@lambano/shared";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import BoutiqueSearchScreen from "./app/(client)/boutique/recherche";
import { AiUiCards } from "./components/omnibox/ai-ui-cards";
import { queryOmniboxAssistant } from "./lib/assistant-api";
import { AuthSessionProvider } from "./lib/auth-context";
import { createMobileQueryClient } from "./lib/query-client";

const SAMPLE_PRODUCT: CatalogProduct = {
  id: "cat_zara_zr-jkt-001",
  marketplace: "ZARA",
  externalId: "zr-jkt-001",
  sourceUrl: "https://www.zara.com/fr/fr/blouson-bomber-technique-p04341720.html",
  title: "Blouson bomber technique déperlant",
  categorySlug: "men-jackets",
  images: ["https://cdn.lambano.mock/zara/zr-jkt-001-1.webp"],
  merchantPriceEurCents: 5995,
  merchantCurrency: "EUR",
  estimatedWeightGrams: 850,
  category: "STANDARD",
  sizes: ["M", "L"],
  colors: ["Noir"],
  available: true,
  lastSyncedAt: "2026-12-03T08:00:00.000Z",
};

describe("@lambano/mobile — Omnibox C3 & Generative UI (#17)", () => {
  it("route une URL vers /assistant/query sans appel LLM et bascule en mode manuel si 503 (AC2/AC4)", async () => {
    const urlFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          mode: "url_direct",
          llmCalled: false,
          aiEnabled: false,
          manualFallbackRecommended: false,
          messageFr: "Lien analysé directement sans appel IA.",
          cards: [
            {
              cardType: "product_card",
              product: SAMPLE_PRODUCT,
              indicativePriceFcfa: 39325,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const urlRes = await queryOmniboxAssistant(
      {
        query: "https://www.zara.com/fr/fr/blouson-bomber-technique-p04341720.html",
        receptionMode: "HOME_DELIVERY_LBV",
      },
      {
        fetchImpl: urlFetch as unknown as typeof fetch,
        baseUrl: "http://localhost:4000",
        token: null,
      },
    );
    expect(urlRes.mode).toBe("url_direct");
    expect(urlRes.llmCalled).toBe(false);
    expect(urlRes.cards).toHaveLength(1);

    const fallbackFetch = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.endsWith("/assistant/query")) {
        return new Response("Unavailable", { status: 503 });
      }
      if (url.includes("/catalog/categories/ZARA/all")) {
        return new Response(
          JSON.stringify({
            marketplace: "ZARA",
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

    const fallbackRes = await queryOmniboxAssistant(
      { query: "blouson", marketplace: "ZARA" },
      {
        fetchImpl: fallbackFetch as unknown as typeof fetch,
        baseUrl: "http://localhost:4000",
        token: null,
      },
    );
    expect(fallbackRes.mode).toBe("manual_fallback");
    expect(fallbackRes.manualFallbackRecommended).toBe(true);
    expect(fallbackRes.cards).toHaveLength(1);
  });

  it("transmet la ville choisie pour la livraison Owendo/Akanda", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      return new Response(JSON.stringify({ mode: "ai_assisted", cards: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });

    await queryOmniboxAssistant(
      {
        query: "robe",
        receptionMode: "HOME_DELIVERY_OWENDO_AKANDA",
        destinationCity: "AKANDA",
      },
      {
        fetchImpl: fetchImpl as unknown as typeof fetch,
        baseUrl: "http://localhost:4000",
      },
    );

    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toMatchObject({
      destinationCity: "AKANDA",
      receptionMode: "HOME_DELIVERY_OWENDO_AKANDA",
    });
  });

  it("rend les 4 cartes AiUiCards et BoutiqueSearchScreen C3 conformes 360px & >= 44px", () => {
    const cards: AiUiCardPayload[] = [
      {
        cardType: "product_card",
        product: SAMPLE_PRODUCT,
        indicativePriceFcfa: 39325,
      },
      {
        cardType: "provisional_quote_card",
        merchandiseTotalEurCents: 5995,
        serviceCommissionEurCents: 480,
        transportFeeEurCents: 1800,
        handlingFeeEurCents: 76,
        deliveryFeeEurCents: 305,
        totalEurCents: 8656,
        totalFcfa: 56780,
        receptionMode: "HOME_DELIVERY_LBV",
        disclaimerFr:
          "Estimation provisoire soumise à la pesée réelle en France et validation opérateur.",
      },
      {
        cardType: "order_tracking_card",
        orderNumber: "LAM-2026-0077",
        currentStatus: "ARRIVED_IN_GABON",
        stepIndex: 7,
        updatedAt: "2026-12-03T08:00:00.000Z",
      },
      {
        cardType: "weight_anomaly_alert_card",
        orderNumber: "LAM-2026-0077",
        declaredWeightGrams: 850,
        expectedMinWeightGrams: 100,
        expectedMaxWeightGrams: 5000,
        recommendationFr: "Anomalie détectée : complément requis.",
      },
    ];

    const cardsHtml = renderToStaticMarkup(
      <AiUiCards cards={cards} onOpenProduct={() => {}} onOpenOrders={() => {}} />,
    );
    expect(cardsHtml).toContain("Pré-devis provisoire");
    expect(cardsHtml).toContain("56\u202f780\u00a0FCFA");
    expect(cardsHtml).toContain("86,56\u00a0€");
    expect(cardsHtml).toContain("LAM-2026-0077");
    expect(cardsHtml).toContain("étape 7 sur 10");
    expect(cardsHtml).toContain("Anomalie détectée");
    expect(cardsHtml).toContain("min-h-[44px]");

    const queryClient = createMobileQueryClient();
    const screenHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider>
          <BoutiqueSearchScreen />
        </AuthSessionProvider>
      </QueryClientProvider>,
    );
    expect(screenHtml).toContain("Omnibox C3");
    expect(screenHtml).toContain("Mode de réception au Gabon");
    expect(screenHtml).toContain("Point relais");
    expect(screenHtml).toContain("min-h-[44px]");
    expect(screenHtml).toContain("flex-wrap");
  });
});
