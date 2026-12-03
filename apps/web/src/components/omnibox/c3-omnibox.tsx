"use client";

import {
  classifyOmniboxInput,
  RECEPTION_MODE_LABELS,
  type ReceptionMode,
  ReceptionModeSchema,
} from "@lambano/shared";
import { Link2, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { type OmniboxAssistantResult, queryOmniboxAssistant } from "@/lib/assistant-api";
import { STORE_MARKETPLACES } from "@/lib/catalog-api";
import { AiUiCards } from "./ai-ui-cards";

export interface C3OmniboxProps {
  initialQuery?: string;
  initialMarketplace?: string;
  initialReceptionMode?: ReceptionMode;
  initialResult: OmniboxAssistantResult;
}

export function C3Omnibox({
  initialQuery = "",
  initialMarketplace = "",
  initialReceptionMode = "RELAY_POINT",
  initialResult,
}: C3OmniboxProps) {
  const [query, setQuery] = useState(initialQuery);
  const [marketplace, setMarketplace] = useState(initialMarketplace);
  const [receptionMode, setReceptionMode] = useState<ReceptionMode>(initialReceptionMode);
  const [result, setResult] = useState<OmniboxAssistantResult>(initialResult);
  const [loading, setLoading] = useState(false);

  const liveClassification = classifyOmniboxInput(query);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const nextResult = await queryOmniboxAssistant({
        query,
        marketplace: marketplace || undefined,
        receptionMode,
      });
      setResult(nextResult);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        action="/recherche"
        method="GET"
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-4"
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_220px_auto]">
          <div>
            <label
              htmlFor="search-query"
              className="mb-1 block text-xs font-semibold text-[#09090B]"
            >
              Lien produit (URL) ou recherche libre (C3)
            </label>
            <input
              id="search-query"
              name="q"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ex. Robe noire Shein ou https://fr.shein.com/..."
              className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm text-[#09090B] placeholder:text-zinc-500"
            />
          </div>

          <div>
            <label
              htmlFor="search-marketplace"
              className="mb-1 block text-xs font-semibold text-[#09090B]"
            >
              Boutique
            </label>
            <select
              id="search-marketplace"
              name="marketplace"
              value={marketplace}
              onChange={(event) => setMarketplace(event.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-[#09090B]"
            >
              <option value="">Toutes les boutiques</option>
              {STORE_MARKETPLACES.map((market) => (
                <option key={market.id} value={market.id}>
                  {market.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="omnibox-reception-mode"
              className="mb-1 block text-xs font-semibold text-[#09090B]"
            >
              Mode de réception au Gabon
            </label>
            <select
              id="omnibox-reception-mode"
              name="receptionMode"
              value={receptionMode}
              onChange={(event) => {
                const parsed = ReceptionModeSchema.safeParse(event.target.value);
                if (parsed.success) {
                  setReceptionMode(parsed.data);
                }
              }}
              className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-[#09090B]"
            >
              {ReceptionModeSchema.options.map((mode) => (
                <option key={mode} value={mode}>
                  {RECEPTION_MODE_LABELS[mode]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <Button type="submit" disabled={loading} className="w-full sm:w-auto">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? "Analyse..." : "Analyser / Rechercher"}</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#09090B]">
            {liveClassification.kind === "url" ? (
              <>
                <Link2 className="h-3.5 w-3.5 text-[#A00F48]" aria-hidden="true" />
                <span>Lien produit détecté — analyse directe sans appel IA</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[#A00F48]" aria-hidden="true" />
                <span>Recherche catalogue ou demande en langage naturel</span>
              </>
            )}
          </span>
          <span>Devis calculés en FCFA et EUR par le moteur tarifaire officiel.</span>
        </div>
      </form>

      {result.error ? (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-semibold">{result.error}</p>
          <p className="mt-1 text-xs">
            Tu peux vérifier le lien collé ou revenir explorer nos catégories synchronisées.
          </p>
        </div>
      ) : result.messageFr && (query.trim().length > 0 || result.manualFallbackRecommended) ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E4E7] bg-white px-4 py-3 text-sm text-[#09090B]"
        >
          <p>{result.messageFr}</p>
          {result.manualFallbackRecommended ? (
            <Link
              href="/connexion"
              className="inline-flex min-h-[44px] items-center font-semibold text-[#A00F48] underline underline-offset-4"
            >
              Passer une demande manuelle
            </Link>
          ) : null}
        </div>
      ) : null}

      {result.cards.length > 0 ? (
        <AiUiCards cards={result.cards} />
      ) : !result.error ? (
        <div className="rounded-xl border border-[#E4E4E7] bg-white p-6">
          <h2 className="text-base font-bold text-[#09090B]">
            Aucun résultat pour cette recherche
          </h2>
          <p className="mt-1 text-sm text-[#52525B]">
            Essaie avec un autre mot-clé, colle directement le lien de ton article ou retourne sur
            la boutique principale.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="outline" asChild>
              <Link href="/boutique">Voir les boutiques</Link>
            </Button>
            <Button asChild>
              <Link href="/connexion">Demande manuelle</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
