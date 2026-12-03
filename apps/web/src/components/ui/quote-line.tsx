import { eurCentsToFcfa, formatEurCents, formatFcfa } from "@lambano/shared";
import { cn } from "@/lib/utils";

export interface QuoteLineProps {
  label: string;
  amountEurCents: number;
  amountFcfa?: number;
  helperText?: string;
  highlight?: boolean;
  className?: string;
}

export function QuoteLine({
  label,
  amountEurCents,
  amountFcfa,
  helperText,
  highlight = false,
  className,
}: QuoteLineProps) {
  const computedFcfa = amountFcfa ?? eurCentsToFcfa(amountEurCents);

  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-4 py-2.5",
        highlight ? "border-t-2 border-[#09090B] pt-3.5" : "border-b border-[#E4E4E7]",
        className,
      )}
    >
      <div className="min-w-0">
        <p
          className={cn(
            "text-sm",
            highlight ? "font-bold text-[#09090B]" : "font-medium text-[#09090B]",
          )}
        >
          {label}
        </p>
        {helperText ? <p className="mt-0.5 text-xs text-[#52525B]">{helperText}</p> : null}
      </div>

      <div className="shrink-0 text-right tabular-nums">
        <p
          className={cn(
            highlight ? "text-lg font-bold text-[#A00F48]" : "text-sm font-semibold text-[#09090B]",
          )}
        >
          {formatFcfa(computedFcfa)}
        </p>
        <p className="text-xs text-[#52525B]">{formatEurCents(amountEurCents)}</p>
      </div>
    </div>
  );
}
