import {
  type AiUiCardPayload,
  AiUiCardPayloadSchema,
  type CatalogProduct,
  classifyOmniboxInput,
  eurCentsToFcfa,
  ORDER_NUMBER_REGEX,
  ProductUiCardSchema,
  scrubPiiText,
} from "@lambano/shared";
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { z } from "zod";
import type { AuthenticatedUser } from "../auth/decorators.js";
import { CatalogService } from "../catalog/catalog.service.js";
import {
  CatalogProductNotFoundError,
  InvalidCatalogUrlError,
  UnsupportedCatalogMarketplaceError,
} from "../catalog/catalog.types.js";
import { McpMarketplaceSourceSchema, McpReceptionModeSchema } from "../mcp/mcp-tool-schemas.js";
import { OrderService } from "../orders/orders.service.js";
import { PricingEngine } from "../pricing/pricing.engine.js";
import { EuLlmClient } from "./eu-llm.client.js";
import { EU_LLM_CONFIG_TOKEN, type EuLlmConfig } from "./eu-llm.config.js";

export const OmniboxQueryRequestSchema = z.object({
  input: z.string().trim().min(1, "Saisis un lien produit ou une recherche.").max(1000),
  receptionMode: McpReceptionModeSchema.default("RELAY_POINT"),
  destinationCity: z.enum(["LIBREVILLE", "OWENDO", "AKANDA"]).default("LIBREVILLE"),
  quantity: z.number().int().min(1).max(50).default(1),
  marketplace: McpMarketplaceSourceSchema.optional(),
});

export interface AssistantPublicConfig {
  aiEnabled: boolean;
  configuredFlag: boolean;
  provider: string;
  region: string;
}

export interface OmniboxQueryResponse {
  mode: "url_direct" | "ai_assisted" | "manual_fallback";
  llmCalled: boolean;
  aiEnabled: boolean;
  manualFallbackRecommended: boolean;
  messageFr: string;
  cards: AiUiCardPayload[];
}

function extractOrderNumberFromText(text: string): string | null {
  const match = /\b(LAM-\d{4}-\d{4,})\b/i.exec(text);
  if (!match?.[1]) {
    return null;
  }
  const upper = match[1].toUpperCase();
  return ORDER_NUMBER_REGEX.test(upper) ? upper : null;
}

