import { type CatalogProduct, eurCentsToFcfa, formatEurCents, formatFcfa } from "@lambano/shared";
import { Image, Text, View } from "react-native";
import { getMarketplaceLabel } from "@/lib/catalog-api";
import { Button } from "./button";

export function ProductCard({
  product,
  onPress,
}: {
  product: CatalogProduct;
  onPress: () => void;
}) {
  const fcfaAmount = eurCentsToFcfa(product.merchantPriceEurCents);
  const imageUri = product.images[0];

  return (
    <View className="overflow-hidden rounded-2xl border border-[#E4E4E7] bg-white">
      <View className="flex-row gap-3 p-3.5">
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            accessibilityLabel={product.title}
            className="h-24 w-24 rounded-xl bg-[#F4F4F5]"
            resizeMode="cover"
          />
        ) : (
          <View className="h-24 w-24 items-center justify-center rounded-xl bg-[#F4F4F5]">
            <Text className="text-xs font-semibold text-[#52525B]">Aperçu</Text>
          </View>
        )}

        <View className="flex-1 justify-between gap-1.5">
          <View className="gap-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="rounded-md bg-[#F4F4F5] px-2 py-0.5 text-[11px] font-semibold uppercase text-[#52525B]">
                {getMarketplaceLabel(product.marketplace)}
              </Text>
              {product.estimatedWeightGrams ? (
                <Text className="text-xs text-[#52525B]">~{product.estimatedWeightGrams} g</Text>
              ) : null}
            </View>
            <Text numberOfLines={2} className="text-sm font-semibold text-[#09090B]">
              {product.title}
            </Text>
          </View>

          <View>
            <Text className="text-base font-bold text-[#09090B]">{formatFcfa(fcfaAmount)}</Text>
            <Text className="text-xs text-[#52525B]">
              {formatEurCents(product.merchantPriceEurCents)} (prix marchand)
            </Text>
          </View>
        </View>
      </View>

      <View className="border-t border-[#F4F4F5] px-3.5 py-2.5">
        <Button onPress={onPress} accessibilityLabel={`Voir ${product.title}`}>
          <Text className="text-sm font-semibold text-white">Voir l&apos;article</Text>
        </Button>
      </View>
    </View>
  );
}
