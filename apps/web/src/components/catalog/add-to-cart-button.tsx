"use client";

import type { CatalogProduct } from "@lambano/shared";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { addOrIncrementCartItem, CART_STORAGE_KEY, parseStoredCart } from "@/lib/cart-storage";
import { trackQuoteRequested } from "@/lib/observability/posthog-web";

export interface AddToCartButtonProps {
  product: CatalogProduct;
}

export function AddToCartButton({ product }: AddToCartButtonProps) {
  const [selectedSize, setSelectedSize] = useState<string>(product.sizes[0] ?? "");
  const [selectedColor, setSelectedColor] = useState<string>(product.colors[0] ?? "");
  const [quantity, setQuantity] = useState<number>(1);
  const [addedMessage, setAddedMessage] = useState<string | null>(null);

  function handleAdd() {
    const current = parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY));
    const nextState = addOrIncrementCartItem(current, {
      id: `${product.id}-${selectedSize || "std"}-${selectedColor || "std"}`,
      catalogProductId: product.id,
      sourceUrl: product.sourceUrl,
      title: product.title,
      quantity,
      size: selectedSize || undefined,
      color: selectedColor || undefined,
      unitPriceEurCents: product.merchantPriceEurCents,
      estimatedWeightGrams: product.estimatedWeightGrams,
    });
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextState));
    trackQuoteRequested({
      productId: product.id,
      marketplace: product.marketplace,
      category: product.category,
      quantity,
      amountEurCents: product.merchantPriceEurCents * quantity,
      channel: "cart",
      source: "catalog",
    });
    setAddedMessage("Article ajouté à ton panier. Tu peux ajuster tes options à tout moment.");
  }

  return (
    <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-4">
      {product.sizes.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
            Taille disponible
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.sizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                aria-pressed={selectedSize === size}
                className={
                  selectedSize === size
                    ? "min-h-[44px] min-w-[44px] rounded-lg border border-[#A00F48] bg-[#A00F48] px-3 text-sm font-semibold text-white"
                    : "min-h-[44px] min-w-[44px] rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-[#09090B] hover:bg-zinc-100"
                }
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {product.colors.length > 0 ? (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">Couleur</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.colors.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setSelectedColor(color)}
                aria-pressed={selectedColor === color}
                className={
                  selectedColor === color
                    ? "min-h-[44px] rounded-lg border border-[#A00F48] bg-[#A00F48] px-3 text-sm font-semibold text-white"
                    : "min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-[#09090B] hover:bg-zinc-100"
                }
              >
                {color}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <label htmlFor="product-quantity" className="text-sm font-medium text-[#09090B]">
          Quantité
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Diminuer la quantité"
            className="min-h-[44px] min-w-[44px] rounded-lg border border-zinc-300 bg-white text-base font-bold text-[#09090B] hover:bg-zinc-100"
          >
            −
          </button>
          <input
            id="product-quantity"
            type="number"
            min={1}
            max={50}
            value={quantity}
            onChange={(event) => {
              const value = Number.parseInt(event.target.value, 10);
              if (!Number.isNaN(value)) {
                setQuantity(Math.min(50, Math.max(1, value)));
              }
            }}
            className="min-h-[44px] w-16 rounded-lg border border-zinc-300 bg-white text-center text-sm font-semibold tabular-nums text-[#09090B]"
          />
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(50, q + 1))}
            aria-label="Augmenter la quantité"
            className="min-h-[44px] min-w-[44px] rounded-lg border border-zinc-300 bg-white text-base font-bold text-[#09090B] hover:bg-zinc-100"
          >
            +
          </button>
        </div>
      </div>

      <Button type="button" disabled={!product.available} onClick={handleAdd} className="w-full">
        {product.available ? "Ajouter à ton panier" : "Article temporairement épuisé"}
      </Button>

      {addedMessage ? (
        <div
          role="status"
          className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <p className="font-medium">{addedMessage}</p>
          <Link
            href="/panier"
            className="inline-flex min-h-[44px] items-center font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Voir ton panier
          </Link>
        </div>
      ) : null}
    </div>
  );
}
