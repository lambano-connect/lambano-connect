import { Stack } from "expo-router";

export default function ClientGroupLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="boutique/[category]" />
      <Stack.Screen name="boutique/recherche" />
      <Stack.Screen name="boutique/produit/[id]" />
      <Stack.Screen name="commandes/[id]" />
    </Stack>
  );
}
