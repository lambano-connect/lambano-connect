"use client";

import {
  eurCentsToFcfa,
  formatEurCents,
  formatFcfa,
  RECEPTION_MODE_LABELS,
  type ReceptionMode,
  ReceptionModeSchema,
} from "@lambano/shared";
import { ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { QuoteLine } from "@/components/ui/quote-line";
import { authClient } from "@/lib/auth-client";
import {
  CART_STORAGE_KEY,
  createEmptyLocalCart,
  type LocalCartState,
  parseStoredCart,
} from "@/lib/cart-storage";
import { trackQuoteRequested } from "@/lib/observability/posthog-web";

export function CartView() {
  const [cart, setCart] = useState<LocalCartState | null>(null);
  const sessionQuery = authClient.useSession();

  useEffect(() => {
    setCart(parseStoredCart(window.localStorage.getItem(CART_STORAGE_KEY)));
  }, []);

  function updateCart(nextState: LocalCartState) {
    setCart(nextState);
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(nextState));
  }

  function updateQuantity(itemId: string, delta: number) {
    if (!cart) return;
    const nextItems = cart.items
      .map((item) =>
        item.id === itemId
          ? { ...item, quantity: Math.min(50, Math.max(0, item.quantity + delta)) }
          : item,
      )
      .filter((item) => item.quantity > 0);
    updateCart({ ...cart, items: nextItems, updatedAt: new Date().toISOString() });
  }

  function removeItem(itemId: string) {
    if (!cart) return;
    updateCart({
      ...cart,
      items: cart.items.filter((item) => item.id !== itemId),
      updatedAt: new Date().toISOString(),
    });
  }

  function changeReceptionMode(value: string) {
    if (!cart) return;
    const parsed = ReceptionModeSchema.safeParse(value);
    if (parsed.success) {
      updateCart({
        ...cart,
        receptionMode: parsed.data,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  function clearCart() {
    updateCart(createEmptyLocalCart());
  }

  if (cart === null) {
    return (
      <div
        role="status"
        className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-6 text-sm text-[#52525B]"
      >
        Chargement de ton panier...
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-6 text-center">
        <ShoppingBag className="mx-auto h-8 w-8 text-[#A00F48]" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#09090B]">Ton panier est vide</h2>
          <p className="text-sm text-[#52525B]">
            Ajoute un article depuis la boutique synchronisée ou colle un lien produit pour préparer
            ton devis.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild>
            <Link href="/boutique">Parcourir la boutique</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/recherche">Coller un lien</Link>
          </Button>
        </div>
      </div>
    );
  }

  const subtotalEurCents = cart.items.reduce(
    (sum, item) => sum + item.unitPriceEurCents * item.quantity,
    0,
  );
  const subtotalFcfa = eurCentsToFcfa(subtotalEurCents);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <ul className="space-y-3" aria-label="Articles dans ton panier">
          {cart.items.map((item) => {
            const lineEurCents = item.unitPriceEurCents * item.quantity;
            const lineFcfa = eurCentsToFcfa(lineEurCents);
            return (
              <li key={item.id} className="rounded-xl border border-[#E4E4E7] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#09090B]">{item.title}</h2>
                    <p className="mt-1 text-xs text-[#52525B]">
                      {[
                        item.size ? `Taille : ${item.size}` : null,
                        item.color ? `Couleur : ${item.color}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Format standard"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Supprimer ${item.title}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-zinc-200 text-red-800 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, -1)}
                      aria-label={`Diminuer la quantité de ${item.title}`}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-zinc-300 bg-white font-bold text-[#09090B] hover:bg-zinc-100"
                    >
                      −
                    </button>
                    <span className="min-w-[2.5rem] text-center text-sm font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, 1)}
                      aria-label={`Augmenter la quantité de ${item.title}`}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-zinc-300 bg-white font-bold text-[#09090B] hover:bg-zinc-100"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="text-base font-bold text-[#09090B]">{formatFcfa(lineFcfa)}</p>
                    <p className="text-xs text-[#52525B]">{formatEurCents(lineEurCents)}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={clearCart}
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-red-800 underline underline-offset-4"
        >
          Vider ton panier
        </button>
      </div>

      <aside className="space-y-4 rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-5">
        <h2 className="text-lg font-bold text-[#09090B]">Récapitulatif estimatif</h2>

        <div className="space-y-2">
          <label htmlFor="reception-mode" className="block text-sm font-medium text-[#09090B]">
            Mode de réception souhaité
          </label>
          <select
            id="reception-mode"
            value={cart.receptionMode}
            onChange={(event) => changeReceptionMode(event.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-[#09090B]"
          >
            {(Object.keys(RECEPTION_MODE_LABELS) as ReceptionMode[]).map((mode) => (
              <option key={mode} value={mode}>
                {RECEPTION_MODE_LABELS[mode]}
              </option>
            ))}
          </select>
          <p className="text-xs text-[#52525B]">
            Le mode choisi pour un pré-devis s&apos;applique à tout le panier. Vérifie-le ou
            modifie-le avant de continuer.
          </p>
        </div>

        <div className="rounded-lg bg-white px-3.5 py-1">
          <QuoteLine
            label="Sous-total articles"
            amountEurCents={subtotalEurCents}
            amountFcfa={subtotalFcfa}
            helperText="Hors commission et transport France → Gabon"
            highlight
          />
        </div>

        <p className="text-xs text-[#52525B]">
          Le transport est aux risques et périls du client. Ton devis final est valable 48 h après
          validation.
        </p>

        {sessionQuery.isPending ? (
          <Button type="button" className="w-full" disabled>
            Vérification de ta connexion…
          </Button>
        ) : sessionQuery.error ? (
          <p role="alert" className="text-sm font-medium text-red-800">
            Impossible de vérifier ta connexion. Actualise la page avant de continuer.
          </p>
        ) : sessionQuery.data ? (
          <p
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          >
            Tu es connecté. La demande de devis en ligne n&apos;est pas encore disponible; ton
            panier est conservé.
          </p>
        ) : (
          <Button asChild className="w-full">
            <Link
              href="/connexion?next=/panier"
              onClick={() => {
                trackQuoteRequested({
                  itemCount: cart.items.length,
                  receptionMode: cart.receptionMode,
                  amountEurCents: subtotalEurCents,
                  amountFcfa: subtotalFcfa,
                  channel: "cart",
                });
              }}
            >
              Se connecter pour demander mon devis
            </Link>
          </Button>
        )}
      </aside>
    </div>
  );
}
