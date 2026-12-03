import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSlowConnection } from "@/lib/api-client";
import { useAuthSession } from "@/lib/auth-context";
import { fetchOperatorParcels, OPERATOR_ACTION_LABELS } from "@/lib/operator-api";
import { getOperatorScopeLabel } from "@/lib/role-routing";
import { cn } from "@/lib/utils";

type OperatorFilter = "ALL" | "FRANCE" | "GABON";

export default function OperatorHomeScreen() {
  const router = useRouter();
  const { user, signOut } = useAuthSession();
  const isSlowConnection = useSlowConnection();

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<OperatorFilter>("ALL");
  const [selectedActionNotice, setSelectedActionNotice] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const signingOutRef = useRef(false);

  const parcelsQuery = useQuery({
    queryKey: ["operator", "parcels", user?.role ?? "operator"],
    queryFn: () => fetchOperatorParcels(),
  });

  const filteredParcels = useMemo(() => {
    const items = parcelsQuery.data?.parcels ?? [];
    const q = searchQuery.trim().toLowerCase();
    return items.filter((parcel) => {
      if (filter === "FRANCE") {
        if (
          parcel.status !== "ORDER_CONFIRMED" &&
          parcel.status !== "RECEIVED_IN_FRANCE" &&
          parcel.status !== "WEIGHT_TOPUP_REQUESTED"
        ) {
          return false;
        }
      }
      if (filter === "GABON") {
        if (
          parcel.status !== "IN_TRANSIT" &&
          parcel.status !== "ARRIVED_IN_GABON" &&
          parcel.status !== "AVAILABLE" &&
          parcel.status !== "OUT_FOR_DELIVERY"
        ) {
          return false;
        }
      }
      if (!q) {
        return true;
      }
      const haystack = `${parcel.orderNumber} ${parcel.clientName ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [filter, parcelsQuery.data?.parcels, searchQuery]);

  const scopeRole = parcelsQuery.data?.scope ?? user?.role;
  const allowedActions = parcelsQuery.data?.allowedActions ?? [];

  async function handleSignOut() {
    if (signingOutRef.current || signingOut) {
      return;
    }
    signingOutRef.current = true;
    setSigningOut(true);
    try {
      await signOut({ redirectTo: "/connexion" });
      router.replace("/connexion");
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-10 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={parcelsQuery.isRefetching}
            onRefresh={() => {
              void parcelsQuery.refetch();
            }}
          />
        }
      >
        <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-[#09090B] p-4">
          <View className="flex-1 gap-1">
            <Text className="text-xs font-semibold uppercase tracking-wider text-[#F2186E]">
              Vue Opérateur (O1)
            </Text>
            <Text className="text-lg font-bold text-white">{getOperatorScopeLabel(scopeRole)}</Text>
            {user?.name ? (
              <Text className="text-xs text-zinc-300">Connecté : {user.name}</Text>
            ) : null}
          </View>

          <Button
            variant="outline"
            disabled={signingOut}
            onPress={() => {
              void handleSignOut();
            }}
            accessibilityLabel="Se déconnecter de l'espace opérateur"
          >
            <Text className="text-xs font-semibold text-[#09090B]">
              {signingOut ? "Déconnexion..." : "Se déconnecter"}
            </Text>
          </Button>
        </View>

        <SlowConnectionBanner visible={isSlowConnection}>
          <View className="gap-3">
            <Input
              label="Rechercher un colis"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Ex. LAM-2026-0042 ou nom du client"
            />

            <View className="flex-row gap-2">
              {(
                [
                  { id: "ALL", label: "Tous" },
                  { id: "FRANCE", label: "Entrepôt France" },
                  { id: "GABON", label: "Arrivée Gabon" },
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
                      "min-h-[44px] flex-1 items-center justify-center rounded-lg border px-2",
                      active ? "border-[#A00F48] bg-[#A00F48]" : "border-[#E4E4E7] bg-[#F4F4F5]",
                    )}
                  >
                    <Text
                      className={cn(
                        "text-center text-xs font-semibold",
                        active ? "text-white" : "text-[#09090B]",
                      )}
                    >
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </SlowConnectionBanner>

        {allowedActions.length > 0 ? (
          <View className="gap-2 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
            <Text className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
              Actions autorisées sur ton périmètre
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {allowedActions.map((actionKey) => (
                <View
                  key={actionKey}
                  className="min-h-[44px] justify-center rounded-lg border border-[#E4E4E7] bg-white px-3"
                >
                  <Text className="text-xs font-semibold text-[#09090B]">
                    {OPERATOR_ACTION_LABELS[actionKey] ?? actionKey}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {selectedActionNotice ? (
          <View className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3">
            <Text className="text-xs font-medium text-[#09090B]">{selectedActionNotice}</Text>
          </View>
        ) : null}

        {parcelsQuery.isLoading ? (
          <LoadingState label="Chargement des colis opérateur..." />
        ) : parcelsQuery.isError ? (
          <ErrorState
            message={
              parcelsQuery.error instanceof Error
                ? parcelsQuery.error.message
                : "Impossible de charger les colis."
            }
            onRetry={() => {
              void parcelsQuery.refetch();
            }}
            showWhatsApp={false}
          />
        ) : filteredParcels.length === 0 ? (
          <EmptyState
            title="Aucun colis à traiter pour le moment"
            message="Les colis assignés à ton périmètre s'afficheront ici dès leur réception ou mise en transit."
            actionLabel="Actualiser"
            onAction={() => {
              void parcelsQuery.refetch();
            }}
          />
        ) : (
          <View className="gap-3">
            {filteredParcels.map((parcel) => (
              <View
                key={parcel.id}
                className="gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-4"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-base font-bold text-[#09090B]">{parcel.orderNumber}</Text>
                  <StatusBadge status={parcel.status} internal />
                </View>

                {parcel.clientName ? (
                  <Text className="text-sm text-[#52525B]">Client : {parcel.clientName}</Text>
                ) : null}

                {typeof parcel.weightGrams === "number" ? (
                  <Text className="text-xs text-[#52525B]">
                    Poids contrôlé : {parcel.weightGrams} g
                  </Text>
                ) : null}

                <View className="flex-row flex-wrap gap-2">
                  {allowedActions.map((actionKey) => (
                    <Button
                      key={actionKey}
                      variant="secondary"
                      onPress={() =>
                        setSelectedActionNotice(
                          `Action « ${OPERATOR_ACTION_LABELS[actionKey] ?? actionKey} » prête pour ${parcel.orderNumber}.`,
                        )
                      }
                    >
                      <Text className="text-xs font-semibold text-white">
                        {OPERATOR_ACTION_LABELS[actionKey] ?? actionKey}
                      </Text>
                    </Button>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
