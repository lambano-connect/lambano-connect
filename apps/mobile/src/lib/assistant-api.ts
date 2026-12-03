import {
  type AiUiCardPayload,
  AiUiCardPayloadSchema,
  classifyOmniboxInput,
  eurCentsToFcfa,
  MarketplaceSourceSchema,
  ProductUiCardSchema,
  type ReceptionMode,
} from "@lambano/shared";
import { ApiHttpError, apiFetchRaw, parseJsonSafely } from "./api-client";
import { type CatalogClientDeps, parseCatalogUrl, searchCatalog } from "./catalog-api";

export interface MobileOmniboxQueryInput {
  query: string;
  receptionMode?: ReceptionMode;
  destinationCity?: "LIBREVILLE" | "OWENDO" | "AKANDA";
  quantity?: number;
  marketplace?: string;
}

export interface MobileOmniboxResult {
  mode: "url_direct" | "ai_assisted" | "manual_fallback";
  inputKind: "url" | "natural_language";
  llmCalled: boolean;
  aiEnabled: boolean;
  manualFallbackRecommended: boolean;
  messageFr: string;
  cards: AiUiCardPayload[];
  apiReachable: boolean;
  error: string | null;
}

function validateCardList(rawCards: unknown): AiUiCardPayload[] {
  if (!Array.isArray(rawCards)) {
    return [];
  }
  const valid: AiUiCardPayload[] = [];
  for (const item of rawCards) {
    const parsed = AiUiCardPayloadSchema.safeParse(item);
    if (parsed.success) {
      valid.push(parsed.data);
    }
  }
  return valid;
}

export interface MobileAssistantClientDeps extends CatalogClientDeps {
  token?: string | null;
}

export async function queryOmniboxAssistant(
  input: MobileOmniboxQueryInput,
  deps: MobileAssistantClientDeps = {},
): Promise<MobileOmniboxResult> {
  const trimmed = input.query.trim();
  const classified = classifyOmniboxInput(trimmed);
  const parsedMarketplace = input.marketplace
    ? MarketplaceSourceSchema.safeParse(input.marketplace.toUpperCase())
    : null;

  if (!trimmed) {
    const catalogResult = await searchCatalog({ query: "", marketplace: input.marketplace }, deps);
    return {
      mode: "manual_fallback",
      inputKind: "natural_language",
      llmCalled: false,
      aiEnabled: false,
      manualFallbackRecommended: false,
      messageFr: "Saisis un mot-clé ou colle directement le lien de ton article.",
      cards: catalogResult.items.map((product) =>
        ProductUiCardSchema.parse({
          cardType: "product_card",
          product,
          indicativePriceFcfa: eurCentsToFcfa(product.merchantPriceEurCents),
        }),
      ),
      apiReachable: catalogResult.apiReachable,
      error: catalogResult.error,
    };
  }

  try {
    const { response } = await apiFetchRaw("/assistant/query", {
      method: "POST",
      body: {
        input: trimmed,
        receptionMode: input.receptionMode ?? "RELAY_POINT",
        destinationCity: input.destinationCity ?? "LIBREVILLE",
        quantity: input.quantity ?? 1,
        ...(parsedMarketplace?.success ? { marketplace: parsedMarketplace.data } : {}),
      },
      includeAuth: deps.token === undefined,
      token: deps.token,
      baseUrl: deps.baseUrl,
      fetchImpl: deps.fetchImpl,
      slowThresholdMs: deps.slowThresholdMs,
      timeoutMs: deps.timeoutMs,
      onSlowConnection: deps.onSlowConnection,
    });

    if (response.ok) {
      const payload = await parseJsonSafely<{
        mode?: "url_direct" | "ai_assisted" | "manual_fallback";
        llmCalled?: boolean;
        aiEnabled?: boolean;
        manualFallbackRecommended?: boolean;
        messageFr?: string;
        cards?: unknown;
      }>(response);

      const cards = validateCardList(payload?.cards);
      return {
        mode: payload?.mode ?? (classified.kind === "url" ? "url_direct" : "manual_fallback"),
        inputKind: classified.kind,
        llmCalled: classified.kind === "url" ? false : Boolean(payload?.llmCalled),
        aiEnabled: Boolean(payload?.aiEnabled),
        manualFallbackRecommended: Boolean(payload?.manualFallbackRecommended),
        messageFr:
          payload?.messageFr ??
          (classified.kind === "url"
            ? "Lien analysé directement sans appel IA."
            : "Résultats catalogue Lambano."),
        cards,
        apiReachable: true,
        error: null,
      };
    }

    if (response.status >= 400 && response.status < 500 && response.status !== 404) {
      const errBody = await parseJsonSafely<{ message?: string }>(response);
      const message = errBody?.message ?? "Impossible d'analyser cette requête.";
      return {
        mode: classified.kind === "url" ? "url_direct" : "manual_fallback",
        inputKind: classified.kind,
        llmCalled: false,
        aiEnabled: false,
        manualFallbackRecommended: true,
        messageFr: message,
        cards: [],
        apiReachable: true,
        error: message,
      };
    }
  } catch (error) {
    if (error instanceof ApiHttpError && !error.isNetworkError) {
      return {
        mode: classified.kind === "url" ? "url_direct" : "manual_fallback",
        inputKind: classified.kind,
        llmCalled: false,
        aiEnabled: false,
        manualFallbackRecommended: true,
        messageFr: error.message,
        cards: [],
        apiReachable: true,
        error: error.message,
      };
    }
  }

  if (classified.kind === "url") {
    const parsedUrl = await parseCatalogUrl(classified.url, deps);
    const cards: AiUiCardPayload[] = parsedUrl.product
      ? [
          ProductUiCardSchema.parse({
            cardType: "product_card",
            product: parsedUrl.product,
            indicativePriceFcfa: eurCentsToFcfa(parsedUrl.product.merchantPriceEurCents),
          }),
        ]
      : [];
    return {
      mode: "url_direct",
      inputKind: "url",
      llmCalled: false,
      aiEnabled: false,
      manualFallbackRecommended: true,
      messageFr:
        parsedUrl.error ??
        "Lien analysé directement. Passe commande ou contacte Lambano sur WhatsApp.",
      cards,
      apiReachable: parsedUrl.apiReachable,
      error: parsedUrl.error,
    };
  }

  const fallbackCatalog = await searchCatalog(
    { query: classified.query, marketplace: input.marketplace },
    deps,
  );
  const fallbackCards: AiUiCardPayload[] = fallbackCatalog.items.map((product) =>
    ProductUiCardSchema.parse({
      cardType: "product_card",
      product,
      indicativePriceFcfa: eurCentsToFcfa(product.merchantPriceEurCents),
    }),
  );

  return {
    mode: "manual_fallback",
    inputKind: "natural_language",
    llmCalled: false,
    aiEnabled: false,
    manualFallbackRecommended: true,
    messageFr: fallbackCatalog.apiReachable
      ? "Mode manuel activé : recherche catalogue déterministe sans assistant IA."
      : "Impossible de joindre le catalogue pour le moment.",
    cards: fallbackCards,
    apiReachable: fallbackCatalog.apiReachable,
    error: fallbackCatalog.error,
  };
}
