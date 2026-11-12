import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ConnexionPage() {
  return (
    <main className="mx-auto max-w-sm space-y-4 p-6">
      <h1 className="text-2xl font-bold">Connexion / Inscription (C1)</h1>
      <p className="text-sm text-zinc-600">
        Authentification unifiée Better-Auth par téléphone ou e-mail.
      </p>
      <Button variant="outline" asChild>
        <Link href="/">Retour à l&apos;accueil</Link>
      </Button>
    </main>
  );
}
