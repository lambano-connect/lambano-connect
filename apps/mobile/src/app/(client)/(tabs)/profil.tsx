import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { EmptyState, SlowConnectionBanner } from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import { useAuthSession } from "@/lib/auth-context";

export default function ProfilScreen() {
  const router = useRouter();
  const { status: authStatus, user, signOut } = useAuthSession();
  const isSlowConnection = useSlowConnection();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView contentContainerClassName="gap-5 px-4 pb-10 pt-4">
        <View className="gap-1">
          <Text className="text-xl font-bold text-[#09090B]">Mon profil</Text>
          <Text className="text-sm text-[#52525B]">
            Tes informations de contact et ton point relais préféré au Gabon.
          </Text>
        </View>

        <SlowConnectionBanner visible={isSlowConnection} />

        {authStatus !== "authenticated" || !user ? (
          <EmptyState
            title="Tu n'es pas encore connecté"
            message="Connecte-toi ou crée ton compte pour enregistrer ton numéro WhatsApp, suivre tes commandes et synchroniser ton panier."
            actionLabel="Te connecter ou créer un compte"
            onAction={() => router.push("/connexion")}
            secondaryAction={<WhatsAppButton />}
          />
        ) : (
          <View className="gap-4">
            <View className="gap-2 rounded-2xl border border-[#E4E4E7] bg-white p-4">
              <Text className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
                Compte Lambano Connect
              </Text>
              <Text className="text-lg font-bold text-[#09090B]">{user.name}</Text>
              {user.phone ? (
                <Text className="text-sm text-[#52525B]">Téléphone : {user.phone}</Text>
              ) : null}
              {user.email ? (
                <Text className="text-sm text-[#52525B]">E-mail : {user.email}</Text>
              ) : null}
              <Text className="text-xs font-medium text-[#52525B]">Rôle : {user.role}</Text>
              {user.role === "admin" ? (
                <Text className="mt-1 rounded-lg bg-[#F4F4F5] p-2.5 text-xs text-[#52525B]">
                  Le back-office administrateur complet (A1–A8) est disponible sur l&apos;interface
                  Web Lambano.
                </Text>
              ) : null}
            </View>

            <EmptyState
              title="Adresses & point relais"
              message="Aucune adresse de livraison enregistrée pour le moment. Tu pourras choisir ton mode de réception lors de ta prochaine demande."
            />

            <WhatsAppButton />

            <Button
              variant="secondary"
              disabled={signingOut}
              onPress={() => {
                void handleSignOut();
              }}
              accessibilityLabel="Se déconnecter"
            >
              <Text className="text-sm font-semibold text-white">
                {signingOut ? "Déconnexion..." : "Se déconnecter"}
              </Text>
            </Button>
          </View>
        )}

        <View className="rounded-xl border border-[#E4E4E7] bg-[#F4F4F5] p-3.5">
          <Text className="text-xs leading-5 text-[#52525B]">
            Rappel CGV : Le transport est aux risques et périls du client.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
