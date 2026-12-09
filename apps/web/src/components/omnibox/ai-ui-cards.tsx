"use client";

import { type AiUiCardPayload, RECEPTION_MODE_LABELS } from "@lambano/shared";
import { AlertTriangle, Calculator, PackageCheck } from "lucide-react";
import Link from "next/link";
import { type MouseEvent, useState } from "react";
import { ProductCard } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import { QuoteLine } from "@/components/ui/quote-line";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatusTimeline } from "@/components/ui/status-timeline";
import { addQuotedProductToCart, CART_STORAGE_KEY, parseStoredCart } from "@/lib/cart-storage";

export interface AiUiCardsProps {
  cards: AiUiCardPayload[];
}

export function AiUiCards({ cards }: AiUiCardsProps) {
  const [selectedVariant, setSelectedVariant] = useState({
    productId: "",
    size: "",
    color: "",
  });
  const [quoteActionError, setQuoteActionError] = useState<{
    productId: string;
    message: string;
  } | null>(null);

  if (cards.length === 0) {
    return null;
  }

  const productCards = cards.filter(
    (card): card is Extract<AiUiCardPayload, { cardType: "product_card" }> =>
      card.cardType === "product_card",
  );
  const nonProductCards = cards.filter((card) => card.cardType !== "product_card");
  const quotedProduct = productCards[0]?.product;
  const selectedSize = selectedVariant.productId === quotedProduct?.id ? selectedVariant.size : "";
  const selectedColor =
    selectedVariant.productId === quotedProduct?.id ? selectedVariant.color : "";
  const currentQuoteActionError =
    quoteActionError && quoteActionError.productId === quotedProduct?.id
      ? quoteActionError.message
      : null;

  function preserveQuotedProductInCart(
    event: MouseEvent<HTMLAnchorElement>,
    quantity: number,
    receptionMode: Extract<
      AiUiCardPayload,
      { cardType: "provisional_quote_card" }
    >["receptionMode"],
  ) {
    if (!quotedProduct) {
      event.preventDefault();
      return;
    }

    const size =
      selectedSize || (quotedProduct.sizes.length === 1 ? quotedProduct.sizes[0] : undefined);
    const color =
      selectedColor || (quotedProduct.colors.length === 1 ? quotedProduct.colors[0] : undefined);
    if (quotedProduct.sizes.length > 1 && !size) {
      event.preventDefault();
      setQuoteActionError({
        productId: quotedProduct.id,
        message: "Choisis une taille avant de continuer.",
      });
      return;
    }
    if (quotedProduct.colors.length > 1 && !color) {
      event.preventDefault();
      setQuoteActionError({
        productId: quotedProduct.id,
        message: "Choisis une couleur avant de continuer.",
      });
      return;
    }

    try {
      const current = parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY));
      const next = addQuotedProductToCart(current, quotedProduct, quantity, {
        receptionMode,
        ...(size ? { size } : {}),
        ...(color ? { color } : {}),
      });
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      setQuoteActionError(null);
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }
      event.preventDefault();
      setQuoteActionError({
        productId: quotedProduct.id,
        message:
          "Impossible d'enregistrer le panier sur cet appareil. Vérifie les réglages de stockage puis réessaie.",
      });
    }
  }

  return (
    <div className="space-y-6">
      {nonProductCards.map((card, index) => {
        if (card.cardType === "provisional_quote_card") {
          const quotedQuantity =
            quotedProduct && quotedProduct.merchantPriceEurCents > 0
              ? Math.max(
                  1,
                  Math.round(card.merchandiseTotalEurCents / quotedProduct.merchantPriceEurCents),
                )
              : 1;
          return (
            <section
              key={`quote-${index}`}
              aria-label="Pré-devis provisoire Lambano"
              className="rounded-2xl border border-[#E4E4E7] bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-pink-50 text-[#A00F48]"
                  >
                    <Calculator className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-[#09090B]">
                      Pré-devis provisoire tout compris
                    </h2>
                    <p className="text-xs text-[#52525B]">
                      Calculé par le moteur tarifaire Lambano ·{" "}
                      {RECEPTION_MODE_LABELS[card.receptionMode]}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <QuoteLine
                  label="Article(s) marchand(s)"
                  amountEurCents={card.merchandiseTotalEurCents}
                />
                <QuoteLine
                  label="Commission d'achat Lambano"
                  amountEurCents={card.serviceCommissionEurCents}
                />
                <QuoteLine
                  label="Transport France → Gabon"
                  amountEurCents={card.transportFeeEurCents}
                />
                <QuoteLine
                  label="Emballage & traitement"
                  amountEurCents={card.handlingFeeEurCents}
                />
                <QuoteLine
                  label={`Livraison (${RECEPTION_MODE_LABELS[card.receptionMode]})`}
                  amountEurCents={card.deliveryFeeEurCents}
                />
                <QuoteLine
                  label="Total estimé"
                  amountEurCents={card.totalEurCents}
                  amountFcfa={card.totalFcfa}
                  highlight
                />
              </div>

              <p className="mt-3 text-xs text-[#52525B]">
                {card.disclaimerFr} Le transport est aux risques et périls du client.
              </p>

              {quotedProduct &&
              (quotedProduct.sizes.length > 1 || quotedProduct.colors.length > 1) ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {quotedProduct.sizes.length > 1 ? (
                    <label className="space-y-1 text-sm font-medium text-[#09090B]">
                      Taille
                      <select
                        aria-label="Taille"
                        aria-invalid={Boolean(currentQuoteActionError?.includes("taille"))}
                        value={selectedSize}
                        onChange={(event) => {
                          setSelectedVariant({
                            productId: quotedProduct.id,
                            size: event.target.value,
                            color: selectedColor,
                          });
                          setQuoteActionError(null);
                        }}
                        className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2"
                      >
                        <option value="">Choisir une taille</option>
                        {quotedProduct.sizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {quotedProduct.colors.length > 1 ? (
                    <label className="space-y-1 text-sm font-medium text-[#09090B]">
                      Couleur
                      <select
                        aria-label="Couleur"
                        aria-invalid={Boolean(currentQuoteActionError?.includes("couleur"))}
                        value={selectedColor}
                        onChange={(event) => {
                          setSelectedVariant({
                            productId: quotedProduct.id,
                            size: selectedSize,
                            color: event.target.value,
                          });
                          setQuoteActionError(null);
                        }}
                        className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2"
                      >
                        <option value="">Choisir une couleur</option>
                        {quotedProduct.colors.map((color) => (
                          <option key={color} value={color}>
                            {color}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </div>
              ) : null}
              {currentQuoteActionError ? (
                <p role="alert" className="mt-3 text-sm text-red-800">
                  {currentQuoteActionError}
                </p>
              ) : null}

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                {quotedProduct ? (
                  <>
                    <Button asChild className="sm:flex-1">
                      <Link
                        href="/connexion?next=/panier"
                        onClick={(event) =>
                          preserveQuotedProductInCart(event, quotedQuantity, card.receptionMode)
                        }
                      >
                        Valider et commander
                      </Link>
                    </Button>
                    <Button variant="outline" asChild className="sm:flex-1">
                      <Link
                        href="/panier"
                        onClick={(event) =>
                          preserveQuotedProductInCart(event, quotedQuantity, card.receptionMode)
                        }
                      >
                        Voir ton panier
                      </Link>
                    </Button>
                  </>
                ) : null}
              </div>
            </section>
          );
        }

        if (card.cardType === "order_tracking_card") {
          return (
            <section
              key={`tracking-${card.orderNumber}-${index}`}
              aria-label={`Suivi commande ${card.orderNumber}`}
              className="space-y-4 rounded-2xl border border-[#E4E4E7] bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PackageCheck className="h-5 w-5 text-[#A00F48]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-bold text-[#09090B]">{card.orderNumber}</h2>
                    <p className="text-xs text-[#52525B]">Étape {card.stepIndex} / 10</p>
                  </div>
                </div>
                <StatusBadge status={card.currentStatus} />
              </div>

              <StatusTimeline currentStatus={card.currentStatus} />
            </section>
          );
        }

        if (card.cardType === "weight_anomaly_alert_card") {
          return (
            <section
              key={`anomaly-${card.orderNumber}-${index}`}
              role="status"
              aria-label={`Alerte poids ${card.orderNumber}`}
              className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-800"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <h2 className="text-sm font-bold">Contrôle de poids · {card.orderNumber}</h2>
                  <p className="text-xs font-medium">
                    Poids déclaré : {card.declaredWeightGrams} g · Plage attendue :{" "}
                    {card.expectedMinWeightGrams}–{card.expectedMaxWeightGrams} g
                  </p>
                  <p className="text-sm">{card.recommendationFr}</p>
                </div>
              </div>
            </section>
          );
        }

        return null;
      })}

      {productCards.length > 0 ? (
        <div className="space-y-3">
          <p className="text-sm font-medium text-[#52525B]">
            {productCards.length} article{productCards.length > 1 ? "s" : ""} trouvé
            {productCards.length > 1 ? "s" : ""}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {productCards.map((card) => (
              <ProductCard key={card.product.id} product={card.product} />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
