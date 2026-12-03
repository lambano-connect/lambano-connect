import { Search } from "lucide-react";
import Link from "next/link";
import { ProductCard } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import { STORE_MARKETPLACES, searchCatalog } from "@/lib/catalog-api";

export const dynamic = "force-dynamic";

interface RecherchePageProps {
  searchParams: Promise<{ q?: string; marketplace?: string }>;
}

export default async function RecherchePage({ searchParams }: RecherchePageProps) {
  const resolved = await searchParams;
  const query = resolved.q ?? "";
  const marketplace = resolved.marketplace ?? "";
  const result = await searchCatalog({ query, marketplace });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A00F48]">
          Recherche &amp; lien produit · E3 / C3
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#09090B]">
          Trouve un article ou colle son lien
        </h1>
        <p className="text-sm text-[#52525B]">
          Saisis un mot-clé (ex. robe, veste, écouteurs) ou colle une URL Shein, Zara, Amazon ou
          TikTok Shop.
        </p>
      </div>

      <form
        action="/recherche"
        method="GET"
        className="grid gap-3 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-4 sm:grid-cols-[1fr_180px_auto]"
      >
        <div>
          <label htmlFor="search-query" className="mb-1 block text-xs font-semibold text-[#09090B]">
            Mot-clé ou lien produit (URL)
          </label>
          <input
            id="search-query"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Ex. Robe midi ou https://fr.shein.com/..."
            className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-[#09090B] placeholder:text-zinc-500"
          />
        </div>

        <div>
          <label
            htmlFor="search-marketplace"
            className="mb-1 block text-xs font-semibold text-[#09090B]"
          >
            Boutique
          </label>
          <select
            id="search-marketplace"
            name="marketplace"
            defaultValue={marketplace}
            className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-[#09090B]"
          >
            <option value="">Toutes les boutiques</option>
            {STORE_MARKETPLACES.map((market) => (
              <option key={market.id} value={market.id}>
                {market.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <Button type="submit" className="w-full sm:w-auto">
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Rechercher</span>
          </Button>
        </div>
      </form>

      {result.error ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-semibold">{result.error}</p>
          <p className="mt-1 text-xs">
            Tu peux vérifier le lien collé ou revenir explorer nos catégories synchronisées.
          </p>
        </div>
      ) : null}

      {result.items.length > 0 ? (
        <div className="space-y-4">
          <p className="text-sm font-medium text-[#52525B]">
            {result.items.length} article{result.items.length > 1 ? "s" : ""} trouvé
            {result.items.length > 1 ? "s" : ""}
            {query ? ` pour « ${query} »` : ""}.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      ) : !result.error ? (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-6">
          <h2 className="text-base font-bold text-[#09090B]">
            Aucun résultat pour cette recherche
          </h2>
          <p className="mt-1 text-sm text-[#52525B]">
            Essaie avec un autre mot-clé ou retourne sur la boutique principale.
          </p>
          <div className="mt-4">
            <Button variant="outline" asChild>
              <Link href="/boutique">Voir les boutiques</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
