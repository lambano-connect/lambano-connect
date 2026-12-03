import { Search } from "lucide-react";
import Link from "next/link";
import { ProductCard } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import {
  FEATURED_CATEGORIES,
  fetchMarketplaceHighlights,
  STORE_MARKETPLACES,
} from "@/lib/catalog-api";

export const dynamic = "force-dynamic";

export default async function BoutiquePage() {
  const { items: highlights, apiReachable } = await fetchMarketplaceHighlights();

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A00F48]">
          Boutique synchronisée · E1
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#09090B]">
          Choisis ton article en Europe, on s&apos;occupe du reste
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#52525B]">
          Parcours nos boutiques partenaires ou colle un lien produit pour préparer ton devis en
          FCFA et en euros.
        </p>

        <form action="/recherche" method="GET" className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="boutique-search" className="sr-only">
            Rechercher un produit ou coller un lien
          </label>
          <input
            id="boutique-search"
            name="q"
            type="search"
            placeholder="Rechercher une robe, veste, soin ou coller une URL..."
            className="min-h-[44px] flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-[#09090B] placeholder:text-zinc-500"
          />
          <Button type="submit">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Rechercher</span>
          </Button>
        </form>
      </section>

      <section aria-labelledby="marketplaces-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="marketplaces-heading" className="text-xl font-bold text-[#09090B]">
            Marketplaces partenaires
          </h2>
          <Link
            href="/recherche"
            className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Voir tout le catalogue
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STORE_MARKETPLACES.map((market) => (
            <Link
              key={market.id}
              href={`/boutique/${market.defaultCategory}?marketplace=${market.id}`}
              className="flex min-h-[108px] flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-4 transition-colors hover:border-[#A00F48]"
            >
              <div>
                <span
                  className="inline-block h-2 w-2 rounded-full bg-[#F2186E]"
                  aria-hidden="true"
                />
                <h3 className="mt-2 text-base font-bold text-[#09090B]">{market.label}</h3>
                <p className="mt-1 text-xs text-[#52525B]">{market.tagline}</p>
              </div>
              <span className="mt-3 text-xs font-semibold text-[#A00F48]">Explorer →</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="categories-heading" className="space-y-4">
        <h2 id="categories-heading" className="text-xl font-bold text-[#09090B]">
          Catégories populaires
        </h2>
        <div className="flex flex-wrap gap-2">
          {FEATURED_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/boutique/${category.slug}?marketplace=${category.marketplace}`}
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-4 py-2 text-sm font-medium text-[#09090B] hover:border-[#A00F48] hover:bg-white"
            >
              {category.label}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="highlights-heading" className="space-y-4">
        <h2 id="highlights-heading" className="text-xl font-bold text-[#09090B]">
          Sélection du moment
        </h2>

        {highlights.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {highlights.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-6">
            <h3 className="text-base font-bold text-[#09090B]">
              {apiReachable
                ? "Aucun article mis en avant pour le moment"
                : "Catalogue momentanément hors ligne"}
            </h3>
            <p className="mt-1 text-sm text-[#52525B]">
              {apiReachable
                ? "Explore une catégorie ci-dessus ou colle directement le lien de ton article."
                : "La synchronisation avec la boutique est indisponible pour l'instant. Réessaie dans quelques secondes ou colle un lien produit."}
            </p>
            <div className="mt-4">
              <Button variant="outline" asChild>
                <Link href="/recherche">Coller un lien produit</Link>
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
