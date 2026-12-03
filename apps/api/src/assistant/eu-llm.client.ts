import {
  type MarketplaceSource,
  ORDER_NUMBER_REGEX,
  type ParcelCategory,
  scrubPiiText,
} from "@lambano/shared";
import { Inject, Injectable, Optional } from "@nestjs/common";
import { z } from "zod";
import { McpMarketplaceSourceSchema, McpParcelCategorySchema } from "../mcp/mcp-tool-schemas.js";
import { EU_LLM_CONFIG_TOKEN, type EuLlmConfig, EuLlmConfigurationError } from "./eu-llm.config.js";

export const EU_LLM_FETCH_TOKEN = Symbol("LAMBANO_EU_LLM_FETCH");

const AssistantIntentSchema = z.object({
  action: z.enum(["search_catalog", "get_order_tracking"]).default("search_catalog"),
  keywords: z.string().trim().min(1).max(200).optional(),
  marketplace: McpMarketplaceSourceSchema.optional(),
  category: McpParcelCategorySchema.optional(),
  maxPriceFcfa: z.number().int().positive().optional(),
  orderNumber: z.string().regex(ORDER_NUMBER_REGEX).optional(),
});

export interface AssistantIntent {
  action: "search_catalog" | "get_order_tracking";
  keywords?: string;
  marketplace?: MarketplaceSource;
  category?: ParcelCategory;
  maxPriceFcfa?: number;
  orderNumber?: string;
}

const ALLOWED_EU_HOSTS = new Set([
  "api.mistral.ai",
  "europe-west9-aiplatform.googleapis.com",
  "bedrock-runtime.eu-west-3.amazonaws.com",
]);

const SYSTEM_PROMPT = [
  "Tu es l'assistant de routage d'intention Lambano Connect (Europe -> Gabon).",
  "Réponds uniquement en JSON valide avec les champs optionnels :",
  "{ action: 'search_catalog' | 'get_order_tracking', keywords?: string, marketplace?: 'SHEIN'|'ZARA'|'AMAZON'|'TIKTOK_SHOP'|'ASOS'|'OTHER', category?: 'STANDARD'|'ELECTRICAL'|'BULKY'|'DOCUMENT', maxPriceFcfa?: number, orderNumber?: 'LAM-YYYY-NNNN' }.",
  "Règle d'or : ne calcule JAMAIS de prix, frais de transport, commission ou devis.",
].join(" ");

@Injectable()
export class EuLlmClient {
  private readonly fetchImpl: typeof fetch;

  constructor(
    @Inject(EU_LLM_CONFIG_TOKEN)
    private readonly config: EuLlmConfig,
    @Optional()
    @Inject(EU_LLM_FETCH_TOKEN)
    injectedFetch?: typeof fetch,
  ) {
    this.fetchImpl = injectedFetch ?? fetch;
  }

  isAvailable(): boolean {
    return this.config.enabled && this.config.hasCredentials && Boolean(this.config.endpointUrl);
  }

  async extractIntent(rawQuery: string): Promise<AssistantIntent> {
    if (!this.isAvailable() || !this.config.endpointUrl || !this.config.apiKey) {
      throw new EuLlmConfigurationError("Assistant LLM EU-Paris désactivé ou non configuré.");
    }

    const endpoint = new URL(this.config.endpointUrl);
    if (endpoint.protocol !== "https:" || !ALLOWED_EU_HOSTS.has(endpoint.hostname.toLowerCase())) {
      throw new EuLlmConfigurationError(
        `Endpoint non autorisé par la politique RGPD UE-Paris : ${endpoint.hostname}`,
      );
    }

    const scrubbedQuery = scrubPiiText(rawQuery).trim();
    const userMessage = JSON.stringify({
      query: scrubbedQuery,
      zeroDataRetention: true,
    });

    let response: Response;
    if (this.config.provider === "mistral") {
      response = await this.fetchImpl(this.config.endpointUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.config.apiKey}`,
          "x-mistral-zdr": "true",
        },
        body: JSON.stringify({
          model: this.config.model,
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userMessage },
          ],
        }),
        signal: AbortSignal.timeout(8000),
      });
    } else if (this.config.provider === "vertex_ai") {
      response = await this.fetchImpl(this.config.endpointUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
          labels: {
            data_residency: "eu-paris",
            zero_data_retention: "true",
          },
        }),
        signal: AbortSignal.timeout(8000),
      });
    } else {
      response = await this.fetchImpl(this.config.endpointUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          system: [{ text: SYSTEM_PROMPT }],
          messages: [{ role: "user", content: [{ text: userMessage }] }],
          inferenceConfig: { temperature: 0, maxTokens: 300 },
          additionalModelRequestFields: { zero_data_retention: true },
        }),
        signal: AbortSignal.timeout(8000),
      });
    }

    if (!response.ok) {
      throw new Error(`Erreur fournisseur LLM EU-Paris (HTTP ${response.status}).`);
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const rawContent = extractModelText(this.config.provider, payload);
    const parsedJson = parseJsonBlock(rawContent);
    const validated = AssistantIntentSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        action: "search_catalog",
        keywords: scrubbedQuery,
      };
    }

    return {
      action: validated.data.action,
      keywords: validated.data.keywords ? scrubPiiText(validated.data.keywords) : undefined,
      marketplace: validated.data.marketplace,
      category: validated.data.category,
      maxPriceFcfa: validated.data.maxPriceFcfa,
      orderNumber: validated.data.orderNumber,
    };
  }
}

function extractModelText(
  provider: EuLlmConfig["provider"],
  payload: Record<string, unknown>,
): string {
  if (provider === "mistral") {
    const choices = payload.choices as Array<{ message?: { content?: string } }> | undefined;
    return choices?.[0]?.message?.content ?? "{}";
  }
  if (provider === "vertex_ai") {
    const candidates = payload.candidates as
      | Array<{ content?: { parts?: Array<{ text?: string }> } }>
      | undefined;
    return candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  }
  const output = payload.output as { message?: { content?: Array<{ text?: string }> } } | undefined;
  return output?.message?.content?.[0]?.text ?? "{}";
}

function parseJsonBlock(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return {};
  }
}
