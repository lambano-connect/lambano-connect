import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/ui/product-card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { searchCatalog } from "@/lib/catalog-api";

export default function BoutiqueSearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; marketplace?: string }>();
  const isSlowConnection = useSlowConnection();

  const initialQuery = typeof params.q === "string" ? params.q : "";
  const [draftQuery, setDraftQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);

  const searchQuery = useQuery({
    queryKey: ["catalog", "search", submittedQuery, params.marketplace ?? "ALL"],
    queryFn: () =>
      searchCatalog({
        query: submittedQuery,
        marketplace: typeof params.marketplace === "string" ? params.marketplace : undefined,
      }),
  });

  function handleSearchSubmit() {
    setSubmittedQuery(draftQuery.trim());
  }

  const items = searchQuery.data?.items ?? [];

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-4 px-4 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row items-center justify-between gap-2">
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
          <Text className="text-base font-bold text-[#09090B]">Recherche & lien produit</Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection}>
          <View className="gap-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
            <Input
              label="Mot-clé ou lien produit (Shein, Zara, Amazon, TikTok Shop)"
              value={draftQuery}
              onChangeText={setDraftQuery}
              autoCapitalize="none"
              placeholder="Ex. robe, écouteurs ou https://www.zara.com/..."
            />
            <Button onPress={handleSearchSubmit}>
              <Text className="text-sm font-semibold text-white">Rechercher</Text>
            </Button>
          </View>
        </SlowConnectionBanner>

        {searchQuery.isLoading ? (
          <LoadingState label="Recherche en cours dans le catalogue..." />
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
        ) : items.length === 0 ? (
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
          <View className="gap-3">
            {items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onPress={() =>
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
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
