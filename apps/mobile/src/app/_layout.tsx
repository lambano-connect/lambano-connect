import "../../global.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/ui/screen-state";
import { AuthSessionProvider, useAuthSession } from "@/lib/auth-context";
import i18n from "@/lib/i18n";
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
          title={i18n.t("mobile.error.unexpectedTitle")}
          message={i18n.t("mobile.error.unexpectedMessage")}
          onRetry={retry}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export function RootNavigationGate() {
  const { t } = useTranslation();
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
        <LoadingState label={t("mobile.loading.preparingWorkspace")} />
      </SafeAreaView>
    );
  }

  if (status === "error") {
    return (
      <SafeAreaView className="flex-1 justify-center gap-4 bg-white px-5">
        <ErrorState
          title={t("mobile.network.sessionUnavailable")}
          message={error ?? t("mobile.network.unableToVerifySession")}
          onRetry={() => {
            void refreshSession();
          }}
        />
        <Button variant="outline" onPress={continueAsGuest}>
          <Text className="text-sm font-semibold text-[#09090B]">{t("common.continueToShop")}</Text>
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
        <I18nextProvider i18n={i18n}>
          <AuthSessionProvider>
            <StatusBar style="dark" />
            <RootNavigationGate />
          </AuthSessionProvider>
        </I18nextProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default wrapRootWithSentry(RootLayout);
