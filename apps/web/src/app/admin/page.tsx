import { formatFcfa } from "@lambano/shared";
import Link from "next/link";
import { OrderCard } from "@/components/ui/order-card";

export const dynamic = "force-dynamic";

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-[#09090B] sm:text-3xl">
          Tableau de bord (A1)
        </h1>
        <p className="mt-1 text-sm text-[#52525B]">
          Vue d&apos;ensemble des opérations Lambano Connect (commandes, devis, paiements et
          tarifs).
        </p>
      </div>

      <section aria-label="Indicateurs clés" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Devis à valider (A4)
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#A00F48]">0</p>
          <Link
            href="/admin/devis"
            className="mt-2 inline-flex min-h-[44px] items-center text-xs font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Ouvrir la file devis
          </Link>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Paiements à confirmer (A5)
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#09090B]">0</p>
          <Link
            href="/admin/paiements"
            className="mt-2 inline-flex min-h-[44px] items-center text-xs font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Vérifier les captures
          </Link>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Commandes en transit
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#09090B]">0</p>
          <Link
            href="/admin/commandes"
            className="mt-2 inline-flex min-h-[44px] items-center text-xs font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Voir les commandes
          </Link>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Volume mensuel suivi
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#09090B]">{formatFcfa(0)}</p>
          <Link
            href="/admin/tarifs"
            className="mt-2 inline-flex min-h-[44px] items-center text-xs font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Configurer les tarifs
          </Link>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#09090B]">Aperçu du modèle de carte commande</h2>
        <OrderCard
          orderNumber="LAM-2026-0001"
          productTitle="Robe midi plissée col en V — Édition Soirée"
          status="PAYMENT_VERIFICATION"
          createdAtLabel="02/12/2026"
          totalEurCents={3449}
          href="/admin/commandes"
        />
      </section>
    </div>
  );
}
