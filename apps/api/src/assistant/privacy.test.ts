import { describe, expect, it, vi } from "vitest";
import { EuLlmClient } from "./eu-llm.client.js";
import { resolveEuLlmConfig } from "./eu-llm.config.js";
import { containsLikelyIdentityOrAddress } from "./privacy.js";

describe("assistant query privacy", () => {
  it("detects explicit names and street addresses without rejecting ordinary searches", () => {
    expect(
      containsLikelyIdentityOrAddress(
        "Je suis Alice Dupont, livraison au 12 rue Victor Hugo, cherche une robe",
      ),
    ).toBe(true);
    expect(containsLikelyIdentityOrAddress("Je m'appelle Alice Dupont")).toBe(true);
    expect(containsLikelyIdentityOrAddress("Je suis à la recherche d'une robe")).toBe(false);
    expect(containsLikelyIdentityOrAddress("Je suis intéressée par une robe")).toBe(false);
  });

  it("blocks identifying text at the LLM client boundary before making a request", async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const client = new EuLlmClient(
      resolveEuLlmConfig({
        AI_ASSISTANT_ENABLED: "true",
        AI_LLM_PROVIDER: "mistral",
        MISTRAL_API_KEY: "test-key",
      } as NodeJS.ProcessEnv),
      fetchImpl,
    );

    await expect(
      client.extractIntent(
        "Je suis Alice Dupont, livraison au 12 rue Victor Hugo, cherche une robe",
      ),
    ).rejects.toThrow(/nom ou une adresse/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
