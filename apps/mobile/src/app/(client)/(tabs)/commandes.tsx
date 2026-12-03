import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { fetchClientOrders, type OrderSummary } from "@/lib/orders-api";
import { cn } from "@/lib/utils";

type OrderFilter = "ALL" | "PENDING" | "PROGRESS" | "TRANSIT" | "DELIVERED";

function matchesOrderFilter(order: OrderSummary, filter: OrderFilter): boolean {
  if (filter === "ALL") {
    return true;
  }
  if (filter === "PENDING") {
    return (
      order.status === "REQUEST_RECEIVED" ||
      order.status === "QUOTE_READY" ||
      order.status === "PAYMENT_VERIFICATION" ||
      order.status === "WEIGHT_TOPUP_REQUESTED"
    );
  }
  if (filter === "PROGRESS") {
    return order.status === "ORDER_CONFIRMED" || order.status === "RECEIVED_IN_FRANCE";
  }
  if (filter === "TRANSIT") {
    return (
      order.status === "IN_TRANSIT" ||
      order.status === "ARRIVED_IN_GABON" ||
      order.status === "AVAILABLE" ||
      order.status === "OUT_FOR_DELIVERY"
    );
  }
  return order.status === "DELIVERED";
}

export default function CommandesScreen() {
  const router = useRouter();
  const { status: authStatus, user } = useAuthSession();
  const isSlowConnection = useSlowConnection();

  const [filter, setFilter] = useState<OrderFilter>("ALL");
  const [lookupId, setLookupId] = useState("");

  const ordersQuery = useQuery({
    queryKey: ["orders", "list", user?.id ?? "guest"],
    queryFn: () => fetchClientOrders(),
    enabled: authStatus === "authenticated",
  });

  const filteredOrders = useMemo(() => {
    const orders = ordersQuery.data?.orders ?? [];
    return orders.filter((order) => matchesOrderFilter(order, filter));
  }, [filter, ordersQuery.data?.orders]);

  function handleLookupSubmit() {
    const trimmed = lookupId.trim();
    if (!trimmed) {
      return;
    }
    router.push({
      pathname: "/(client)/commandes/[id]",
      params: { id: trimmed },
    });
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-5 px-4 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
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
        <View className="gap-1">
          <Text className="text-xl font-bold text-[#09090B]">Mes commandes</Text>
          <Text className="text-sm text-[#52525B]">
            Suis tes achats et colis de la France jusqu&apos;à Libreville.
          </Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection}>
          <View className="gap-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
            <Input
              label="Consulter une commande par identifiant"
              value={lookupId}
              onChangeText={setLookupId}
              placeholder="Ex. ord_123 ou identifiant reçu"
              autoCapitalize="none"
            />
            <Button variant="secondary" disabled={!lookupId.trim()} onPress={handleLookupSubmit}>
              <Text className="text-sm font-semibold text-white">Rechercher le suivi</Text>
            </Button>
          </View>
        </SlowConnectionBanner>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {(
              [
                { id: "ALL", label: "Toutes" },
                { id: "PENDING", label: "En attente" },
                { id: "PROGRESS", label: "En cours" },
                { id: "TRANSIT", label: "En transit" },
                { id: "DELIVERED", label: "Livrées" },
              ] as const
            ).map((chip) => {
              const active = filter === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setFilter(chip.id)}
                  className={cn(
                    "min-h-[44px] items-center justify-center rounded-full border px-4",
                    active ? "border-[#A00F48] bg-[#A00F48]" : "border-[#E4E4E7] bg-[#F4F4F5]",
                  )}
                >
                  <Text
                    className={cn(
                      "text-xs font-semibold",
                      active ? "text-white" : "text-[#09090B]",
                    )}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {authStatus !== "authenticated" ? (
          <EmptyState
            title="Connecte-toi pour voir tes commandes"
            message="Ton historique et l'avancement de chaque colis sont accessibles dès ta connexion."
            actionLabel="Te connecter"
            onAction={() => router.push("/connexion")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : ordersQuery.isLoading ? (
          <LoadingState label="Chargement de tes commandes..." />
        ) : ordersQuery.isError ? (
          <ErrorState
            message={
              ordersQuery.error instanceof Error
                ? ordersQuery.error.message
                : "Impossible de charger tes commandes."
            }
            onRetry={() => {
              void ordersQuery.refetch();
            }}
          />
        ) : ordersQuery.data?.unauthenticated ? (
          <EmptyState
            title="Ta session a expiré"
            message="Ta session a expiré. Reconnecte-toi pour voir tes commandes."
            actionLabel="Te reconnecter"
            onAction={() => router.push("/connexion")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : filteredOrders.length === 0 ? (
          <EmptyState
            title="Tu n'as pas encore de commande active"
            message={
              ordersQuery.data?.endpointPending
                ? "La liste synchronisée des commandes arrive au prochain sprint. Tu peux rechercher une commande par identifiant ci-dessus ou explorer la boutique."
                : "Dès que tu valides un devis ou un achat en boutique, ta commande apparaît ici."
            }
            actionLabel="Explorer la boutique"
            onAction={() => router.push("/(client)/(tabs)/boutique")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : (
          <View className="gap-3">
            {filteredOrders.map((order) => (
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
      </ScrollView>
    </SafeAreaView>
  );
}
