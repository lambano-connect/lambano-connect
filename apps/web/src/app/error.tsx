"use client";

import { useEffect } from "react";
import { captureWebException } from "@/lib/observability/posthog-web";

export interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RouteError({ error, reset }: RouteErrorProps) {
  useEffect(() => {
    captureWebException(error, {
      extra: error.digest ? { digest: error.digest } : undefined,
    });
  }, [error]);

  return (
    <div className="mx-auto my-12 max-w-lg space-y-4 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
        Lambano Connect
      </p>
      <h1 className="font-serif text-2xl font-bold text-[#09090B]">
        Une erreur inattendue est survenue
      </h1>
      <p className="text-sm text-[#52525B]">
        La page n&apos;a pas pu être affichée correctement. Tu peux réessayer immédiatement.
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#A00F48] px-4 py-2 text-sm font-semibold text-white hover:bg-[#840B3B]"
      >
        Réessayer
      </button>
    </div>
  );
}
