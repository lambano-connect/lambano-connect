import {
  AlertTriangle,
  ArrowLeft,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  PackageSearch,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LambanoLogo } from "@/components/brand/lambano-logo";
import { WebUserIdentifier } from "@/components/observability/web-user-identifier";
import type { ServerSessionUser } from "@/lib/server-auth";
import { AdminSignOutButton } from "./admin-sign-out-button";

export const ADMIN_NAV_ITEMS = [
  { href: "/admin", code: "A1", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/commandes", code: "A2", label: "Commandes", icon: PackageSearch },
  { href: "/admin/devis", code: "A4", label: "Devis à valider", icon: FileCheck2 },
  { href: "/admin/paiements", code: "A5", label: "Paiements à confirmer", icon: CreditCard },
  { href: "/admin/tarifs", code: "A6", label: "Tarifs & routes", icon: SlidersHorizontal },
  { href: "/admin/litiges", code: "A7", label: "Litiges", icon: AlertTriangle },
  { href: "/admin/clients", code: "A8", label: "Clients", icon: Users },
] as const;

export interface AdminShellProps {
  user: ServerSessionUser;
  children: ReactNode;
}

export function AdminShell({ user, children }: AdminShellProps) {
  return (
    <div className="min-h-screen bg-[#F4F4F5] text-[#09090B] md:grid md:grid-cols-[260px_1fr]">
      <WebUserIdentifier userId={user.id} />
      <aside className="flex flex-col justify-between bg-[#09090B] p-4 text-white">
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-4">
            <LambanoLogo href="/admin" tone="dark" />
            <span className="rounded-full bg-[#A00F48] px-2.5 py-0.5 text-xs font-semibold text-white">
              Admin
            </span>
          </div>

          <nav
            aria-label="Navigation administration"
            className="grid grid-cols-2 gap-1.5 md:grid-cols-1"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-800"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#F2186E]" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 space-y-3 border-t border-zinc-800 pt-4">
          <div className="rounded-lg bg-zinc-900 p-3">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-xs text-zinc-300">
              {user.email ?? user.phone ?? "Administrateur"}
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Retour boutique</span>
          </Link>

          <AdminSignOutButton />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b border-[#E4E4E7] bg-white px-4 py-3 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
            Back-office Lambano Connect
          </p>
          <p className="text-sm text-[#52525B]">
            Pilotage des devis, paiements Mobile Money, colis France → Gabon et tarifs.
          </p>
        </header>

        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