function extractMaxPriceFcfaFromText(text: string): number | undefined {
  const match =
    /(?:moins de|max|budget|<=?)\s*(\d[\d\s\u202f\u00a0]{2,})\s*(?:fcfa|f\b|xaf)?/i.exec(text);
  if (!match?.[1]) {
    return undefined;
  }
  const digits = match[1].replace(/[^\d]/g, "");
  const value = Number.parseInt(digits, 10);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

function containsLikelyIdentityOrAddress(text: string): boolean {
  return (
    /\b(?:je m'appelle|mon nom est)\s+[a-zà-öø-ÿ'-]+(?:\s+[a-zà-öø-ÿ'-]+){0,2}\b/i.test(text) ||
    /\bje suis\s+[a-zà-öø-ÿ'-]+\s+[a-zà-öø-ÿ'-]+\b/i.test(text) ||
    /\b\d{1,5}\s+(?:rue|avenue|av\.?|boulevard|bd\.?|route|impasse|allée|chemin)\b/i.test(text) ||
    /\b(?:j'habite|habite|livre|livraison)\s+(?:au|à|chez)\s+\d{1,5}\b/i.test(text)
  );
}

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    @Inject(EU_LLM_CONFIG_TOKEN)
    private readonly llmConfig: EuLlmConfig,
    @Inject(EuLlmClient)
    private readonly llmClient: EuLlmClient,
    @Inject(CatalogService)
    private readonly catalogService: CatalogService,
    @Inject(PricingEngine)
    private readonly pricingEngine: PricingEngine,
    @Inject(OrderService)
    private readonly orderService: OrderService,
  ) {}

  getPublicConfig(): AssistantPublicConfig {
    return {
      aiEnabled: this.llmClient.isAvailable(),
      configuredFlag: this.llmConfig.enabled,
      provider: this.llmConfig.provider,
      region: this.llmConfig.region,
    };
  }

  async queryOmnibox(
    actor: AuthenticatedUser | null,
    rawBody: unknown,
  ): Promise<OmniboxQueryResponse> {
    const parsedBody = OmniboxQueryRequestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const issue = parsedBody.error.issues[0]?.message ?? "Requête Omnibox invalide.";
      throw new BadRequestException(issue);
    }

    const body = parsedBody.data;
    const classified = classifyOmniboxInput(body.input);

    if (classified.kind === "url") {
      let product: CatalogProduct;
      try {
        product = await this.catalogService.parseUrl(classified.url);
      } catch (error) {
        if (error instanceof InvalidCatalogUrlError) {
          throw new BadRequestException(error.message);
        }
        if (error instanceof UnsupportedCatalogMarketplaceError) {
          throw new UnprocessableEntityException(error.message);
        }
        if (error instanceof CatalogProductNotFoundError) {
          throw new NotFoundException(error.message);
        }
        throw error;
      }

      const quote = await this.pricingEngine.simulateQuote({
        items: [
          {
            title: product.title,
            unitPriceEurCents: product.merchantPriceEurCents,
            quantity: body.quantity,
            estimatedWeightGrams: product.estimatedWeightGrams ?? 500,
            category: product.category,
          },
        ],
        originCountry: "FR",
        destinationCity: body.destinationCity,
        receptionMode: body.receptionMode,
      });

      const cards: AiUiCardPayload[] = [
        AiUiCardPayloadSchema.parse(
          ProductUiCardSchema.parse({
            cardType: "product_card",
            product,
            indicativePriceFcfa: eurCentsToFcfa(product.merchantPriceEurCents),
          }),
        ),
        AiUiCardPayloadSchema.parse(quote.card),
      ];

      return {
        mode: "url_direct",
        llmCalled: false,
        aiEnabled: this.llmClient.isAvailable(),
        manualFallbackRecommended: false,
        messageFr:
          "Lien produit analysé directement (0 jeton LLM). Pré-devis calculé par le moteur tarifaire Lambano.",
        cards,
      };
    }

    if (containsLikelyIdentityOrAddress(classified.query)) {
      return {
        mode: "manual_fallback",
        llmCalled: false,
        aiEnabled: this.llmClient.isAvailable(),
        manualFallbackRecommended: true,
        messageFr:
          "Pour protéger tes données personnelles, ne saisis pas de nom ni d'adresse dans la recherche. Colle un lien produit ou une description sans données personnelles.",
        cards: [],
      };
    }

    const scrubbedQuery = scrubPiiText(classified.query).trim();
    const catalogQuery = scrubbedQuery.slice(0, 200);
    const detectedOrderNumber = extractOrderNumberFromText(scrubbedQuery);
    const detectedMaxPriceFcfa = extractMaxPriceFcfaFromText(scrubbedQuery);

    let llmCalled = false;
    if (this.llmClient.isAvailable()) {
      try {
        llmCalled = true;
        const intent = await this.llmClient.extractIntent(scrubbedQuery);

        if (intent.action === "get_order_tracking" && intent.orderNumber) {
          if (!actor) {
            return {
              mode: "manual_fallback",
              llmCalled: true,
              aiEnabled: true,
              manualFallbackRecommended: true,
              messageFr:
                "Connecte-toi à ton compte Lambano pour consulter le suivi de ta commande.",
              cards: [],
            };
          }
          const tracking = await this.orderService.getOrderTracking(actor, {
            orderNumber: intent.orderNumber,
          });
          return {
            mode: "ai_assisted",
            llmCalled: true,
            aiEnabled: true,
            manualFallbackRecommended: false,
            messageFr: `Suivi de la commande ${tracking.card.orderNumber}.`,
            cards: [AiUiCardPayloadSchema.parse(tracking.card)],
          };
        }

        const searchTerms = (intent.keywords?.trim() || catalogQuery).slice(0, 200);
        const items =
          searchTerms.length >= 2
            ? await this.catalogService.searchCatalog({
                query: searchTerms,
                marketplace: body.marketplace ?? intent.marketplace,
                category: intent.category,
                maxPriceFcfa: intent.maxPriceFcfa ?? detectedMaxPriceFcfa,
                limit: 6,
              })
            : [];

        const cards: AiUiCardPayload[] = items.map((product) =>
          AiUiCardPayloadSchema.parse(
            ProductUiCardSchema.parse({
              cardType: "product_card",
              product,
              indicativePriceFcfa: eurCentsToFcfa(product.merchantPriceEurCents),
            }),
          ),
        );

        const firstProduct = items[0];
        if (firstProduct) {
          const quote = await this.pricingEngine.simulateQuote({
            items: [
              {
                title: firstProduct.title,
                unitPriceEurCents: firstProduct.merchantPriceEurCents,
                quantity: body.quantity,
                estimatedWeightGrams: firstProduct.estimatedWeightGrams ?? 500,
                category: firstProduct.category,
              },
            ],
            originCountry: "FR",
            destinationCity: body.destinationCity,
            receptionMode: body.receptionMode,
          });
          cards.push(AiUiCardPayloadSchema.parse(quote.card));
        }

        return {
          mode: "ai_assisted",
          llmCalled: true,
          aiEnabled: true,
          manualFallbackRecommended: items.length === 0,
          messageFr:
            items.length > 0
              ? `${items.length} article${items.length > 1 ? "s" : ""} trouvé${items.length > 1 ? "s" : ""} ; pré-devis calculé par le moteur tarifaire.`
              : "Aucun article exact dans le catalogue synchronisé. Colle un lien produit ou utilise la demande manuelle.",
          cards,
        };
      } catch (error) {
        this.logger.warn(
          `Repli manuel Omnibox après erreur LLM EU-Paris : ${scrubPiiText(error instanceof Error ? error.message : String(error))}`,
        );
      }
    }

    if (detectedOrderNumber) {
      if (!actor) {
        return {
          mode: "manual_fallback",
          llmCalled,
          aiEnabled: this.llmClient.isAvailable(),
          manualFallbackRecommended: true,
          messageFr:
            "Connecte-toi à ton compte pour consulter le suivi de ta commande, ou colle un lien produit.",
          cards: [],
        };
      }
      try {
        const tracking = await this.orderService.getOrderTracking(actor, {
          orderNumber: detectedOrderNumber,
        });
        return {
          mode: "manual_fallback",
          llmCalled,
          aiEnabled: this.llmClient.isAvailable(),
          manualFallbackRecommended: false,
          messageFr: `Suivi déterministe de la commande ${tracking.card.orderNumber}.`,
          cards: [AiUiCardPayloadSchema.parse(tracking.card)],
        };
      } catch {
        return {
          mode: "manual_fallback",
          llmCalled,
          aiEnabled: this.llmClient.isAvailable(),
          manualFallbackRecommended: true,
          messageFr:
            "Commande introuvable ou non accessible avec ce compte. Vérifie le numéro LAM-YYYY-NNNN.",
          cards: [],
        };
      }
    }

    const fallbackItems =
      catalogQuery.length >= 2
        ? await this.catalogService.searchCatalog({
            query: catalogQuery,
            marketplace: body.marketplace,
            maxPriceFcfa: detectedMaxPriceFcfa,
            limit: 6,
          })
        : [];

    const fallbackCards: AiUiCardPayload[] = fallbackItems.map((product) =>
      AiUiCardPayloadSchema.parse(
        ProductUiCardSchema.parse({
          cardType: "product_card",
          product,
          indicativePriceFcfa: eurCentsToFcfa(product.merchantPriceEurCents),
        }),
      ),
    );

    const firstFallback = fallbackItems[0];
    if (firstFallback) {
      const quote = await this.pricingEngine.simulateQuote({
        items: [
          {
            title: firstFallback.title,
            unitPriceEurCents: firstFallback.merchantPriceEurCents,
            quantity: body.quantity,
            estimatedWeightGrams: firstFallback.estimatedWeightGrams ?? 500,
            category: firstFallback.category,
          },
        ],
        originCountry: "FR",
        destinationCity: body.destinationCity,
        receptionMode: body.receptionMode,
      });
      fallbackCards.push(AiUiCardPayloadSchema.parse(quote.card));
    }

    return {
      mode: "manual_fallback",
      llmCalled,
      aiEnabled: this.llmClient.isAvailable(),
      manualFallbackRecommended: true,
      messageFr:
        fallbackItems.length > 0
          ? "Assistant IA désactivé : résultats catalogue et estimation déterministe affichés. Tu peux aussi coller un lien produit."
          : "Assistant IA désactivé : colle directement l'URL de ton article ou utilise le formulaire manuel.",
      cards: fallbackCards,
    };
  }
}
