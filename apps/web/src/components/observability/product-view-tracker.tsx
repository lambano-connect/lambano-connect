"use client";

import { useEffect, useRef } from "react";
import { trackCatalogProductViewed } from "@/lib/observability/posthog-web";

export interface ProductViewTrackerProps {
  productId: string;
  marketplace: string;
  category?: string;
  amountEurCents?: number;
}

export function ProductViewTracker({
  productId,
  marketplace,
  category,
  amountEurCents,
}: ProductViewTrackerProps) {
  const trackedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!productId || trackedProductIdRef.current === productId) {
      return;
    }
    trackedProductIdRef.current = productId;
    trackCatalogProductViewed({
      productId,
      marketplace,
      category,
      amountEurCents,
      source: "catalog",
    });
  }, [amountEurCents, category, marketplace, productId]);

  return null;
}
