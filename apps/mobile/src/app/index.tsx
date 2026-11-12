import {
  BRAND_NAME,
  BRAND_PROMISE,
  eurCentsToFcfa,
  formatEurCents,
  formatFcfa,
} from "@lambano/shared";
import { Text, View } from "react-native";
import { Button } from "@/components/ui/button";

export default function MobileHomeScreen() {
  const sampleEurCents = 1906;
  const sampleFcfa = eurCentsToFcfa(sampleEurCents);

  return (
    <View className="flex-1 justify-between bg-white p-6">
      <View className="gap-2">
        <Text className="text-2xl font-bold text-zinc-950">{BRAND_NAME}</Text>
        <Text className="text-base text-zinc-600">{BRAND_PROMISE}</Text>
      </View>

      <View className="gap-3">
        <Button>
          <Text className="font-semibold text-white">Acheter un produit (Shop C3 / E1)</Text>
        </Button>
        <Button variant="secondary">
          <Text className="font-semibold text-white">Envoyer un colis (Send C4)</Text>
        </Button>
        <Button variant="outline">
          <Text className="font-semibold text-zinc-900">Vue Opérateur (O1)</Text>
        </Button>
        <Text className="pt-2 text-xs text-zinc-500">
          Devis type : {formatFcfa(sampleFcfa)} ({formatEurCents(sampleEurCents)})
        </Text>
      </View>
    </View>
  );
}
