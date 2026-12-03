"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { initPostHogWeb, trackWebPageview } from "@/lib/observability/posthog-web";

export function ObservabilityProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    initPostHogWeb();
  }, []);

  useEffect(() => {
    if (pathname) {
      trackWebPageview(pathname);
    }
  }, [pathname]);

  return <>{children}</>;
}
