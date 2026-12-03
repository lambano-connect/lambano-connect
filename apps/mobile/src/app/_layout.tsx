import "../../global.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/ui/screen-state";
import { AuthSessionProvider, useAuthSession } from "@/lib/auth-context";
import {
  captureMobileException,
  initMobileSentry,
  wrapRootWithSentry,
} from "@/lib/observability/sentry-mobile";
import { createMobileQueryClient, setupAppStateFocusListener } from "@/lib/query-client";
import { isOperatorRole, isRouteAllowedForRole, resolveLandingRoute } from "@/lib/role-routing";

initMobileSentry();

export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => {
    captureMobileException(error);
  }, [error]);

  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 justify-center bg-white px-5">
        <ErrorState
          title="Incident technique"
          message="Une erreur inattendue est survenue. Aucune donnée personnelle n'a été transmise."
          onRetry={retry}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export function RootNavigationGate() {
  const router = useRouter();
  const segments = useSegments();
  const {
    status,
    user,
    error,
    pendingSignOutRedirect,
    clearPendingSignOutRedirect,
    refreshSession,
    continueAsGuest,
  } = useAuthSession();

  useEffect(() => {
    return setupAppStateFocusListener();
  }, []);

  useEffect(() => {
    if (status === "loading" || status === "error") {
      return;
    }

    const currentSegments = segments as readonly string[];
    const rootSegment = currentSegments[0];

    if (isOperatorRole(user?.role)) {
      clearPendingSignOutRedirect();
      if (rootSegment !== "(operator)") {
        router.replace("/(operator)");
      }
      return;
    }

    if (rootSegment === "connexion") {
      clearPendingSignOutRedirect();
      return;
    }

    if (pendingSignOutRedirect) {
      if (rootSegment === "(operator)") {
        return;
      }
      clearPendingSignOutRedirect();
    }

    if (rootSegment && !isRouteAllowedForRole(user?.role, currentSegments)) {
      router.replace(resolveLandingRoute(user?.role));
    }
  }, [clearPendingSignOutRedirect, pendingSignOutRedirect, router, segments, status, user?.role]);

  if (status === "loading") {
    return (
      <SafeAreaView className="flex-1 justify-center bg-white px-5">
        <LoadingState label="Préparation de ton espace Lambano Connect..." />
      </SafeAreaView>
    );
  }

  if (status === "error") {
    return (
      <SafeAreaView className="flex-1 justify-center gap-4 bg-white px-5">
        <ErrorState
          title="Session temporairement indisponible"
          message={error ?? "Impossible de vérifier ta session sur ce réseau."}
          onRetry={() => {
            void refreshSession();
          }}
        />
        <Button variant="outline" onPress={continueAsGuest}>
          <Text className="text-sm font-semibold text-[#09090B]">Continuer vers la boutique</Text>
        </Button>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-white">
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="connexion" />
        <Stack.Screen name="(client)" />
        <Stack.Screen name="(operator)" />
      </Stack>
    </View>
  );
}

function RootLayout() {
  const [queryClient] = useState(() => createMobileQueryClient());

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider>
          <StatusBar style="dark" />
          <RootNavigationGate />
        </AuthSessionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default wrapRootWithSentry(RootLayout);
