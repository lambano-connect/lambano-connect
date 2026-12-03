import { ReceptionModeSchema } from "@lambano/shared";
import { C3Omnibox } from "@/components/omnibox/c3-omnibox";
import { queryOmniboxAssistant } from "@/lib/assistant-api";

export const dynamic = "force-dynamic";

interface RecherchePageProps {
  searchParams: Promise<{ q?: string; marketplace?: string; receptionMode?: string }>;
}

export default async function RecherchePage({ searchParams }: RecherchePageProps) {
  const resolved = await searchParams;
  const query = resolved.q ?? "";
  const marketplace = resolved.marketplace ?? "";
  const parsedMode = ReceptionModeSchema.safeParse(resolved.receptionMode);
  const receptionMode = parsedMode.success ? parsedMode.data : "RELAY_POINT";

  const initialResult = await queryOmniboxAssistant({
    query,
    marketplace: marketplace || undefined,
    receptionMode,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A00F48]">
          Omnibox Shopping &amp; Devis · E3 / C3
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#09090B]">
          Trouve un article ou colle son lien
        </h1>
        <p className="text-sm text-[#52525B]">
          Saisis une recherche (ex. robe noire Shein) ou colle une URL Shein, Zara, Amazon ou TikTok
          Shop pour obtenir un pré-devis instantané en FCFA.
        </p>
      </div>

      <C3Omnibox
        initialQuery={query}
        initialMarketplace={marketplace}
        initialReceptionMode={receptionMode}
        initialResult={initialResult}
      />
    </div>
  );
}
