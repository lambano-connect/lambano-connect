import { BRAND_PROMISE, BRAND_SUBTITLE, formatOrderNumber } from "@lambano/shared";
import { ArrowRight, Link2, Package, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { OrderCard } from "@/components/ui/order-card";
import { QuoteLine } from "@/components/ui/quote-line";

export default function HomePage() {
  const sampleOrderNumber = formatOrderNumber(2026, 1);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-5 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#A00F48]">
          {BRAND_SUBTITLE}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-[#09090B] sm:text-4xl">
          {BRAND_PROMISE}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#52525B]">
          Commande sur Shein, Zara, Amazon ou TikTok Shop depuis le Gabon. Lambano calcule un devis
          tout compris en FCFA, achète, contrôle en France et livre à Libreville, Owendo ou Akanda.
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button asChild>
            <Link href="/boutique">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Explorer la boutique</span>
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/recherche">
              <Link2 className="h-4 w-4" aria-hidden="true" />
              <span>Coller un lien produit</span>
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/connexion">
              <span>Te connecter ou créer un compte</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      <section aria-labelledby="actions-rapides-heading" className="grid gap-4 md:grid-cols-3">
        <h2 id="actions-rapides-heading" className="sr-only">
          Nos trois services principaux
        </h2>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-pink-50 text-[#A00F48]"
          >
            <ShoppingBag className="h-4 w-4" />
          </span>
          <h3 className="mt-3 text-base font-bold text-[#09090B]">Acheter un produit</h3>
          <p className="mt-1 text-sm text-[#52525B]">
            Parcours le catalogue synchronisé ou colle directement un lien Shein, Zara, Amazon ou
            TikTok Shop.
          </p>
          <Link
            href="/boutique"
            className="mt-4 inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Ouvrir la boutique
          </Link>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-pink-50 text-[#A00F48]"
          >
            <Package className="h-4 w-4" />
          </span>
          <h3 className="mt-3 text-base font-bold text-[#09090B]">Envoyer un colis</h3>
          <p className="mt-1 text-sm text-[#52525B]">
            Tu as déjà ton colis en France ? Déclare l&apos;expédition et suis chaque étape
            jusqu&apos;à la remise.
          </p>
          <Link
            href="/connexion"
            className="mt-4 inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Démarrer depuis ton compte
          </Link>
        </div>

        <div className="rounded-xl border border-[#E4E4E7] bg-white p-5">
          <span
            aria-hidden="true"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F2186E]/15 text-[#09090B]"
          >
            <Link2 className="h-4 w-4" />
          </span>
          <h3 className="mt-3 text-base font-bold text-[#09090B]">Suivre un colis</h3>
          <p className="mt-1 text-sm text-[#52525B]">
            Consulte les preuves de réception en France, les statuts clairs et ton mode de réception
            au Gabon.
          </p>
          <Link
            href="/panier"
            className="mt-4 inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Voir ton panier
          </Link>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-[#E4E4E7] bg-white p-5">
          <h2 className="text-lg font-bold text-[#09090B]">Transparence du prix en FCFA</h2>
          <p className="mt-1 text-sm text-[#52525B]">
            Exemple indicatif : tu sais exactement ce que tu paies avant de confirmer.
          </p>
          <div className="mt-4">
            <QuoteLine label="Article marchand" amountEurCents={2499} />
            <QuoteLine
              label="Transport France → Gabon & emballage"
              helperText="Calculé selon le poids et les tarifs en vigueur"
              amountEurCents={950}
            />
            <QuoteLine label="Total estimé" amountEurCents={3449} highlight />
          </div>
          <p className="mt-3 text-xs text-[#52525B]">
            Validité d&apos;un devis : 48 h. Le transport est aux risques et périls du client.
          </p>
        </div>

        <div className="min-w-0 space-y-3">
          <h2 className="text-lg font-bold text-[#09090B]">Suivi en direct</h2>
          <OrderCard
            orderNumber={sampleOrderNumber}
            productTitle="Robe midi plissée col en V — Édition Soirée"
            status="IN_TRANSIT"
            createdAtLabel="02/12/2026"
            totalEurCents={3449}
            href="/boutique"
          />
        </div>
      </section>
    </div>
  );
}
