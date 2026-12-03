import { BRAND_NAME, BRAND_PROMISE, BRAND_SUBTITLE } from "@lambano/shared";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { OrderCard } from "@/components/ui/order-card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { useAuthSession } from "@/lib/auth-context";
import { trackQuoteRequested } from "@/lib/observability/posthog-mobile";
import { fetchClientOrders } from "@/lib/orders-api";

export default function ClientHomeScreen() {
  const router = useRouter();
  const { status: authStatus, user } = useAuthSession();
  const isSlowConnection = useSlowConnection();

  const ordersQuery = useQuery({
    queryKey: ["orders", "list", user?.id ?? "guest"],
    queryFn: () => fetchClientOrders(),
    enabled: authStatus === "authenticated",
  });

  const activeOrders = (ordersQuery.data?.orders ?? []).slice(0, 2);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-5 px-4 pb-10 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={ordersQuery.isRefetching}
            onRefresh={() => {
              if (authStatus === "authenticated") {
                void ordersQuery.refetch();
              }
            }}
          />
        }
      >
        <View className="gap-2 rounded-2xl bg-[#09090B] p-5">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-[#F2186E]">
              <Text className="text-base font-bold text-[#09090B]">L</Text>
            </View>
            <View className="flex-1">
              <Text className="text-xs font-semibold uppercase tracking-widest text-zinc-300">
                {BRAND_NAME}
              </Text>
              <Text className="text-base font-bold text-white">
                {user ? `Bonjour ${user.name}` : "Bienvenue sur Lambano Connect"}
              </Text>
            </View>
          </View>
          <Text className="text-sm font-semibold text-white">{BRAND_PROMISE}</Text>
          <Text className="text-xs text-zinc-300">{BRAND_SUBTITLE}</Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection} />

        <View className="gap-2.5">
          <Text className="text-base font-bold text-[#09090B]">Actions rapides</Text>

          <Button
            onPress={() => router.push("/(client)/(tabs)/boutique")}
            accessibilityLabel="Acheter un produit en Europe"
          >
            <Text className="text-sm font-semibold text-white">Acheter un produit</Text>
          </Button>

          <Button
            variant="outline"
            onPress={() => router.push("/(client)/boutique/recherche")}
            accessibilityLabel="Coller un lien produit ou rechercher (C3)"
          >
            <Text className="text-sm font-semibold text-[#09090B]">
              Coller un lien ou rechercher (C3)
            </Text>
          </Button>

          <Button
            variant="secondary"
            onPress={() => router.push("/(client)/(tabs)/commandes")}
            accessibilityLabel="Suivre un colis ou une commande"
          >
            <Text className="text-sm font-semibold text-white">Suivre un colis</Text>
          </Button>

          <WhatsAppButton
            label="Envoyer un colis via WhatsApp"
            message="Bonjour Lambano Connect, je souhaite envoyer un colis vers Libreville."
            onPress={() => {
              void trackQuoteRequested({
                channel: "whatsapp",
                source: "home",
              });
            }}
          />
        </View>

        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-[#09090B]">Tes commandes récentes</Text>
            <Button
              variant="ghost"
              onPress={() => router.push("/(client)/(tabs)/commandes")}
              accessibilityLabel="Voir toutes mes commandes"
            >
              <Text className="text-xs font-semibold text-[#A00F48]">Tout voir</Text>
            </Button>
          </View>

          {authStatus !== "authenticated" ? (
            <EmptyState
              title="Connecte-toi pour suivre tes commandes"
              message="Retrouve tes achats Shein, Zara, Amazon ou TikTok Shop et suis chaque étape jusqu'à Libreville."
              actionLabel="Te connecter"
              onAction={() => router.push("/connexion")}
            />
          ) : ordersQuery.isLoading ? (
            <LoadingState label="Chargement de tes commandes..." />
          ) : ordersQuery.isError ? (
            <ErrorState
              message={
                ordersQuery.error instanceof Error
                  ? ordersQuery.error.message
                  : "Impossible de récupérer tes commandes."
              }
              onRetry={() => {
                void ordersQuery.refetch();
              }}
            />
          ) : activeOrders.length === 0 ? (
            <EmptyState
              title="Aucune commande en cours"
              message="Explore la boutique partenaire ou colle un lien produit pour démarrer ta première commande."
              actionLabel="Explorer la boutique"
              onAction={() => router.push("/(client)/(tabs)/boutique")}
            />
          ) : (
            <View className="gap-3">
              {activeOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onPress={() =>
                    router.push({
                      pathname: "/(client)/commandes/[id]",
                      params: { id: order.id },
                    })
                  }
                />
              ))}
            </View>
          )}
        </View>

        <WhatsAppButton />

        <View className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
          <Text className="text-xs leading-5 text-[#52525B]">
            Information client : Le transport est aux risques et périls du client. Aucun tarif ni
            délai fixe n&apos;est appliqué sans devis validé.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
