import Link from "next/link";
import { CartView } from "./cart-view";

export default function PanierPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A00F48]">
          Mon panier · E6
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#09090B]">
          Tes articles sélectionnés
        </h1>
        <p className="text-sm text-[#52525B]">
          Vérifie tes articles et ton mode de réception avant d&apos;obtenir ton devis en FCFA.
        </p>
      </div>

      <CartView />

      <div>
        <Link
          href="/boutique"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
        >
          ← Continuer tes achats
        </Link>
      </div>
    </div>
  );
}
