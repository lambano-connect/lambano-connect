import Link from "next/link";
import { cn } from "@/lib/utils";

export interface LambanoLogoProps {
  href?: string;
  compact?: boolean;
  tone?: "light" | "dark";
  className?: string;
}

export function LambanoLogo({
  href = "/",
  compact = false,
  tone = "light",
  className,
}: LambanoLogoProps) {
  const isDarkSurface = tone === "dark";

  const content = (
    <span className={cn("inline-flex shrink-0 items-center gap-2 sm:gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2186E] text-[#09090B] ring-1 ring-inset ring-black/10 sm:h-8 sm:w-8"
      >
        <span className="font-serif text-xs font-bold tracking-tight sm:text-sm">L</span>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-serif text-sm font-bold uppercase tracking-[0.14em] sm:text-base sm:tracking-[0.2em]",
            isDarkSurface ? "text-white" : "text-[#09090B]",
          )}
        >
          LAMBANO
        </span>
        {!compact ? (
          <span
            className={cn(
              "mt-1 font-sans text-[9px] font-light uppercase tracking-[0.26em] sm:text-[10px] sm:tracking-[0.34em]",
              isDarkSurface ? "text-zinc-300" : "text-[#52525B]",
            )}
          >
            CONNECT
          </span>
        ) : null}
      </span>
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link
      href={href}
      className="inline-flex min-h-[44px] items-center rounded-lg px-1 py-1 transition-opacity hover:opacity-90"
    >
      {content}
      <span className="sr-only">{compact ? " CONNECT — Accueil" : " — Accueil"}</span>
    </Link>
  );
}
