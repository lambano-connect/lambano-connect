import type { CatalogProduct } from "@lambano/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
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
  fetchCategoryAcrossMarketplaces,
  getCategoryLabel,
  STORE_MARKETPLACES,
} from "@/lib/catalog-api";
import { cn } from "@/lib/utils";

export default function BoutiqueCategoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; marketplace?: string }>();
  const isSlowConnection = useSlowConnection();

  const categorySlug =
    typeof params.category === "string" && params.category ? params.category : "all";
  const initialMarketplace =
    typeof params.marketplace === "string" && params.marketplace
      ? params.marketplace.toUpperCase()
      : "ALL";

  const [selectedMarketplace, setSelectedMarketplace] = useState<string>(initialMarketplace);
  const [paginationCursor, setPaginationCursor] = useState<string | null | undefined>(undefined);
  const [extraItems, setExtraItems] = useState<CatalogProduct[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const requestGenRef = useRef(0);

  useEffect(() => {
    requestGenRef.current += 1;
    setSelectedMarketplace(initialMarketplace);
    setPaginationCursor(undefined);
    setExtraItems([]);
    setLoadingMore(false);
    setLoadMoreError(null);
  }, [categorySlug, initialMarketplace]);

  const categoryQuery = useQuery({
    queryKey: ["catalog", "category", categorySlug, selectedMarketplace],
    queryFn: () => fetchCategoryAcrossMarketplaces(categorySlug, selectedMarketplace, null),
  });

  const baseItems = categoryQuery.data?.items ?? [];
  const allItems = [...baseItems, ...extraItems];
  const nextCursor =
    paginationCursor !== undefined ? paginationCursor : (categoryQuery.data?.nextCursor ?? null);
  const hasMore =
    paginationCursor !== undefined
      ? Boolean(paginationCursor)
      : Boolean(categoryQuery.data?.hasMore);

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) {
      return;
    }
    const generation = requestGenRef.current;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const next = await fetchCategoryAcrossMarketplaces(
        categorySlug,
        selectedMarketplace,
        nextCursor,
      );
      if (requestGenRef.current !== generation) {
        return;
      }
      if (next.error) {
        setLoadMoreError(next.error);
        return;
      }
      if (next.items.length > 0) {
        setExtraItems((prev) => [...prev, ...next.items]);
        setPaginationCursor(next.hasMore ? next.nextCursor : null);
      } else {
        setPaginationCursor(null);
      }
    } catch (error) {
      if (requestGenRef.current !== generation) {
        return;
      }
      setLoadMoreError(
        error instanceof Error
          ? error.message
          : "Impossible de charger plus d'articles pour le moment.",
      );
    } finally {
      if (requestGenRef.current === generation) {
        setLoadingMore(false);
      }
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-10 pt-4">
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
          <Text className="flex-1 text-right text-base font-bold text-[#09090B]" numberOfLines={1}>
            {getCategoryLabel(categorySlug)}
          </Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {[{ id: "ALL", label: "Toutes" }, ...STORE_MARKETPLACES].map((entry) => {
              const active = selectedMarketplace === entry.id;
              return (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    if (entry.id === selectedMarketplace) {
                      return;
                    }
                    requestGenRef.current += 1;
                    setSelectedMarketplace(entry.id);
                    setPaginationCursor(undefined);
                    setExtraItems([]);
                    setLoadingMore(false);
                    setLoadMoreError(null);
                  }}
                  className={cn(
                    "min-h-[44px] items-center justify-center rounded-full border px-4",
                    active ? "border-[#A00F48] bg-[#A00F48]" : "border-[#E4E4E7] bg-[#F4F4F5]",
                  )}
                >
                  <Text
                    className={cn(
                      "text-xs font-semibold",
                      active ? "text-white" : "text-[#09090B]",
                    )}
                  >
                    {entry.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {categoryQuery.isLoading ? (
          <LoadingState label="Chargement des articles..." />
        ) : categoryQuery.isError || categoryQuery.data?.error ? (
          <ErrorState
            message={
              categoryQuery.data?.error ??
              (categoryQuery.error instanceof Error
                ? categoryQuery.error.message
                : "Impossible de charger cette catégorie.")
            }
            onRetry={() => {
              void categoryQuery.refetch();
            }}
          />
        ) : allItems.length === 0 ? (
          <EmptyState
            title="Aucun article dans cette catégorie"
            message="Essaie une autre marketplace ou colle directement le lien de l'article que tu veux."
            actionLabel="Coller un lien produit"
            onAction={() => router.push("/(client)/boutique/recherche")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : (
          <View className="gap-3">
            {allItems.map((product) => (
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

            {loadMoreError ? (
              <View
                accessibilityRole="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3"
              >
                <Text className="text-xs font-medium text-[#991B1B]">{loadMoreError}</Text>
              </View>
            ) : null}

            {hasMore ? (
              <Button
                variant="outline"
                disabled={loadingMore}
                onPress={() => {
                  void handleLoadMore();
                }}
              >
                <Text className="text-sm font-semibold text-[#09090B]">
                  {loadingMore ? "Chargement..." : "Charger plus d'articles"}
                </Text>
              </Button>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
