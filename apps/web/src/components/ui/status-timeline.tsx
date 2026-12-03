import {
  type AnyOrderStatus,
  ORDER_STATUS_META,
  ORDER_STATUSES,
  type OrderStatus,
  PARALLEL_ORDER_STATUSES,
  type ParallelOrderStatus,
} from "@lambano/shared";
import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StatusTimelineProps {
  currentStatus: AnyOrderStatus;
  lastMainStatus?: OrderStatus;
  variant?: "client" | "internal";
  className?: string;
}

function isParallelStatus(status: AnyOrderStatus): status is ParallelOrderStatus {
  return (PARALLEL_ORDER_STATUSES as readonly string[]).includes(status);
}

export function StatusTimeline({
  currentStatus,
  lastMainStatus,
  variant = "client",
  className,
}: StatusTimelineProps) {
  const parallel = isParallelStatus(currentStatus);
  const referenceStatus: OrderStatus = parallel
    ? (lastMainStatus ?? "RECEIVED_IN_FRANCE")
    : currentStatus;
  const activeIndex = ORDER_STATUSES.indexOf(referenceStatus);

  return (
    <div className={cn("space-y-4", className)}>
      {parallel ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {variant === "internal"
                ? ORDER_STATUS_META[currentStatus].internalLabel
                : ORDER_STATUS_META[currentStatus].clientLabel}
            </p>
            <p className="mt-0.5 text-xs">
              Statut parallèle actif sur ta commande. Consulte les détails ou écris à Lambano sur
              WhatsApp.
            </p>
          </div>
        </div>
      ) : null}

      <ol className="space-y-2.5" aria-label="Progression de la commande">
        {ORDER_STATUSES.map((status, index) => {
          const isCompleted =
            index < activeIndex ||
            (!parallel && status === "DELIVERED" && activeIndex === ORDER_STATUSES.length - 1);
          const isCurrent = !parallel && index === activeIndex && status !== "DELIVERED";
          const meta = ORDER_STATUS_META[status];
          const label = variant === "internal" ? meta.internalLabel : meta.clientLabel;

          return (
            <li
              key={status}
              aria-current={isCurrent ? "step" : undefined}
              className="flex items-start gap-3"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                  isCompleted && "border-emerald-700 bg-emerald-700 text-white",
                  isCurrent && "border-[#A00F48] bg-[#F2186E] text-[#09090B]",
                  !isCompleted && !isCurrent && "border-zinc-300 bg-white text-[#52525B]",
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p
                  className={cn(
                    "text-sm leading-snug",
                    isCurrent
                      ? "font-bold text-[#09090B]"
                      : isCompleted
                        ? "font-medium text-[#09090B]"
                        : "text-[#52525B]",
                  )}
                >
                  {label}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
