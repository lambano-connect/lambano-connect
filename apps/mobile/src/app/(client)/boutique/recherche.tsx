import {
  classifyOmniboxInput,
  RECEPTION_MODE_LABELS,
  type ReceptionMode,
  ReceptionModeSchema,
} from "@lambano/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AiUiCards } from "@/components/omnibox/ai-ui-cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { queryOmniboxAssistant } from "@/lib/assistant-api";
import { useAuthSession } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

const DESTINATION_CITIES = ["LIBREVILLE", "OWENDO", "AKANDA"] as const;
type DestinationCity = (typeof DESTINATION_CITIES)[number];

export default function BoutiqueSearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    q?: string;
    marketplace?: string;
    destinationCity?: string;
  }>();
  const isSlowConnection = useSlowConnection();
  const { user } = useAuthSession();

  const initialQuery = typeof params.q === "string" ? params.q : "";
  const initialCity =
    typeof params.destinationCity === "string"
      ? (DESTINATION_CITIES.find((city) => city === params.destinationCity) ?? "LIBREVILLE")
      : "LIBREVILLE";
  const [draftQuery, setDraftQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);
  const [receptionMode, setReceptionMode] = useState<ReceptionMode>("RELAY_POINT");
  const [destinationCity, setDestinationCity] = useState<DestinationCity>(initialCity);
  const authenticatedUserId = user?.id ?? null;

  const liveClassification = classifyOmniboxInput(draftQuery);

  const searchQuery = useQuery({
    queryKey: [
      "assistant",
      "omnibox",
      submittedQuery,
      receptionMode,
      destinationCity,
      params.marketplace ?? "ALL",
      authenticatedUserId,
    ],
    queryFn: () =>
      queryOmniboxAssistant({
        query: submittedQuery,
        receptionMode,
        destinationCity,
        marketplace: typeof params.marketplace === "string" ? params.marketplace : undefined,
      }),
  });

  function handleSearchSubmit() {
    setSubmittedQuery(draftQuery.trim());
  }

  const cards = searchQuery.data?.cards ?? [];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Button
            variant="outline"
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(client)/(tabs)/boutique");
              }
            }}
          >
            <Text className="text-sm font-semibold text-[#09090B]">Retour</Text>
          </Button>
          <Text className="text-base font-bold text-[#09090B]">Omnibox C3 · Lien & Recherche</Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection}>
          <View className="gap-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
            <Input
              label="Lien produit (URL) ou recherche libre (Shein, Zara, Amazon, TikTok Shop)"
              value={draftQuery}
              onChangeText={setDraftQuery}
              autoCapitalize="none"
              placeholder="Ex. robe noire ou https://www.zara.com/..."
            />

            <View className="gap-1.5">
              <Text className="text-xs font-semibold text-[#09090B]">
                Mode de réception au Gabon
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {ReceptionModeSchema.options.map((mode) => {
                  const selected = receptionMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      accessibilityRole="button"
                      accessibilityLabel={`Mode ${RECEPTION_MODE_LABELS[mode]}`}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setReceptionMode(mode);
                        if (
                          mode === "HOME_DELIVERY_OWENDO_AKANDA" &&
                          destinationCity === "LIBREVILLE"
                        ) {
                          setDestinationCity("OWENDO");
                        } else if (mode !== "HOME_DELIVERY_OWENDO_AKANDA") {
                          setDestinationCity("LIBREVILLE");
                        }
                      }}
                      className={cn(
                        "min-h-[44px] justify-center rounded-full border px-3.5 py-2",
                        selected
                          ? "border-[#A00F48] bg-[#A00F48]"
                          : "border-zinc-300 bg-white active:bg-zinc-100",
                      )}
                    >
                      <Text
                        className={cn(
                          "text-xs font-semibold",
                          selected ? "text-white" : "text-[#09090B]",
                        )}
                      >
                        {RECEPTION_MODE_LABELS[mode]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {receptionMode === "HOME_DELIVERY_OWENDO_AKANDA" ? (
              <View className="gap-1.5">
                <Text className="text-xs font-semibold text-[#09090B]">Ville de livraison</Text>
                <View className="flex-row flex-wrap gap-2">
                  {(["OWENDO", "AKANDA"] as const).map((city) => {
                    const selected = destinationCity === city;
                    return (
                      <Pressable
                        key={city}
                        accessibilityRole="button"
                        accessibilityLabel={`Livraison à ${city}`}
                        accessibilityState={{ selected }}
                        onPress={() => setDestinationCity(city)}
                        className={cn(
                          "min-h-[44px] justify-center rounded-full border px-3.5 py-2",
                          selected
                            ? "border-[#A00F48] bg-[#A00F48]"
                            : "border-zinc-300 bg-white active:bg-zinc-100",
                        )}
                      >
                        <Text
                          className={cn(
                            "text-xs font-semibold",
                            selected ? "text-white" : "text-[#09090B]",
                          )}
                        >
                          {city === "OWENDO" ? "Owendo" : "Akanda"}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <Text className="text-xs font-medium text-[#52525B]">
              {liveClassification.kind === "url"
                ? "Lien produit détecté — analyse directe sans appel IA (0 jeton)"
                : "Recherche catalogue ou demande libre · pré-devis calculé par le moteur tarifaire"}
            </Text>

            <Button onPress={handleSearchSubmit}>
              <Text className="text-sm font-semibold text-white">Analyser / Rechercher</Text>
            </Button>
          </View>
        </SlowConnectionBanner>

        {searchQuery.data?.messageFr &&
        (submittedQuery.length > 0 || searchQuery.data.manualFallbackRecommended) ? (
          <View className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3">
            <Text className="text-xs font-medium text-[#09090B]">{searchQuery.data.messageFr}</Text>
          </View>
        ) : null}

        {searchQuery.isLoading ? (
          <LoadingState label="Analyse en cours..." />
        ) : searchQuery.isError ||
          (searchQuery.data && !searchQuery.data.apiReachable) ||
          searchQuery.data?.error ? (
          <ErrorState
            message={
              searchQuery.data?.error ??
              (searchQuery.error instanceof Error
                ? searchQuery.error.message
                : "Impossible d'effectuer la recherche pour le moment.")
            }
            onRetry={() => {
              void searchQuery.refetch();
            }}
          />
        ) : cards.length === 0 ? (
          <EmptyState
            title="Aucun résultat trouvé"
            message="Vérifie l'orthographe, essaie un autre mot-clé ou partage directement le lien avec notre équipe sur WhatsApp."
            secondaryAction={
              <WhatsAppButton
                message={
                  submittedQuery
                    ? `Bonjour Lambano Connect, je cherche cet article : ${submittedQuery}`
                    : undefined
                }
              />
            }
          />
        ) : (
          <AiUiCards
            cards={cards}
            onOpenOrders={() => router.push("/(client)/(tabs)/commandes")}
            onOpenProduct={(product) =>
              router.push({
                pathname: "/(client)/boutique/produit/[id]",
                params: {
                  id: `${product.marketplace}--${product.externalId}`,
                  marketplace: product.marketplace,
                  externalId: product.externalId,
                },
              })
            }
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
