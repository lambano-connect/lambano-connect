import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";

const ADMIN_SECTIONS = {
  commandes: {
    code: "A2",
    title: "Commandes",
    description:
      "Liste complète des commandes clients (statuts, poids réel France, suivi Gabon et marge nette).",
    emptyTitle: "Aucune commande à afficher pour l'instant",
    emptyBody:
      "Dès qu'une demande client est soumise, elle apparaît ici avec son numéro LAM-YYYY-NNNN.",
  },
  devis: {
    code: "A4",
    title: "Devis à valider",
    description:
      "File des devis nécessitant une validation manuelle (articles > 200 €, liens non standards ou poids estimé).",
    emptyTitle: "Aucun devis en attente de validation",
    emptyBody: "Tous les devis standard sont traités automatiquement selon la grille A6.",
  },
  paiements: {
    code: "A5",
    title: "Paiements à confirmer",
    description:
      "Vérification des preuves Mobile Money (Airtel Money / MobiCash) et confirmation comptable.",
    emptyTitle: "Aucun paiement en attente de confirmation",
    emptyBody: "Les captures et références soumises côté client s'afficheront ici pour validation.",
  },
  tarifs: {
    code: "A6",
    title: "Tarifs & routes",
    description:
      "Paramétrage des frais par route (France → Gabon, futures routes), catégories et modes de réception.",
    emptyTitle: "Grille tarifaire configurable prête",
    emptyBody: "Les modifications de tarifs journalisent qui a modifié quelle règle et quand.",
  },
  litiges: {
    code: "A7",
    title: "Litiges",
    description:
      "Qualification et résolution des incidents (erreur marchand, transport, casse ou écart de poids).",
    emptyTitle: "Aucun litige ouvert",
    emptyBody: "Les signalements C12 apparaîtront ici avec les pièces justificatives.",
  },
  clients: {
    code: "A8",
    title: "Clients",
    description:
      "Répertoire des clients vérifiés, historique des commandes et préférences de réception au Gabon.",
    emptyTitle: "Annuaire client prêt",
    emptyBody: "Les comptes créés via Better-Auth (téléphone ou e-mail) seront listés ici.",
  },
} as const;

type AdminSectionKey = keyof typeof ADMIN_SECTIONS;

export const dynamic = "force-dynamic";

interface AdminSectionPageProps {
  params: Promise<{ section: string }>;
}

export default async function AdminSectionPage({ params }: AdminSectionPageProps) {
  const { section } = await params;

  if (!(section in ADMIN_SECTIONS)) {
    notFound();
  }

  const meta = ADMIN_SECTIONS[section as AdminSectionKey];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
            Module {meta.code}
          </p>
          <h1 className="font-serif text-2xl font-bold text-[#09090B] sm:text-3xl">{meta.title}</h1>
          <p className="mt-1 text-sm text-[#52525B]">{meta.description}</p>
        </div>

        <StatusBadge status="ORDER_CONFIRMED" variant="internal" />
      </div>

      <section className="rounded-xl border border-[#E4E4E7] bg-white p-6">
        <h2 className="text-base font-bold text-[#09090B]">{meta.emptyTitle}</h2>
        <p className="mt-1 text-sm text-[#52525B]">{meta.emptyBody}</p>
        <div className="mt-4">
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-[#09090B] hover:bg-zinc-100"
          >
            Retour au tableau de bord
          </Link>
        </div>
      </section>
    </div>
  );
}
