import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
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
import {
  FEATURED_CATEGORIES,
  fetchMarketplaceHighlights,
  STORE_MARKETPLACES,
} from "@/lib/catalog-api";

export default function BoutiqueScreen() {
  const router = useRouter();
  const isSlowConnection = useSlowConnection();
  const [searchInput, setSearchInput] = useState("");

  const highlightsQuery = useQuery({
    queryKey: ["catalog", "highlights"],
    queryFn: () => fetchMarketplaceHighlights(),
  });

  function handleSearchNavigate() {
    const trimmed = searchInput.trim();
    router.push({
      pathname: "/(client)/boutique/recherche",
      params: trimmed ? { q: trimmed } : {},
    });
  }

  const items = highlightsQuery.data?.items ?? [];
  const apiReachable = highlightsQuery.data?.apiReachable ?? true;

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-5 px-4 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={highlightsQuery.isRefetching}
            onRefresh={() => {
              void highlightsQuery.refetch();
            }}
          />
        }
      >
        <View className="gap-1">
          <Text className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
            Boutique Europe → Gabon
          </Text>
          <Text className="text-xl font-bold text-[#09090B]">
            Choisis ton article en Europe, on s&apos;occupe du reste
          </Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection}>
          <View className="gap-2.5 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
            <Input
              label="Rechercher ou coller un lien produit"
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="Ex. robe noire ou https://www.shein.com/..."
              autoCapitalize="none"
            />
            <Button onPress={handleSearchNavigate}>
              <Text className="text-sm font-semibold text-white">Rechercher dans la boutique</Text>
            </Button>
          </View>
        </SlowConnectionBanner>

        <View className="gap-2.5">
          <Text className="text-base font-bold text-[#09090B]">Marketplaces partenaires</Text>
          <View className="gap-2.5">
            {STORE_MARKETPLACES.map((marketplace) => (
              <Pressable
                key={marketplace.id}
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir la boutique ${marketplace.label}`}
                onPress={() =>
                  router.push({
                    pathname: "/(client)/boutique/[category]",
                    params: {
                      category: marketplace.defaultCategory,
                      marketplace: marketplace.id,
                    },
                  })
                }
                className="min-h-[56px] flex-row items-center justify-between gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-4 active:bg-[#F4F4F5]"
              >
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-bold text-[#09090B]">{marketplace.label}</Text>
                  <Text className="text-xs text-[#52525B]">{marketplace.tagline}</Text>
                </View>
                <Text className="text-sm font-semibold text-[#A00F48]">Explorer</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="gap-2.5">
          <Text className="text-base font-bold text-[#09090B]">Catégories populaires</Text>
          <View className="flex-row flex-wrap gap-2">
            {FEATURED_CATEGORIES.map((category) => (
              <Pressable
                key={category.slug}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/(client)/boutique/[category]",
                    params: {
                      category: category.slug,
                      marketplace: category.marketplace,
                    },
                  })
                }
                className="min-h-[44px] justify-center rounded-full border border-[#E4E4E7] bg-[#F4F4F5] px-4 py-2 active:bg-zinc-200"
              >
                <Text className="text-xs font-semibold text-[#09090B]">{category.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="gap-3">
          <Text className="text-base font-bold text-[#09090B]">Sélection synchronisée</Text>

          {highlightsQuery.isLoading ? (
            <LoadingState label="Synchronisation du catalogue partenaire..." />
          ) : highlightsQuery.isError || !apiReachable ? (
            <ErrorState
              message={
                highlightsQuery.data?.error ??
                (highlightsQuery.error instanceof Error
                  ? highlightsQuery.error.message
                  : "Le catalogue en ligne est temporairement inaccessible.")
              }
              onRetry={() => {
                void highlightsQuery.refetch();
              }}
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="Catalogue en cours de préparation (Sprint 1)"
              message="Les fiches produits partenaires sont en cours de synchronisation. Tu peux déjà coller un lien produit ou nous écrire sur WhatsApp."
              actionLabel="Coller un lien produit"
              onAction={() => router.push("/(client)/boutique/recherche")}
              secondaryAction={<WhatsAppButton />}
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
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
