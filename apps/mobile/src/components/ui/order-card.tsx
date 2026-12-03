import { formatFcfa, RECEPTION_MODE_LABELS, type ReceptionMode } from "@lambano/shared";
import { Text, View } from "react-native";
import type { OrderSummary } from "@/lib/orders-api";
import { Button } from "./button";
import { StatusBadge } from "./status-badge";

function formatReceptionMode(mode?: string | null): string | null {
  if (!mode) {
    return null;
  }
  return RECEPTION_MODE_LABELS[mode as ReceptionMode] ?? mode;
}

export function OrderCard({ order, onPress }: { order: OrderSummary; onPress: () => void }) {
  const receptionLabel = formatReceptionMode(order.receptionMode);

  return (
    <View className="gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-4">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-base font-bold text-[#09090B]">{order.orderNumber}</Text>
        <StatusBadge status={order.status} />
      </View>

      <View className="gap-1">
        {typeof order.totalFcfa === "number" ? (
          <Text className="text-sm font-bold text-[#09090B]">
            Total : {formatFcfa(order.totalFcfa)}
          </Text>
        ) : null}
        {receptionLabel ? (
          <Text className="text-xs text-[#52525B]">Réception : {receptionLabel}</Text>
        ) : null}
      </View>

      <Button
        variant="outline"
        onPress={onPress}
        accessibilityLabel={`Suivre la commande ${order.orderNumber}`}
      >
        <Text className="text-sm font-semibold text-[#09090B]">Voir le suivi</Text>
      </Button>
    </View>
  );
}
