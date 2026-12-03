import { focusManager, QueryClient } from "@tanstack/react-query";
import { AppState, type AppStateStatus } from "react-native";

export interface AppStateLike {
  addEventListener: (
    type: "change",
    listener: (state: AppStateStatus) => void,
  ) => { remove: () => void };
}

export function createMobileQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 0,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
        networkMode: "online",
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

export function handleAppStateChange(nextStatus: AppStateStatus): void {
  focusManager.setFocused(nextStatus === "active");
}

export function setupAppStateFocusListener(appState: AppStateLike = AppState): () => void {
  const subscription = appState.addEventListener("change", handleAppStateChange);
  return () => {
    subscription.remove();
  };
}
