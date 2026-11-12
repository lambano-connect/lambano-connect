import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PanierPage() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">Mon panier (E6)</h1>
      <p className="text-sm text-zinc-600">
        Panier persisté côté serveur et synchronisé entre le Web et l&apos;application mobile Expo.
      </p>
      <Button variant="outline" asChild>
        <Link href="/">Retour à l&apos;accueil</Link>
      </Button>
    </main>
  );
}
