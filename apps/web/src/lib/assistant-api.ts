import {
  type AiUiCardPayload,
  AiUiCardPayloadSchema,
  classifyOmniboxInput,
  eurCentsToFcfa,
  MarketplaceSourceSchema,
  ProductUiCardSchema,
  type ReceptionMode,
} from "@lambano/shared";
import { parseCatalogUrl, searchCatalog } from "./catalog-api";
import { resolveInternalApiUrl } from "./server-auth";

export interface OmniboxAssistantQueryInput {
  query: string;
  receptionMode?: ReceptionMode;
  destinationCity?: "LIBREVILLE" | "OWENDO" | "AKANDA";
  quantity?: number;
  marketplace?: string;
}

export interface OmniboxAssistantResult {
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

export interface AssistantApiDeps {
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  cookieHeader?: string;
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

export async function queryOmniboxAssistant(
  input: OmniboxAssistantQueryInput,
  deps: AssistantApiDeps = {},
): Promise<OmniboxAssistantResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const baseUrl = (deps.baseUrl ?? resolveInternalApiUrl()).replace(/\/+$/, "");
  const assistantUrl = deps.baseUrl
    ? `${baseUrl}/assistant/query`
    : deps.cookieHeader
      ? `${baseUrl}/assistant/query`
      : "/api/assistant/query";
  const trimmed = input.query.trim();
  const classified = classifyOmniboxInput(trimmed);
  const parsedMarketplace = input.marketplace
    ? MarketplaceSourceSchema.safeParse(input.marketplace.toUpperCase())
    : null;

  if (!trimmed) {
    const catalogResult = await searchCatalog(
      { query: "", marketplace: input.marketplace },
      fetchImpl,
      baseUrl,
    );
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
    const response = await fetchImpl(assistantUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...(deps.cookieHeader ? { cookie: deps.cookieHeader } : {}),
      },
      credentials: "include",
      body: JSON.stringify({
        input: trimmed,
        receptionMode: input.receptionMode ?? "RELAY_POINT",
        destinationCity: input.destinationCity ?? "LIBREVILLE",
        quantity: input.quantity ?? 1,
        ...(parsedMarketplace?.success ? { marketplace: parsedMarketplace.data } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      const payload = (await response.json()) as {
        mode?: "url_direct" | "ai_assisted" | "manual_fallback";
        llmCalled?: boolean;
        aiEnabled?: boolean;
        manualFallbackRecommended?: boolean;
        messageFr?: string;
        cards?: unknown;
      };
      const cards = validateCardList(payload.cards);
      return {
        mode: payload.mode ?? (classified.kind === "url" ? "url_direct" : "manual_fallback"),
        inputKind: classified.kind,
        llmCalled: classified.kind === "url" ? false : Boolean(payload.llmCalled),
        aiEnabled: Boolean(payload.aiEnabled),
        manualFallbackRecommended: Boolean(payload.manualFallbackRecommended),
        messageFr:
          payload.messageFr ??
          (classified.kind === "url"
            ? "Lien analysé directement sans appel IA."
            : "Résultats catalogue Lambano."),
        cards,
        apiReachable: true,
        error: null,
      };
    }

    if (response.status >= 400 && response.status < 500 && response.status !== 404) {
      let message = "Impossible d'analyser cette requête.";
      try {
        const errBody = (await response.json()) as { message?: string };
        if (errBody.message) {
          message = errBody.message;
        }
      } catch {
        // fallback message
      }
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
  } catch {
    // Fallback below when assistant endpoint is unreachable
  }

  if (classified.kind === "url") {
    const parsedUrlResult = await parseCatalogUrl(classified.url, fetchImpl, baseUrl);
    const cards: AiUiCardPayload[] = parsedUrlResult.product
      ? [
          ProductUiCardSchema.parse({
            cardType: "product_card",
            product: parsedUrlResult.product,
            indicativePriceFcfa: eurCentsToFcfa(parsedUrlResult.product.merchantPriceEurCents),
          }),
        ]
      : [];

    return {
      mode: "url_direct",
      inputKind: "url",
      llmCalled: false,
      aiEnabled: false,
      manualFallbackRecommended: true,
      messageFr: parsedUrlResult.error
        ? parsedUrlResult.error
        : "Lien analysé directement. Connecte-toi pour finaliser ton devis.",
      cards,
      apiReachable: parsedUrlResult.apiReachable,
      error: parsedUrlResult.error,
    };
  }

  const fallbackCatalog = await searchCatalog(
    { query: classified.query, marketplace: input.marketplace },
    fetchImpl,
    baseUrl,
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
      : "Catalogue momentanément hors ligne. Tu peux envoyer ta demande manuellement ou sur WhatsApp.",
    cards: fallbackCards,
    apiReachable: fallbackCatalog.apiReachable,
    error: fallbackCatalog.error,
  };
}
