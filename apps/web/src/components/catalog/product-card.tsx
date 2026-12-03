import { type CatalogProduct, eurCentsToFcfa, formatEurCents, formatFcfa } from "@lambano/shared";
import Link from "next/link";
import { getMarketplaceLabel } from "@/lib/catalog-api";
import { ProductImage } from "./product-image";

export interface ProductCardProps {
  product: CatalogProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const fcfaAmount = eurCentsToFcfa(product.merchantPriceEurCents);
  const marketplaceLabel = getMarketplaceLabel(product.marketplace);
  const primaryImage = product.images[0] ?? "";

  return (
    <article className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-3.5">
      <div>
        <ProductImage src={primaryImage} alt={product.title} marketplaceLabel={marketplaceLabel} />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-zinc-200 bg-[#F4F4F5] px-2.5 py-0.5 text-xs font-semibold text-[#09090B]">
            {marketplaceLabel}
          </span>
          {product.available ? (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
              Disponible
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
              Rupture de stock
            </span>
          )}
        </div>

        <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-[#09090B]">
          {product.title}
        </h3>
      </div>

      <div className="mt-3 border-t border-[#E4E4E7] pt-3">
        <div className="tabular-nums">
          <p className="text-base font-bold text-[#09090B]">{formatFcfa(fcfaAmount)}</p>
          <p className="text-xs text-[#52525B]">
            Prix marchand : {formatEurCents(product.merchantPriceEurCents)}
          </p>
        </div>

        <Link
          href={`/produit/${encodeURIComponent(product.id)}`}
          className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#A00F48] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#09090B]"
        >
          Voir l&apos;article
        </Link>
      </div>
    </article>
  );
}
