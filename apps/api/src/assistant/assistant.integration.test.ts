import "reflect-metadata";
import { AiUiCardPayloadSchema, ProvisionalQuoteCardSchema } from "@lambano/shared";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { Test } from "@nestjs/testing";
import { type MemoryDB, memoryAdapter } from "better-auth/adapters/memory";
import { describe, expect, it, vi } from "vitest";
import { AppModule } from "../app.module.js";
import { AUDIT_LOG_WRITER_TOKEN, InMemoryAuditLogWriter } from "../auth/audit-log.service.js";
import type { CreateAuthDependencies } from "../auth/auth.config.js";
import { AUTH_OPTIONS_TOKEN } from "../auth/auth.service.js";
import { InMemoryRateLimitStore, RATE_LIMIT_STORE_TOKEN } from "../auth/rate-limiter.service.js";
import { DB_CONNECTION_TOKEN, DB_TOKEN } from "../db/database.module.js";
import { PricingEngine } from "../pricing/pricing.engine.js";
import { EU_LLM_FETCH_TOKEN } from "./eu-llm.client.js";
import {
  EU_LLM_CONFIG_TOKEN,
  EuLlmConfigurationError,
  resolveEuLlmConfig,
} from "./eu-llm.config.js";

async function bootAssistantApp(options?: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch }) {
  const memoryDb: MemoryDB = { user: [], session: [], account: [], verification: [] };
  const authOverrides: Partial<CreateAuthDependencies> = {
    databaseAdapter: memoryAdapter(memoryDb),
    secret: "test-secret-lambano-connect-32-chars-minimum",
    baseURL: "http://localhost:4000",
    trustedOrigins: ["http://localhost:3000"],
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
    .overrideProvider(EU_LLM_CONFIG_TOKEN)
    .useValue(resolveEuLlmConfig(options?.env ?? {}))
    .overrideProvider(EU_LLM_FETCH_TOKEN)
    .useValue(options?.fetchImpl)
    .compile();

  const app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
  await app.init();
  return { app, pricingEngine: moduleRef.get(PricingEngine) };
}

describe("AssistantModule Omnibox C3 & Conformité RGPD UE-Paris (#17)", () => {
  it("valide la résidence UE-Paris et rejette toute région ou URL hors Paris", () => {
    const disabled = resolveEuLlmConfig({ AI_ASSISTANT_ENABLED: "false" } as NodeJS.ProcessEnv);
    expect(disabled.enabled).toBe(false);
    expect(disabled.hasCredentials).toBe(false);
    expect(
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "false",
        AI_LLM_PROVIDER: "bedrock",
      } as NodeJS.ProcessEnv).enabled,
    ).toBe(false);

    const mistral = resolveEuLlmConfig({
      AI_ASSISTANT_ENABLED: "true",
      AI_LLM_PROVIDER: "mistral",
      MISTRAL_API_KEY: "test-key",
    } as NodeJS.ProcessEnv);
    expect(mistral.endpointUrl).toBe("https://api.mistral.ai/v1/chat/completions");
    expect(mistral.region).toBe("eu-fr-paris");

    const vertex = resolveEuLlmConfig({
      AI_ASSISTANT_ENABLED: "true",
      AI_LLM_PROVIDER: "vertex_ai",
      VERTEX_AI_LOCATION: "europe-west9",
      VERTEX_AI_PROJECT_ID: "proj-1",
      VERTEX_AI_ACCESS_TOKEN: "tok",
    } as NodeJS.ProcessEnv);
    expect(vertex.region).toBe("europe-west9");
    expect(vertex.model).toBe("gemini-2.5-flash");

    expect(() =>
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "bedrock",
        BEDROCK_AWS_REGION: "eu-west-3",
        AWS_BEARER_TOKEN_BEDROCK: "tok",
      } as NodeJS.ProcessEnv),
    ).toThrow(/AWS Bedrock est désactivé/);

    expect(() =>
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_BASE_URL: "https://api.openai.com/v1",
      } as NodeJS.ProcessEnv),
    ).toThrow(EuLlmConfigurationError);

    expect(() =>
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_BASE_URL: "https://api.mistral.ai:8443/v1",
      } as NodeJS.ProcessEnv),
    ).toThrow(EuLlmConfigurationError);

    expect(() =>
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_BASE_URL: "https://api.mistral.ai/evil",
      } as NodeJS.ProcessEnv),
    ).toThrow(EuLlmConfigurationError);

    expect(() =>
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_BASE_URL: "https://user:pass@api.mistral.ai/v1?x=1#y",
      } as NodeJS.ProcessEnv),
    ).toThrow(EuLlmConfigurationError);

    expect(() =>
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "vertex_ai",
        VERTEX_AI_LOCATION: "us-central1",
      } as NodeJS.ProcessEnv),
    ).toThrow(EuLlmConfigurationError);
  });

  it("borne la recherche déterministe à la taille acceptée par le catalogue", async () => {
    const { app } = await bootAssistantApp({
      env: { AI_ASSISTANT_ENABLED: "false" } as NodeJS.ProcessEnv,
    });
    try {
      const response = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({ input: `robe ${"long ".repeat(50)}` }),
      });
      expect(response.statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it("AC4 : AI_ASSISTANT_ENABLED=false fonctionne 100 % en mode lien + recherche manuelle", async () => {
    const { app } = await bootAssistantApp({
      env: { AI_ASSISTANT_ENABLED: "false" } as NodeJS.ProcessEnv,
    });

    try {
      const cfgRes = await app.inject({ method: "GET", url: "/assistant/config" });
      expect(cfgRes.statusCode).toBe(200);
      expect(JSON.parse(cfgRes.payload)).toEqual({
        aiEnabled: false,
        configuredFlag: false,
        provider: "disabled",
        region: "eu-fr-paris",
      });

      const queryRes = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({
          input: "robe noire Shein",
          receptionMode: "RELAY_POINT",
        }),
      });
      expect(queryRes.statusCode).toBe(200);
      const body = JSON.parse(queryRes.payload) as {
        mode: string;
        llmCalled: boolean;
        aiEnabled: boolean;
        manualFallbackRecommended: boolean;
        cards: unknown[];
      };
      expect(body.mode).toBe("manual_fallback");
      expect(body.llmCalled).toBe(false);
      expect(body.aiEnabled).toBe(false);
      expect(body.manualFallbackRecommended).toBe(true);
      expect(body.cards.length).toBeGreaterThanOrEqual(2);
      for (const card of body.cards) {
        expect(AiUiCardPayloadSchema.safeParse(card).success).toBe(true);
      }
    } finally {
      await app.close();
    }
  });

  it("borne la recherche déterministe à la taille acceptée par le catalogue", async () => {
    const { app } = await bootAssistantApp({
      env: { AI_ASSISTANT_ENABLED: "false" } as NodeJS.ProcessEnv,
    });
    try {
      const response = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({ input: `robe ${"long ".repeat(50)}` }),
      });
      expect(response.statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it("AC2 & AC3 & RGPD : URL court-circuite le LLM (0 appel), prix 100 % PricingEngine et zéro PII envoyée au LLM Paris", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  action: "search_catalog",
                  keywords: "robe midi",
                  marketplace: "SHEIN",
                  maxPriceFcfa: 30000,
                  // Même si le modèle tente de renvoyer un prix inventé, il est ignoré
                  inventedTotalFcfa: 999999,
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const { app, pricingEngine } = await bootAssistantApp({
      env: {
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_API_KEY: "mistral-eu-test-key",
      } as NodeJS.ProcessEnv,
      fetchImpl: fetchSpy,
    });

    try {
      // 1. AC2 : URL collée en C3 -> parse_product_url + simulate_quote SANS appel LLM
      const urlRes = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({
          input: "https://fr.shein.com/robe-midi-plissee-soiree-p-10001.html",
          receptionMode: "HOME_DELIVERY_LBV",
        }),
      });
      expect(urlRes.statusCode).toBe(200);
      const urlBody = JSON.parse(urlRes.payload) as {
        mode: string;
        llmCalled: boolean;
        cards: Array<{ cardType: string }>;
      };
      expect(urlBody.mode).toBe("url_direct");
      expect(urlBody.llmCalled).toBe(false);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(urlBody.cards.map((c) => c.cardType)).toEqual([
        "product_card",
        "provisional_quote_card",
      ]);

      // 2. AC3 & RGPD : requête en langage naturel contenant des PII
      const nlRes = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({
          input:
            "Je cherche une robe noire Shein pour grace@example.com joignable au +241062001122 Bearer super-secret-jwt",
          receptionMode: "RELAY_POINT",
        }),
      });
      expect(nlRes.statusCode).toBe(200);
      expect(fetchSpy).toHaveBeenCalledTimes(1);

      const [calledUrl, calledInit] = fetchSpy.mock.calls[0] ?? [];
      expect(String(calledUrl)).toBe("https://api.mistral.ai/v1/chat/completions");
      const headers = calledInit?.headers as Record<string, string>;
      expect(headers["x-mistral-zdr"]).toBe("true");
      const sentBody = String(calledInit?.body ?? "");
      expect(sentBody).not.toContain("grace@example.com");
      expect(sentBody).not.toContain("+241062001122");
      expect(sentBody).not.toContain("super-secret-jwt");

      // 3. RGPD : formats gabonais sans +/00 (241062001122) et avec slashs (06/20/01/12/2)
      const bare241Res = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({
          input: "contact 241062001122 robe",
          receptionMode: "RELAY_POINT",
        }),
      });
      expect(bare241Res.statusCode).toBe(200);
      expect(String(fetchSpy.mock.calls[1]?.[1]?.body ?? "")).not.toContain("241062001122");

      const slashPhoneRes = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({
          input: "contact 06/20/01/12/2 robe",
          receptionMode: "RELAY_POINT",
        }),
      });
      expect(slashPhoneRes.statusCode).toBe(200);
      expect(String(fetchSpy.mock.calls[2]?.[1]?.body ?? "")).not.toContain("06/20/01/12/2");

      const nlBody = JSON.parse(nlRes.payload) as {
        mode: string;
        llmCalled: boolean;
        cards: Array<Record<string, unknown>>;
      };
      expect(nlBody.mode).toBe("ai_assisted");
      expect(nlBody.llmCalled).toBe(true);

      const productCard = nlBody.cards.find((c) => c.cardType === "product_card") as
        | {
            product: {
              title: string;
              merchantPriceEurCents: number;
              estimatedWeightGrams?: number;
              category: "STANDARD";
            };
          }
        | undefined;
      const quoteCard = nlBody.cards.find((c) => c.cardType === "provisional_quote_card");
      expect(productCard).toBeDefined();
      expect(quoteCard).toBeDefined();
      expect(JSON.stringify(quoteCard)).not.toContain("999999");

      if (productCard && quoteCard) {
        const expected = await pricingEngine.simulateQuote({
          items: [
            {
              title: productCard.product.title,
              unitPriceEurCents: productCard.product.merchantPriceEurCents,
              quantity: 1,
              estimatedWeightGrams: productCard.product.estimatedWeightGrams ?? 500,
              category: productCard.product.category,
            },
          ],
          originCountry: "FR",
          destinationCity: "LIBREVILLE",
          receptionMode: "RELAY_POINT",
        });
        expect(ProvisionalQuoteCardSchema.parse(quoteCard)).toEqual(expected.card);
      }
    } finally {
      await app.close();
    }
  });

  it("n'envoie pas de nom ni d'adresse de livraison en texte libre au LLM", async () => {
    const fetchSpy = vi.fn<typeof fetch>();
    const { app } = await bootAssistantApp({
      env: {
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_API_KEY: "mistral-eu-test-key",
      } as NodeJS.ProcessEnv,
      fetchImpl: fetchSpy,
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({
          input: "Je suis Alice Dupont, livre au 12 rue Victor Hugo, cherche une robe",
        }),
      });

      expect(response.statusCode).toBe(200);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(JSON.parse(response.payload).messageFr).toContain("données personnelles");
    } finally {
      await app.close();
    }
  });

  it("ne bloque pas une recherche produit formulée comme une phrase ordinaire", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({ action: "search_catalog", keywords: "robe" }),
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    const { app } = await bootAssistantApp({
      env: {
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_API_KEY: "mistral-eu-test-key",
      } as NodeJS.ProcessEnv,
      fetchImpl: fetchSpy,
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/assistant/query",
        headers: { "content-type": "application/json" },
        payload: JSON.stringify({ input: "Je suis à la recherche d'une robe" }),
      });

      expect(response.statusCode).toBe(200);
      expect(fetchSpy).toHaveBeenCalledOnce();
      expect(JSON.parse(response.payload).llmCalled).toBe(true);
    } finally {
      await app.close();
    }
  });
});
