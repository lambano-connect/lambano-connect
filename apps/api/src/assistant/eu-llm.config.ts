export const EU_LLM_CONFIG_TOKEN = Symbol("LAMBANO_EU_LLM_CONFIG");

export type EuLlmProvider = "mistral" | "vertex_ai" | "bedrock" | "disabled";

export class EuLlmConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EuLlmConfigurationError";
  }
}

export interface EuLlmConfig {
  enabled: boolean;
  provider: EuLlmProvider;
  region: string;
  model: string;
  endpointUrl: string | null;
  apiKey: string | null;
  hasCredentials: boolean;
  zeroDataRetention: true;
}

const VALID_PROVIDERS = new Set<EuLlmProvider>(["mistral", "vertex_ai", "bedrock", "disabled"]);

export function resolveEuLlmConfig(env: NodeJS.ProcessEnv = process.env): EuLlmConfig {
  const enabled = env.AI_ASSISTANT_ENABLED?.trim().toLowerCase() === "true";
  const rawProvider = (env.AI_LLM_PROVIDER ?? (enabled ? "mistral" : "disabled"))
    .trim()
    .toLowerCase();

  if (!VALID_PROVIDERS.has(rawProvider as EuLlmProvider)) {
    throw new EuLlmConfigurationError(
      `Fournisseur LLM non pris en charge : ${rawProvider}. Valeurs autorisées : mistral, vertex_ai, bedrock, disabled.`,
    );
  }
  const provider = rawProvider as EuLlmProvider;

  if (!enabled || provider === "disabled") {
    return {
      enabled: false,
      provider: "disabled",
      region: "eu-fr-paris",
      model: "disabled",
      endpointUrl: null,
      apiKey: null,
      hasCredentials: false,
      zeroDataRetention: true,
    };
  }

  if (provider === "mistral") {
    const baseUrlRaw = (env.MISTRAL_BASE_URL ?? "https://api.mistral.ai/v1").trim();
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(baseUrlRaw);
    } catch {
      throw new EuLlmConfigurationError("MISTRAL_BASE_URL invalide.");
    }
    const normalizedPathname = parsedUrl.pathname.replace(/\/+$/, "");
    if (
      parsedUrl.protocol !== "https:" ||
      parsedUrl.hostname.toLowerCase() !== "api.mistral.ai" ||
      parsedUrl.port !== "" ||
      parsedUrl.username !== "" ||
      parsedUrl.password !== "" ||
      parsedUrl.search !== "" ||
      parsedUrl.hash !== "" ||
      normalizedPathname !== "/v1"
    ) {
      throw new EuLlmConfigurationError(
        "Résidence RGPD UE-Paris requise : MISTRAL_BASE_URL doit cibler https://api.mistral.ai/v1.",
      );
    }
    const cleanBase = `${parsedUrl.origin}${normalizedPathname}`;
    const apiKey = env.MISTRAL_API_KEY?.trim() || null;
    const model = env.AI_LLM_MODEL?.trim() || "mistral-small-latest";
    return {
      enabled: true,
      provider: "mistral",
      region: "eu-fr-paris",
      model,
      endpointUrl: `${cleanBase}/chat/completions`,
      apiKey,
      hasCredentials: Boolean(apiKey),
      zeroDataRetention: true,
    };
  }

  if (provider === "vertex_ai") {
    const location = (env.VERTEX_AI_LOCATION ?? "europe-west9").trim();
    if (location !== "europe-west9") {
      throw new EuLlmConfigurationError(
        `Résidence RGPD UE-Paris requise : VERTEX_AI_LOCATION doit être europe-west9 (reçu : ${location}).`,
      );
    }
    const projectId = env.VERTEX_AI_PROJECT_ID?.trim() || "";
    const accessToken = env.VERTEX_AI_ACCESS_TOKEN?.trim() || null;
    const model = env.AI_LLM_MODEL?.trim() || "gemini-2.5-flash";
    const endpointUrl = projectId
      ? `https://europe-west9-aiplatform.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/locations/europe-west9/publishers/google/models/${encodeURIComponent(model)}:generateContent`
      : null;

    return {
      enabled: true,
      provider: "vertex_ai",
      region: "europe-west9",
      model,
      endpointUrl,
      apiKey: accessToken,
      hasCredentials: Boolean(projectId && accessToken),
      zeroDataRetention: true,
    };
  }

  const awsRegion = (env.BEDROCK_AWS_REGION ?? env.AWS_REGION ?? "eu-west-3").trim();
  if (awsRegion !== "eu-west-3") {
    throw new EuLlmConfigurationError(
      `Résidence RGPD UE-Paris requise : AWS Bedrock doit utiliser eu-west-3 (reçu : ${awsRegion}).`,
    );
  }
  const model =
    env.BEDROCK_MODEL_ID?.trim() ||
    env.AI_LLM_MODEL?.trim() ||
    "anthropic.claude-haiku-4-5-20251001-v1:0";
  const apiKey = env.AWS_BEARER_TOKEN_BEDROCK?.trim() || env.BEDROCK_API_KEY?.trim() || null;
  const endpointUrl = `https://bedrock-runtime.eu-west-3.amazonaws.com/model/${encodeURIComponent(model)}/converse`;

  return {
    enabled: true,
    provider: "bedrock",
    region: "eu-west-3",
    model,
    endpointUrl,
    apiKey,
    hasCredentials: Boolean(apiKey),
    zeroDataRetention: true,
  };
}
