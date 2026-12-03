import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { useAuthSession } from "@/lib/auth-context";
import { fetchNotifications } from "@/lib/orders-api";

export default function NotificationsScreen() {
  const router = useRouter();
  const { status: authStatus, user } = useAuthSession();
  const isSlowConnection = useSlowConnection();

  const notificationsQuery = useQuery({
    queryKey: ["notifications", "list", user?.id ?? "guest"],
    queryFn: () => fetchNotifications(),
    enabled: authStatus === "authenticated",
  });

  const items = notificationsQuery.data?.notifications ?? [];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-5 px-4 pb-10 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={notificationsQuery.isRefetching}
            onRefresh={() => {
              if (authStatus === "authenticated") {
                void notificationsQuery.refetch();
              }
            }}
          />
        }
      >
        <View className="gap-1">
          <Text className="text-xl font-bold text-[#09090B]">Notifications</Text>
          <Text className="text-sm text-[#52525B]">
            Devis prêts, confirmations de paiement et arrivée de tes colis à Libreville.
          </Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection} />

        {authStatus !== "authenticated" ? (
          <EmptyState
            title="Connecte-toi pour recevoir tes alertes"
            message="Tu retrouveras ici chaque mise à jour importante sur tes devis et livraisons."
            actionLabel="Te connecter"
            onAction={() => router.push("/connexion")}
          />
        ) : notificationsQuery.isLoading ? (
          <LoadingState label="Chargement de tes notifications..." />
        ) : notificationsQuery.isError ? (
          <ErrorState
            message={
              notificationsQuery.error instanceof Error
                ? notificationsQuery.error.message
                : "Impossible de charger tes notifications."
            }
            onRetry={() => {
              void notificationsQuery.refetch();
            }}
          />
        ) : notificationsQuery.data?.unauthenticated ? (
          <EmptyState
            title="Ta session a expiré"
            message="Ta session a expiré. Reconnecte-toi pour voir tes notifications."
            actionLabel="Te reconnecter"
            onAction={() => router.push("/connexion")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="Aucune notification pour le moment"
            message="Tout est à jour. Tire vers le bas pour actualiser à tout moment."
            actionLabel="Voir mes commandes"
            onAction={() => router.push("/(client)/(tabs)/commandes")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : (
          <View className="gap-3">
            {items.map((item) => (
              <View
                key={item.id}
                className="gap-1.5 rounded-2xl border border-[#E4E4E7] bg-white p-4"
              >
                <Text className="text-sm font-bold text-[#09090B]">{item.title}</Text>
                <Text className="text-sm leading-5 text-[#52525B]">{item.message}</Text>
                {item.createdAt ? (
                  <Text className="text-xs text-[#52525B]">{item.createdAt}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
