import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { getServerSession } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const sessionResult = await getServerSession();

  if (sessionResult.status === "unauthenticated") {
    redirect("/connexion?next=%2Fadmin");
  }

  if (sessionResult.status === "unavailable") {
    return (
      <main className="mx-auto max-w-lg space-y-4 p-6">
        <h1 className="font-serif text-2xl font-bold text-[#09090B]">
          Vérification de session indisponible
        </h1>
        <p className="text-sm text-[#52525B]">{sessionResult.reason}</p>
        <Link
          href="/connexion"
          className="inline-flex min-h-[44px] items-center rounded-lg bg-[#A00F48] px-4 text-sm font-semibold text-white"
        >
          Retour à la connexion
        </Link>
      </main>
    );
  }

  if (sessionResult.data.user.role !== "admin") {
    return (
      <main className="mx-auto max-w-lg space-y-4 p-6">
        <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800">
          Erreur 403 · Accès refusé
        </span>
        <h1 className="font-serif text-2xl font-bold text-[#09090B]">
          Espace réservé à l&apos;administration
        </h1>
        <p className="text-sm text-[#52525B]">
          Ton compte ({sessionResult.data.user.role}) ne possède pas les droits administrateur.
        </p>
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-lg bg-[#A00F48] px-4 text-sm font-semibold text-white"
        >
          Retour à l&apos;accueil
        </Link>
      </main>
    );
  }

  return <AdminShell user={sessionResult.data.user}>{children}</AdminShell>;
}
