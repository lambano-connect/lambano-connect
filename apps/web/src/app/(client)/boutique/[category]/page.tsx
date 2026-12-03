import Link from "next/link";
import { ProductCard } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import {
  fetchCategoryAcrossMarketplaces,
  getCategoryLabel,
  getMarketplaceLabel,
  STORE_MARKETPLACES,
} from "@/lib/catalog-api";

export const dynamic = "force-dynamic";

interface BoutiqueCategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ marketplace?: string; cursor?: string }>;
}

export default async function BoutiqueCategoryPage({
  params,
  searchParams,
}: BoutiqueCategoryPageProps) {
  const { category } = await params;
  const resolvedSearch = await searchParams;
  const result = await fetchCategoryAcrossMarketplaces(
    category,
    resolvedSearch.marketplace,
    resolvedSearch.cursor,
  );

  const categoryLabel = getCategoryLabel(category);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/boutique"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
        >
          ← Retour à la boutique
        </Link>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#09090B]">
          {categoryLabel}
        </h1>
        <p className="text-sm text-[#52525B]">
          {result.activeMarketplace
            ? `Articles synchronisés depuis ${getMarketplaceLabel(result.activeMarketplace)}.`
            : "Articles synchronisés depuis toutes nos boutiques partenaires."}
        </p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Filtrer par boutique">
        <Link
          href={`/boutique/${encodeURIComponent(category)}`}
          className={
            !result.activeMarketplace
              ? "inline-flex min-h-[44px] items-center rounded-full bg-[#A00F48] px-4 text-sm font-semibold text-white"
              : "inline-flex min-h-[44px] items-center rounded-full border border-zinc-300 bg-white px-4 text-sm font-medium text-[#09090B] hover:bg-zinc-100"
          }
        >
          Toutes
        </Link>
        {STORE_MARKETPLACES.map((market) => {
          const active = result.activeMarketplace === market.id;
          return (
            <Link
              key={market.id}
              href={`/boutique/${encodeURIComponent(category)}?marketplace=${market.id}`}
              className={
                active
                  ? "inline-flex min-h-[44px] items-center rounded-full bg-[#A00F48] px-4 text-sm font-semibold text-white"
                  : "inline-flex min-h-[44px] items-center rounded-full border border-zinc-300 bg-white px-4 text-sm font-medium text-[#09090B] hover:bg-zinc-100"
              }
            >
              {market.label}
            </Link>
          );
        })}
      </nav>

      {result.items.length > 0 ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {result.hasMore && result.nextCursor && result.activeMarketplace ? (
            <div className="flex justify-center">
              <Button variant="outline" asChild>
                <Link
                  href={`/boutique/${encodeURIComponent(category)}?marketplace=${result.activeMarketplace}&cursor=${encodeURIComponent(result.nextCursor)}`}
                >
                  Charger plus d&apos;articles
                </Link>
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-6">
          <h2 className="text-base font-bold text-[#09090B]">
            {result.apiReachable
              ? "Aucun article trouvé dans cette catégorie"
              : "Catalogue temporairement inaccessible"}
          </h2>
          <p className="mt-1 text-sm text-[#52525B]">
            {result.error ??
              "Essaie une autre boutique partenaire ou colle directement l'URL d'un produit."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="outline" asChild>
              <Link href="/recherche">Rechercher ou coller un lien</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
