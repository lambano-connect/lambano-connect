import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export const AUTH_TOKEN_STORAGE_KEY = "lambano_auth_token" as const;

export interface TokenStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

const memoryFallbackStore = new Map<string, string>();

const webStorageAdapter: TokenStorageAdapter = {
  async getItem(key) {
    try {
      if (
        typeof globalThis !== "undefined" &&
        "localStorage" in globalThis &&
        globalThis.localStorage
      ) {
        return globalThis.localStorage.getItem(key);
      }
    } catch {
      // Fallback to in-memory storage when localStorage is restricted
    }
    return memoryFallbackStore.get(key) ?? null;
  },
  async setItem(key, value) {
    try {
      if (
        typeof globalThis !== "undefined" &&
        "localStorage" in globalThis &&
        globalThis.localStorage
      ) {
        globalThis.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Fallback to in-memory storage
    }
    memoryFallbackStore.set(key, value);
  },
  async deleteItem(key) {
    try {
      if (
        typeof globalThis !== "undefined" &&
        "localStorage" in globalThis &&
        globalThis.localStorage
      ) {
        globalThis.localStorage.removeItem(key);
      }
    } catch {
      // Ignore restricted web storage errors
    }
    memoryFallbackStore.delete(key);
  },
};

const nativeSecureStoreAdapter: TokenStorageAdapter = {
  async getItem(key) {
    return SecureStore.getItemAsync(key);
  },
  async setItem(key, value) {
    await SecureStore.setItemAsync(key, value);
  },
  async deleteItem(key) {
    await SecureStore.deleteItemAsync(key);
  },
};

let overrideStorageAdapter: TokenStorageAdapter | null = null;

export function setTokenStorageAdapterForTesting(adapter: TokenStorageAdapter | null): void {
  overrideStorageAdapter = adapter;
}

export function getTokenStorageAdapter(customAdapter?: TokenStorageAdapter): TokenStorageAdapter {
  if (customAdapter) {
    return customAdapter;
  }
  if (overrideStorageAdapter) {
    return overrideStorageAdapter;
  }
  if (Platform.OS === "web") {
    return webStorageAdapter;
  }
  return nativeSecureStoreAdapter;
}

export async function getStoredAuthToken(
  customAdapter?: TokenStorageAdapter,
): Promise<string | null> {
  const token = await getTokenStorageAdapter(customAdapter).getItem(AUTH_TOKEN_STORAGE_KEY);
  const trimmed = token?.trim();
  return trimmed ? trimmed : null;
}

export async function setStoredAuthToken(
  token: string,
  customAdapter?: TokenStorageAdapter,
): Promise<void> {
  const trimmed = token.trim();
  if (!trimmed) {
    return;
  }
  await getTokenStorageAdapter(customAdapter).setItem(AUTH_TOKEN_STORAGE_KEY, trimmed);
}

export async function clearStoredAuthToken(customAdapter?: TokenStorageAdapter): Promise<void> {
  await getTokenStorageAdapter(customAdapter).deleteItem(AUTH_TOKEN_STORAGE_KEY);
}
