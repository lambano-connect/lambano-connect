import { eurCentsToFcfa, formatEurCents, formatFcfa } from "@lambano/shared";
import { ExternalLink, Scale } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCartButton } from "@/components/catalog/add-to-cart-button";
import { ProductImage } from "@/components/catalog/product-image";
import { ProductViewTracker } from "@/components/observability/product-view-tracker";
import { Button } from "@/components/ui/button";
import { fetchProductById, getMarketplaceLabel } from "@/lib/catalog-api";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ marketplace?: string; externalId?: string }>;
}

export default async function ProductDetailPage({ params, searchParams }: ProductDetailPageProps) {
  const { id } = await params;
  const resolvedSearch = await searchParams;
  const result = await fetchProductById(id, resolvedSearch.marketplace, resolvedSearch.externalId);

  if (result.notFound) {
    notFound();
  }

  if (!result.product) {
    return (
      <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-6">
        <h1 className="font-serif text-2xl font-bold text-[#09090B]">
          Fiche produit momentanément indisponible
        </h1>
        <p className="text-sm text-[#52525B]">
          {result.error ?? "Impossible de joindre le catalogue pour le moment."}
        </p>
        <Button variant="outline" asChild>
          <Link href="/boutique">Retour à la boutique</Link>
        </Button>
      </div>
    );
  }

  const product = result.product;
  const marketplaceLabel = getMarketplaceLabel(product.marketplace);
  const priceFcfa = eurCentsToFcfa(product.merchantPriceEurCents);
  const isHighValue = product.merchantPriceEurCents > 20000;

  return (
    <div className="space-y-6">
      <ProductViewTracker
        productId={product.id}
        marketplace={product.marketplace}
        category={product.category}
        amountEurCents={product.merchantPriceEurCents}
      />
      <Link
        href="/boutique"
        className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
      >
        ← Retour à la boutique
      </Link>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <ProductImage
            src={product.images[0] ?? ""}
            alt={product.title}
            marketplaceLabel={marketplaceLabel}
          />
          {product.images.length > 1 ? (
            <p className="text-xs text-[#52525B]">
              {product.images.length} visuels synchronisés depuis {marketplaceLabel}.
            </p>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-zinc-200 bg-[#F4F4F5] px-3 py-1 text-xs font-semibold text-[#09090B]">
              {marketplaceLabel}
            </span>
            {product.available ? (
              <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                En stock chez le marchand
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800">
                Actuellement indisponible
              </span>
            )}
          </div>

          <h1 className="font-serif text-2xl font-bold leading-tight text-[#09090B] sm:text-3xl">
            {product.title}
          </h1>

          <div className="rounded-xl border border-[#E4E4E7] bg-white p-4 tabular-nums">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
              Prix marchand indicatif
            </p>
            <p className="mt-1 text-3xl font-bold text-[#A00F48]">{formatFcfa(priceFcfa)}</p>
            <p className="text-sm text-[#52525B]">
              Soit {formatEurCents(product.merchantPriceEurCents)} · hors transport et commission
              Lambano
            </p>
            {product.estimatedWeightGrams ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#52525B]">
                <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Poids estimé : {product.estimatedWeightGrams} g</span>
              </p>
            ) : null}
            {isHighValue ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                Article supérieur à 200 € : une ligne « Valeur de l&apos;article (10 %) »
                s&apos;appliquera au transport sur ton devis.
              </p>
            ) : null}
          </div>

          <AddToCartButton product={product} />

          <div className="space-y-2 rounded-xl border border-[#E4E4E7] bg-white p-4 text-xs text-[#52525B]">
            <p className="font-semibold text-[#09090B]">
              Le transport est aux risques et périls du client.
            </p>
            <p>
              Le devis final est vérifié avant achat et reste valable 48 h. En cas de différence de
              poids supérieure à 10 % à la réception en France, un complément peut être demandé.
            </p>
            <a
              href={product.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#A00F48] underline underline-offset-4"
            >
              <span>Voir la fiche originale sur {marketplaceLabel}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
