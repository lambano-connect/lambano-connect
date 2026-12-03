import { BRAND_PROMISE } from "@lambano/shared";
import { Home, MessageCircle, Search, ShoppingBag, ShoppingCart, User } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LambanoLogo } from "@/components/brand/lambano-logo";

export interface ClientShellProps {
  children: ReactNode;
}

const WHATSAPP_URL =
  "https://wa.me/24100000000?text=Bonjour%20Lambano%20Connect%2C%20j%27ai%20besoin%20d%27aide%20pour%20ma%20commande.";

export function ClientShell({ children }: ClientShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#09090B]">
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-1.5 px-3 py-2 sm:gap-2 sm:px-4">
          <LambanoLogo href="/" />

          <nav
            aria-label="Navigation principale"
            className="flex shrink-0 items-center gap-1 sm:gap-1.5"
          >
            <Link
              href="/recherche"
              aria-label="Rechercher un produit ou coller un lien"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#09090B] hover:bg-zinc-100 sm:px-2.5"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Rechercher</span>
            </Link>

            <Link
              href="/boutique"
              className="hidden min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#09090B] hover:bg-zinc-100 md:inline-flex"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>Boutique</span>
            </Link>

            <Link
              href="/panier"
              aria-label="Panier"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[#09090B] hover:bg-zinc-100 sm:px-2.5"
            >
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Panier</span>
            </Link>

            <Link
              href="/connexion"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#A00F48] px-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#09090B] sm:px-3.5"
            >
              Connexion
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 md:py-8 md:pb-12">
        {children}
      </main>

      <footer className="border-t border-[#E4E4E7] bg-[#F4F4F5] px-4 py-8 pb-28 md:pb-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <p className="font-serif text-sm font-bold uppercase tracking-[0.18em] text-[#09090B]">
              LAMBANO{" "}
              <span className="font-sans text-xs font-light tracking-[0.28em]">CONNECT</span>
            </p>
            <p className="text-sm text-[#52525B]">{BRAND_PROMISE}</p>
            <p className="text-xs font-medium text-[#52525B]">
              Le transport est aux risques et périls du client.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#09090B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Parler à Lambano sur WhatsApp</span>
            </a>
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-100"
            >
              Espace admin
            </Link>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#E4E4E7] bg-white md:hidden"
      >
        <Link
          href="/"
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium text-[#09090B] hover:bg-zinc-50"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          <span>Accueil</span>
        </Link>
        <Link
          href="/boutique"
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium text-[#09090B] hover:bg-zinc-50"
        >
          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
          <span>Boutique</span>
        </Link>
        <Link
          href="/panier"
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium text-[#09090B] hover:bg-zinc-50"
        >
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          <span>Panier</span>
        </Link>
        <Link
          href="/connexion"
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium text-[#A00F48] hover:bg-zinc-50"
        >
          <User className="h-4 w-4" aria-hidden="true" />
          <span>Connexion</span>
        </Link>
      </nav>
    </div>
  );
}
