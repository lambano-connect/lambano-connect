import { eurCentsToFcfa, formatEurCents, formatFcfa } from "@lambano/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { fetchProductById, getMarketplaceLabel } from "@/lib/catalog-api";
import { trackCatalogProductViewed, trackQuoteRequested } from "@/lib/observability/posthog-mobile";
import { cn } from "@/lib/utils";

export default function ProductDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    marketplace?: string;
    externalId?: string;
  }>();
  const isSlowConnection = useSlowConnection();

  const rawId = typeof params.id === "string" ? params.id : "";
  const queryMarketplace = typeof params.marketplace === "string" ? params.marketplace : undefined;
  const queryExternalId = typeof params.externalId === "string" ? params.externalId : undefined;

  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);

  const productQuery = useQuery({
    queryKey: ["catalog", "product", rawId, queryMarketplace ?? "", queryExternalId ?? ""],
    queryFn: () => fetchProductById(rawId, queryMarketplace, queryExternalId),
    enabled: Boolean(rawId || (queryMarketplace && queryExternalId)),
  });

  const product = productQuery.data?.product ?? null;
  const trackedProductIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!product?.id || trackedProductIdRef.current === product.id) {
      return;
    }
    trackedProductIdRef.current = product.id;
    void trackCatalogProductViewed({
      productId: product.id,
      marketplace: product.marketplace,
      category: product.category,
      amountEurCents: product.merchantPriceEurCents,
      source: "catalog",
    });
  }, [product?.category, product?.id, product?.marketplace, product?.merchantPriceEurCents]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView contentContainerClassName="gap-5 px-4 pb-10 pt-4">
        <View className="flex-row items-center justify-between">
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
          <Text className="text-sm font-semibold text-[#52525B]">Fiche article</Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection} />

        {productQuery.isLoading ? (
          <LoadingState label="Chargement de la fiche produit..." />
        ) : productQuery.isError || (productQuery.data && !productQuery.data.apiReachable) ? (
          <ErrorState
            message={
              productQuery.data?.error ??
              (productQuery.error instanceof Error
                ? productQuery.error.message
                : "Impossible de charger cet article.")
            }
            onRetry={() => {
              void productQuery.refetch();
            }}
          />
        ) : !product ? (
          <EmptyState
            title="Article introuvable"
            message={
              productQuery.data?.error ?? "Cet article n'est plus disponible dans le catalogue."
            }
            actionLabel="Retour à la boutique"
            onAction={() => router.replace("/(client)/(tabs)/boutique")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : (
          <View className="gap-4">
            {product.images[0] ? (
              <Image
                source={{ uri: product.images[0] }}
                accessibilityLabel={product.title}
                className="h-72 w-full rounded-2xl bg-[#F4F4F5]"
                resizeMode="cover"
              />
            ) : null}

            <View className="gap-1.5">
              <Text className="self-start rounded-md bg-[#F4F4F5] px-2.5 py-1 text-xs font-semibold uppercase text-[#52525B]">
                {getMarketplaceLabel(product.marketplace)}
              </Text>
              <Text className="text-xl font-bold text-[#09090B]">{product.title}</Text>
            </View>

            <View className="gap-1 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-4">
              <Text className="text-2xl font-bold text-[#09090B]">
                {formatFcfa(eurCentsToFcfa(product.merchantPriceEurCents))}
              </Text>
              <Text className="text-sm text-[#52525B]">
                Prix marchand : {formatEurCents(product.merchantPriceEurCents)}
              </Text>
              {product.estimatedWeightGrams ? (
                <Text className="text-xs text-[#52525B]">
                  Poids estimé : ~{product.estimatedWeightGrams} g (vérifié à la réception en
                  France)
                </Text>
              ) : null}
            </View>

            {product.merchantPriceEurCents > 20_000 ? (
              <View className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3.5">
                <Text className="text-xs font-medium leading-5 text-[#78350F]">
                  Article supérieur à 200 € : un contrôle de valeur et de transport spécifique sera
                  précisé sur ton devis avant tout paiement.
                </Text>
              </View>
            ) : null}

            {product.sizes.length > 0 ? (
              <View className="gap-2">
                <Text className="text-sm font-semibold text-[#09090B]">Tailles disponibles</Text>
                <View className="flex-row flex-wrap gap-2">
                  {product.sizes.map((size) => {
                    const active = selectedSize === size;
                    return (
                      <Pressable
                        key={size}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setSelectedSize(size)}
                        className={cn(
                          "min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border px-3.5",
                          active ? "border-[#A00F48] bg-[#A00F48]" : "border-[#E4E4E7] bg-white",
                        )}
                      >
                        <Text
                          className={cn(
                            "text-sm font-semibold",
                            active ? "text-white" : "text-[#09090B]",
                          )}
                        >
                          {size}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {product.colors.length > 0 ? (
              <View className="gap-2">
                <Text className="text-sm font-semibold text-[#09090B]">Couleurs</Text>
                <View className="flex-row flex-wrap gap-2">
                  {product.colors.map((color) => {
                    const active = selectedColor === color;
                    return (
                      <Pressable
                        key={color}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setSelectedColor(color)}
                        className={cn(
                          "min-h-[44px] items-center justify-center rounded-lg border px-3.5",
                          active ? "border-[#09090B] bg-[#09090B]" : "border-[#E4E4E7] bg-white",
                        )}
                      >
                        <Text
                          className={cn(
                            "text-sm font-semibold",
                            active ? "text-white" : "text-[#09090B]",
                          )}
                        >
                          {color}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <WhatsAppButton
              variant="default"
              label="Demander mon devis sur WhatsApp"
              message={`Bonjour Lambano Connect, je souhaite un devis pour : ${product.title}${selectedSize ? ` (taille ${selectedSize})` : ""}${selectedColor ? ` (${selectedColor})` : ""} — ${product.sourceUrl}`}
              onPress={() => {
                void trackQuoteRequested({
                  productId: product.id,
                  marketplace: product.marketplace,
                  category: product.category,
                  amountEurCents: product.merchantPriceEurCents,
                  channel: "whatsapp",
                  source: "catalog",
                });
              }}
            />

            <View className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
              <Text className="text-xs leading-5 text-[#52525B]">
                Le transport est aux risques et périls du client. Le montant final en FCFA est
                confirmé dans ton devis Lambano avant paiement.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
