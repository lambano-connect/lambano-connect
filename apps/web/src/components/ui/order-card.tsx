import { type AnyOrderStatus, eurCentsToFcfa, formatEurCents, formatFcfa } from "@lambano/shared";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

export interface OrderCardProps {
  orderNumber: string;
  productTitle: string;
  status: AnyOrderStatus;
  createdAtLabel: string;
  totalEurCents: number;
  totalFcfa?: number;
  href?: string;
  className?: string;
}

export function OrderCard({
  orderNumber,
  productTitle,
  status,
  createdAtLabel,
  totalEurCents,
  totalFcfa,
  href,
  className,
}: OrderCardProps) {
  const computedFcfa = totalFcfa ?? eurCentsToFcfa(totalEurCents);

  return (
    <article
      className={cn("rounded-xl border border-[#E4E4E7] bg-white p-4 transition-colors", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-sans text-xs font-semibold tracking-wider text-[#52525B]">
          {orderNumber}
        </span>
        <StatusBadge status={status} />
      </div>

      <h3 className="mt-2.5 text-base font-semibold text-[#09090B]">{productTitle}</h3>
      <p className="mt-1 text-xs text-[#52525B]">Créée le {createdAtLabel}</p>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-[#E4E4E7] pt-3">
        <div>
          <p className="text-lg font-bold tabular-nums text-[#09090B]">
            {formatFcfa(computedFcfa)}
          </p>
          <p className="text-xs tabular-nums text-[#52525B]">{formatEurCents(totalEurCents)}</p>
        </div>

        {href ? (
          <Link
            href={href}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-[#09090B] hover:bg-zinc-100"
          >
            Voir ta commande
          </Link>
        ) : null}
      </div>
    </article>
  );
}
