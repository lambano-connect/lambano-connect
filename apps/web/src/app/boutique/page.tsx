import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function BoutiquePage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-bold">Boutique synchronisée (E1–E4)</h1>
      <p className="text-sm text-zinc-600">
        Catalogue synchronisé depuis Shein, TikTok Shop, Zara et Amazon, complété par le collage de
        lien (C3).
      </p>
      <Button variant="outline" asChild>
        <Link href="/">Retour à l&apos;accueil</Link>
      </Button>
    </main>
  );
}
