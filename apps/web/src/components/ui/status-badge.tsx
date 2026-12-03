import {
  type AnyOrderStatus,
  ORDER_STATUS_META,
  QUOTE_STATUS_META,
  type QuoteStatus,
} from "@lambano/shared";
import { cn } from "@/lib/utils";

type StatusKind = AnyOrderStatus | QuoteStatus;

export interface StatusBadgeProps {
  status: StatusKind;
  variant?: "client" | "internal";
  className?: string;
}

const STATUS_STYLE_MAP: Record<StatusKind, string> = {
  REQUEST_RECEIVED: "border-zinc-300 bg-zinc-100 text-zinc-800",
  QUOTE_READY: "border-pink-200 bg-pink-50 text-[#A00F48]",
  PAYMENT_VERIFICATION: "border-amber-300 bg-amber-50 text-amber-900",
  ORDER_CONFIRMED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  RECEIVED_IN_FRANCE: "border-zinc-300 bg-zinc-100 text-zinc-800",
  IN_TRANSIT: "border-pink-200 bg-pink-50 text-[#A00F48]",
  ARRIVED_IN_GABON: "border-emerald-200 bg-emerald-50 text-emerald-800",
  AVAILABLE: "border-emerald-300 bg-emerald-50 text-emerald-800",
  OUT_FOR_DELIVERY: "border-pink-200 bg-pink-50 text-[#A00F48]",
  DELIVERED: "border-emerald-300 bg-emerald-50 text-emerald-800",
  WEIGHT_TOPUP_REQUESTED: "border-amber-300 bg-amber-50 text-amber-900",
  DISPUTE_OPEN: "border-red-300 bg-red-50 text-red-800",
  CANCELLED: "border-red-300 bg-red-50 text-red-800",
  REFUNDED: "border-zinc-300 bg-zinc-100 text-zinc-800",
  PENDING_VALIDATION: "border-amber-300 bg-amber-50 text-amber-900",
  SENT: "border-pink-200 bg-pink-50 text-[#A00F48]",
  ACCEPTED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  EXPIRED: "border-zinc-300 bg-zinc-100 text-zinc-800",
  REFUSED: "border-red-300 bg-red-50 text-red-800",
};

function resolveStatusLabel(status: StatusKind, variant: "client" | "internal"): string {
  if (status in ORDER_STATUS_META) {
    const meta = ORDER_STATUS_META[status as AnyOrderStatus];
    return variant === "internal" ? meta.internalLabel : meta.clientLabel;
  }
  return QUOTE_STATUS_META[status as QuoteStatus].label;
}

export function StatusBadge({ status, variant = "client", className }: StatusBadgeProps) {
  const label = resolveStatusLabel(status, variant);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-tight",
        STATUS_STYLE_MAP[status],
        className,
      )}
    >
      {label}
    </span>
  );
}
