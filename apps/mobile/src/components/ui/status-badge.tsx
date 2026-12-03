import { type AnyOrderStatus, ORDER_STATUS_META } from "@lambano/shared";
import { Text, View } from "react-native";
import { cn } from "@/lib/utils";

function getStatusColors(status: AnyOrderStatus): { bg: string; text: string } {
  if (status === "DELIVERED" || status === "AVAILABLE" || status === "ORDER_CONFIRMED") {
    return { bg: "bg-[#ECFDF5] border-[#A7F3D0]", text: "text-[#065F46]" };
  }
  if (status === "DISPUTE_OPEN" || status === "CANCELLED" || status === "WEIGHT_TOPUP_REQUESTED") {
    return { bg: "bg-[#FEF2F2] border-[#FECACA]", text: "text-[#991B1B]" };
  }
  if (status === "QUOTE_READY" || status === "PAYMENT_VERIFICATION") {
    return { bg: "bg-[#FFFBEB] border-[#FDE68A]", text: "text-[#78350F]" };
  }
  return { bg: "bg-[#F4F4F5] border-[#E4E4E7]", text: "text-[#09090B]" };
}

export function StatusBadge({
  status,
  internal = false,
  className,
}: {
  status: AnyOrderStatus;
  internal?: boolean;
  className?: string;
}) {
  const meta = ORDER_STATUS_META[status];
  const label = internal ? meta.internalLabel : meta.clientLabel;
  const palette = getStatusColors(status);

  return (
    <View className={cn("self-start rounded-full border px-2.5 py-1", palette.bg, className)}>
      <Text className={cn("text-xs font-semibold", palette.text)}>{label}</Text>
    </View>
  );
}
