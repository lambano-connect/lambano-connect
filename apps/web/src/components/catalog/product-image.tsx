"use client";

import { Package } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export interface ProductImageProps {
  src: string;
  alt: string;
  marketplaceLabel: string;
  className?: string;
}

export function ProductImage({ src, alt, marketplaceLabel, className }: ProductImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-lg bg-[#F4F4F5] p-4 text-center",
          className,
        )}
      >
        <Package className="h-7 w-7 text-[#A00F48]" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-wider text-[#09090B]">
          {marketplaceLabel}
        </span>
        <span className="text-xs text-[#52525B]">Aperçu disponible à la validation</span>
      </div>
    );
  }

  return (
    <div className={cn("aspect-square w-full overflow-hidden rounded-lg bg-[#F4F4F5]", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
