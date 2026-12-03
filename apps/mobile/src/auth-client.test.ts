import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  extractBearerToken,
  fetchCurrentSession,
  mapAuthErrorMessage,
  requestPasswordReset,
  signInWithIdentifier,
  signOutSession,
  signUpWithPhone,
} from "./lib/auth-client";
import { AUTH_TOKEN_STORAGE_KEY, type TokenStorageAdapter } from "./lib/secure-storage";

function createMemoryStorage(): {
  adapter: TokenStorageAdapter;
  map: Map<string, string>;
} {
  const map = new Map<string, string>();
  return {
    map,
    adapter: {
      async getItem(key) {
        return map.get(key) ?? null;
      },
      async setItem(key, value) {
        map.set(key, value);
      },
      async deleteItem(key) {
        map.delete(key);
      },
    },
  };
}

describe("auth-client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("extrait le jeton Bearer depuis payload.token ou l'en-tête set-auth-token", () => {
    expect(
      extractBearerToken({ token: "tok_body" }, new Headers({ "set-auth-token": "tok_hdr" })),
    ).toBe("tok_body");

    expect(extractBearerToken({}, new Headers({ "set-auth-token": "tok_hdr_only" }))).toBe(
      "tok_hdr_only",
    );

    expect(extractBearerToken(null, new Headers())).toBeNull();
  });

  it("persiste le jeton dans SecureStore lors du signInWithIdentifier", async () => {
    const { adapter, map } = createMemoryStorage();
    const fetchImpl = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          token: "bearer_tok_123",
          user: {
            id: "usr_1",
            name: "Grace Mba",
            email: "grace@lambano.test",
            phone: "+241062001122",
            role: "client",
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json", "set-auth-token": "bearer_tok_123" },
        },
      );
    }) as unknown as typeof fetch;

    const result = await signInWithIdentifier(
      { identifier: "062001122", password: "secretPassword1" },
      { fetchImpl, storage: adapter, baseUrl: "https://api.lambano.test" },
    );

    expect(result.ok).toBe(true);
    expect(result.data?.token).toBe("bearer_tok_123");
    expect(result.data?.user.role).toBe("client");
    expect(map.get(AUTH_TOKEN_STORAGE_KEY)).toBe("bearer_tok_123");
  });

  it("envoie cgvAccepted=true lors de l'inscription par téléphone", async () => {
    const { adapter, map } = createMemoryStorage();
    let capturedBody: Record<string, unknown> | null = null;
    const fetchImpl = vi.fn(async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      return new Response(
        JSON.stringify({
          user: {
            id: "usr_2",
            name: "Kevin Obiang",
            phone: "+241077112233",
            role: "client",
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json", "set-auth-token": "hdr_tok_456" },
        },
      );
    }) as unknown as typeof fetch;

    const result = await signUpWithPhone(
      {
        name: "Kevin Obiang",
        phone: "077112233",
        password: "Password123!",
        cgvAccepted: true,
      },
      { fetchImpl, storage: adapter, baseUrl: "https://api.lambano.test" },
    );

    expect(result.ok).toBe(true);
    expect(capturedBody).toMatchObject({ cgvAccepted: true, phone: "077112233" });
    expect(map.get(AUTH_TOKEN_STORAGE_KEY)).toBe("hdr_tok_456");
  });

  it("préserve le jeton sur erreur serveur 5xx mais le supprime sur 401 ou session nulle", async () => {
    const { adapter, map } = createMemoryStorage();
    await adapter.setItem(AUTH_TOKEN_STORAGE_KEY, "persistent_tok");

    const fetch503 = vi.fn(
      async () => new Response("Service Unavailable", { status: 503 }),
    ) as unknown as typeof fetch;
    const res503 = await fetchCurrentSession({
      fetchImpl: fetch503,
      storage: adapter,
      baseUrl: "https://api.lambano.test",
    });
    expect(res503.status).toBe("error");
    expect(map.get(AUTH_TOKEN_STORAGE_KEY)).toBe("persistent_tok");

    const fetch401 = vi.fn(
      async () => new Response("Unauthorized", { status: 401 }),
    ) as unknown as typeof fetch;
    const res401 = await fetchCurrentSession({
      fetchImpl: fetch401,
      storage: adapter,
      baseUrl: "https://api.lambano.test",
    });
    expect(res401.status).toBe("unauthenticated");
    expect(map.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
  });

  it("supprime toujours le jeton local lors de signOutSession même si l'API échoue", async () => {
    const { adapter, map } = createMemoryStorage();
    await adapter.setItem(AUTH_TOKEN_STORAGE_KEY, "tok_to_clear");

    const fetchFail = vi.fn(async () => {
      throw new Error("Network offline");
    }) as unknown as typeof fetch;

    await signOutSession({
      fetchImpl: fetchFail,
      storage: adapter,
      baseUrl: "https://api.lambano.test",
    });

    expect(map.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
  });

  it("traduit les codes Better-Auth en français avec tutoiement et gère reset password", async () => {
    expect(mapAuthErrorMessage("INVALID_EMAIL_OR_PASSWORD")).toContain("Ton e-mail");
    expect(mapAuthErrorMessage("CGV_REQUIRED")).toContain("Tu dois accepter");
    expect(mapAuthErrorMessage("TOO_MANY_REQUESTS")).toContain("Patiente");
    expect(mapAuthErrorMessage("INVALID_PHONE_NUMBER")).toContain("numéro de téléphone");
    expect(mapAuthErrorMessage("INVALID_EMAIL")).toBe("Indique une adresse e-mail valide.");
    expect(mapAuthErrorMessage("PASSWORD_TOO_LONG")).toContain("Ton mot de passe");
    expect(mapAuthErrorMessage("FAILED_TO_CREATE_USER")).toContain("ton compte");
    expect(mapAuthErrorMessage("FAILED_TO_CREATE_SESSION")).toContain("ta session");

    const fetchReset = vi.fn(
      async () => new Response(JSON.stringify({ status: true }), { status: 200 }),
    ) as unknown as typeof fetch;
    const resetRes = await requestPasswordReset(
      { email: "client@lambano.test" },
      { fetchImpl: fetchReset, baseUrl: "https://api.lambano.test" },
    );
    expect(resetRes.ok).toBe(true);
  });

  it("préserve le jeton SecureStore sur 200 OK non-JSON (portail captif HTML) mais le supprime sur JSON null", async () => {
    const { adapter, map } = createMemoryStorage();
    await adapter.setItem(AUTH_TOKEN_STORAGE_KEY, "valid_user_token");

    const fetchCaptivePortal = vi.fn(
      async () =>
        new Response("<html><body>Captive Portal Login</body></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    ) as unknown as typeof fetch;

    const portalResult = await fetchCurrentSession({
      fetchImpl: fetchCaptivePortal,
      storage: adapter,
      baseUrl: "https://api.lambano.test",
    });
    expect(portalResult.status).toBe("error");
    expect(map.get(AUTH_TOKEN_STORAGE_KEY)).toBe("valid_user_token");

    const fetchNullJson = vi.fn(
      async () =>
        new Response("null", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    ) as unknown as typeof fetch;

    const nullResult = await fetchCurrentSession({
      fetchImpl: fetchNullJson,
      storage: adapter,
      baseUrl: "https://api.lambano.test",
    });
    expect(nullResult.status).toBe("unauthenticated");
    expect(map.has(AUTH_TOKEN_STORAGE_KEY)).toBe(false);
  });
});
