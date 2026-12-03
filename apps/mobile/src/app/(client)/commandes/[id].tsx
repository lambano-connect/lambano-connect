import { formatFcfa, RECEPTION_MODE_LABELS, type ReceptionMode } from "@lambano/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { trackQuoteViewed } from "@/lib/observability/posthog-mobile";
import { fetchOrderById } from "@/lib/orders-api";

export default function OrderDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const isSlowConnection = useSlowConnection();

  const orderId = typeof params.id === "string" ? params.id : "";

  const orderQuery = useQuery({
    queryKey: ["orders", "detail", orderId],
    queryFn: () => fetchOrderById(orderId),
    enabled: Boolean(orderId),
  });

  const detail = orderQuery.data?.detail ?? null;
  const trackedQuoteViewKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!detail?.order.id || detail.order.status !== "QUOTE_READY") {
      return;
    }
    const dedupKey = `${detail.order.id}:${detail.order.status}`;
    if (trackedQuoteViewKeyRef.current === dedupKey) {
      return;
    }
    trackedQuoteViewKeyRef.current = dedupKey;
    void trackQuoteViewed({
      orderId: detail.order.id,
      orderNumber: detail.order.orderNumber,
      amountFcfa: detail.order.totalFcfa ?? undefined,
      receptionMode: detail.order.receptionMode ?? undefined,
      status: detail.order.status,
      source: "order_detail",
    });
  }, [
    detail?.order.id,
    detail?.order.orderNumber,
    detail?.order.receptionMode,
    detail?.order.status,
    detail?.order.totalFcfa,
  ]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-10 pt-4">
        <View className="flex-row items-center justify-between">
          <Button
            variant="outline"
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(client)/(tabs)/commandes");
              }
            }}
          >
            <Text className="text-sm font-semibold text-[#09090B]">Retour</Text>
          </Button>
          <Text className="text-sm font-semibold text-[#52525B]">Suivi de commande</Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection} />

        {orderQuery.isLoading ? (
          <LoadingState label="Chargement du suivi de ta commande..." />
        ) : orderQuery.isError || (orderQuery.data?.error && !orderQuery.data.notFound) ? (
          <ErrorState
            message={
              orderQuery.data?.error ??
              (orderQuery.error instanceof Error
                ? orderQuery.error.message
                : "Impossible de charger cette commande.")
            }
            onRetry={() => {
              void orderQuery.refetch();
            }}
          />
        ) : !detail ? (
          <EmptyState
            title="Commande introuvable"
            message={
              orderQuery.data?.error ?? "Vérifie l'identifiant saisi ou contacte-nous sur WhatsApp."
            }
            actionLabel="Retour aux commandes"
            onAction={() => router.replace("/(client)/(tabs)/commandes")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : (
          <View className="gap-4">
            <View className="gap-2 rounded-2xl border border-[#E4E4E7] bg-white p-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-lg font-bold text-[#09090B]">{detail.order.orderNumber}</Text>
                <StatusBadge status={detail.order.status} />
              </View>

              {typeof detail.order.totalFcfa === "number" ? (
                <Text className="text-base font-bold text-[#09090B]">
                  Montant : {formatFcfa(detail.order.totalFcfa)}
                </Text>
              ) : null}

              {detail.order.receptionMode ? (
                <Text className="text-sm text-[#52525B]">
                  Mode de réception :{" "}
                  {RECEPTION_MODE_LABELS[detail.order.receptionMode as ReceptionMode] ??
                    detail.order.receptionMode}
                </Text>
              ) : null}
            </View>

            {detail.statusHistory && detail.statusHistory.length > 0 ? (
              <View className="gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-4">
                <Text className="text-sm font-bold text-[#09090B]">Historique du suivi</Text>
                {detail.statusHistory.map((entry, index) => (
                  <View
                    key={entry.id ?? `${entry.status}-${index}`}
                    className="gap-1 rounded-xl bg-white p-3"
                  >
                    <StatusBadge status={entry.status} />
                    {entry.note ? (
                      <Text className="text-xs text-[#52525B]">{entry.note}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            <WhatsAppButton
              message={`Bonjour Lambano Connect, j'ai une question concernant ma commande ${detail.order.orderNumber}.`}
            />

            <View className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
              <Text className="text-xs leading-5 text-[#52525B]">
                Le transport est aux risques et périls du client.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
