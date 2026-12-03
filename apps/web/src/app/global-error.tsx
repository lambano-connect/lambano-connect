"use client";

import { useEffect } from "react";
import { captureWebException } from "@/lib/observability/posthog-web";

export interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    captureWebException(error, {
      extra: error.digest ? { digest: error.digest } : undefined,
    });
  }, [error]);

  return (
    <html lang="fr">
      <body className="min-h-screen bg-white p-6 text-[#09090B] antialiased">
        <main className="mx-auto my-12 max-w-lg space-y-4 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
            Lambano Connect
          </p>
          <h1 className="font-serif text-2xl font-bold text-[#09090B]">
            Service momentanément perturbé
          </h1>
          <p className="text-sm text-[#52525B]">
            Un incident technique a empêché le chargement de l&apos;application. Aucune donnée
            personnelle n&apos;a été transmise.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#A00F48] px-4 py-2 text-sm font-semibold text-white hover:bg-[#840B3B]"
          >
            Recharger la page
          </button>
        </main>
      </body>
    </html>
  );
}
