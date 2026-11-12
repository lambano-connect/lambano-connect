import {
  BRAND_NAME,
  BRAND_PROMISE,
  BRAND_SUBTITLE,
  eurCentsToFcfa,
  formatEurCents,
  formatFcfa,
} from "@lambano/shared";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  const sampleEurCents = 1906;
  const sampleFcfa = eurCentsToFcfa(sampleEurCents);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-between p-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#A00F48]">
          {BRAND_SUBTITLE}
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-zinc-950">{BRAND_NAME}</h1>
        <p className="text-base text-zinc-600">{BRAND_PROMISE}</p>
      </header>

      <section className="my-8 space-y-3 rounded-xl border border-zinc-200 p-4">
        <h2 className="text-sm font-semibold text-zinc-900">Actions rapides (C2 / E1)</h2>
        <div className="flex flex-col gap-3">
          <Button asChild>
            <Link href="/boutique">Explorer la boutique synchronisée (E1)</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/connexion">Connexion / Inscription (C1)</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/admin">Back-office Administration (A1)</Link>
          </Button>
        </div>
        <p className="pt-2 text-xs text-zinc-500">
          Exemple de devis : <strong>{formatFcfa(sampleFcfa)}</strong> (
          {formatEurCents(sampleEurCents)})
        </p>
      </section>

      <footer className="text-center text-xs text-zinc-500">
        Le transport est aux risques et périls du client.
      </footer>
    </main>
  );
}
