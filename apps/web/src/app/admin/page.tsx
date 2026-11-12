import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminDashboardPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Administration Lambano Connect (A1–A8)</h1>
      <p className="text-sm text-zinc-600">
        Tableau de bord, commandes, devis à valider (A4), paiements à confirmer (A5) et tarifs (A6).
      </p>
      <Button variant="outline" asChild>
        <Link href="/">Retour au site client</Link>
      </Button>
    </main>
  );
}
