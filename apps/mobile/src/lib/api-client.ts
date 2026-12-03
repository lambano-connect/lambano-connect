import { useSyncExternalStore } from "react";
import { getApiBaseUrl } from "./env";
import { getStoredAuthToken, type TokenStorageAdapter } from "./secure-storage";

export const DEFAULT_SLOW_THRESHOLD_MS = 2000;
export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

type Listener = () => void;

const listeners = new Set<Listener>();
const activeSlowRequestIds = new Set<number>();
let nextRequestId = 1;

function emitSlowConnectionChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getSlowConnectionState(): boolean {
  return activeSlowRequestIds.size > 0;
}

export function subscribeSlowConnection(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSlowConnection(): boolean {
  return useSyncExternalStore(
    subscribeSlowConnection,
    getSlowConnectionState,
    getSlowConnectionState,
  );
}

export function resetSlowConnectionForTesting(): void {
  activeSlowRequestIds.clear();
  emitSlowConnectionChange();
}

export class ApiHttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly isNetworkError: boolean;
  readonly isTimeout: boolean;

  constructor(
    message: string,
    options: {
      status: number;
      code?: string;
      isNetworkError?: boolean;
      isTimeout?: boolean;
    },
  ) {
    super(message);
    this.name = "ApiHttpError";
    this.status = options.status;
    this.code = options.code;
    this.isNetworkError = Boolean(options.isNetworkError);
    this.isTimeout = Boolean(options.isTimeout);
  }
}

export interface ApiFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  token?: string | null;
  includeAuth?: boolean;
  timeoutMs?: number;
  slowThresholdMs?: number;
  signal?: AbortSignal;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  storage?: TokenStorageAdapter;
  onSlowConnection?: (isSlow: boolean) => void;
}

export interface ApiFetchRawResult {
  response: Response;
  rawText: string;
  parsedJson: unknown;
  isValidJson: boolean;
  wasSlow: boolean;
}

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

export async function apiFetchRaw(
  path: string,
  options: ApiFetchOptions = {},
): Promise<ApiFetchRawResult> {
  const {
    method = "GET",
    body,
    headers = {},
    token,
    includeAuth = true,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    slowThresholdMs = DEFAULT_SLOW_THRESHOLD_MS,
    signal: externalSignal,
    baseUrl = getApiBaseUrl(),
    fetchImpl = fetch,
    storage,
    onSlowConnection,
  } = options;

  const resolvedToken =
    token !== undefined ? token : includeAuth ? await getStoredAuthToken(storage) : null;

  const normalizedHeaders = new Headers(headers);
  if (!normalizedHeaders.has("accept")) {
    normalizedHeaders.set("accept", "application/json");
  }
  if (body !== undefined && !normalizedHeaders.has("content-type")) {
    normalizedHeaders.set("content-type", "application/json");
  }
  if (resolvedToken) {
    normalizedHeaders.set("authorization", `Bearer ${resolvedToken}`);
  }
  const requestHeaders = Object.fromEntries(normalizedHeaders.entries());

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const requestId = nextRequestId;
  nextRequestId += 1;
  let markedSlow = false;

  const slowHandle = setTimeout(() => {
    markedSlow = true;
    activeSlowRequestIds.add(requestId);
    emitSlowConnectionChange();
    onSlowConnection?.(true);
  }, slowThresholdMs);

  const targetUrl = path.startsWith("http")
    ? path
    : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  try {
    const response = await fetchImpl(targetUrl, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const rawText =
      typeof response.text === "function"
        ? await response.text()
        : typeof response.json === "function"
          ? JSON.stringify(await response.json())
          : "";

    let parsedJson: unknown = null;
    let isValidJson = false;
    if (rawText.trim().length > 0) {
      try {
        parsedJson = JSON.parse(rawText);
        isValidJson = true;
      } catch {
        isValidJson = false;
      }
    }

    const bufferedResponse = new Response(
      NULL_BODY_STATUSES.has(response.status) ? null : rawText,
      {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      },
    );

    return {
      response: bufferedResponse,
      rawText,
      parsedJson,
      isValidJson,
      wasSlow: markedSlow,
    };
  } catch {
    if (timedOut) {
      throw new ApiHttpError(
        "La connexion est très lente et la requête a expiré. Tes informations sont conservées, tu peux réessayer.",
        { status: 0, isNetworkError: true, isTimeout: true },
      );
    }
    throw new ApiHttpError(
      "Impossible de joindre le serveur Lambano. Vérifie ta connexion et réessaie.",
      { status: 0, isNetworkError: true, isTimeout: false },
    );
  } finally {
    clearTimeout(timeoutHandle);
    clearTimeout(slowHandle);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
    if (markedSlow) {
      activeSlowRequestIds.delete(requestId);
      emitSlowConnectionChange();
      onSlowConnection?.(false);
    }
  }
}

export async function parseJsonSafely<T = unknown>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
