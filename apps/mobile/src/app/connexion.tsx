import { BRAND_NAME, BRAND_PROMISE } from "@lambano/shared";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SlowConnectionBanner } from "@/components/ui/screen-state";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";
import { useSlowConnection } from "@/lib/api-client";
import {
  requestPasswordReset,
  signInWithIdentifier,
  signUpWithEmail,
  signUpWithPhone,
} from "@/lib/auth-client";
import { useAuthSession } from "@/lib/auth-context";
import { resolveLandingRoute } from "@/lib/role-routing";
import { cn } from "@/lib/utils";

type AuthMode = "login" | "signup" | "forgot";
type SignupChannel = "phone" | "email";

export default function ConnexionScreen() {
  const router = useRouter();
  const { setAuthenticatedSession } = useAuthSession();
  const isSlowConnection = useSlowConnection();

  const [mode, setMode] = useState<AuthMode>("login");
  const [signupChannel, setSignupChannel] = useState<SignupChannel>("phone");

  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cgvAccepted, setCgvAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  async function handleLoginSubmit() {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!identifier.trim() || !password) {
      setErrorMessage("Indique ton téléphone ou ton e-mail ainsi que ton mot de passe.");
      return;
    }

    setSubmitting(true);
    const result = await signInWithIdentifier({
      identifier: identifier.trim(),
      password,
      rememberMe: true,
    });
    setSubmitting(false);

    if (!result.ok || !result.data) {
      setErrorMessage(result.error ?? "Identifiant ou mot de passe incorrect.");
      return;
    }

    setAuthenticatedSession(result.data);
    setSuccessMessage("Connexion réussie. Redirection en cours...");
    router.replace(resolveLandingRoute(result.data.user.role));
  }

  async function handleSignupSubmit() {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!name.trim()) {
      setErrorMessage("Indique ton nom complet pour créer ton compte.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Choisis un mot de passe d'au moins 8 caractères.");
      return;
    }

    if (!cgvAccepted) {
      setErrorMessage("Tu dois accepter les Conditions Générales de Vente pour continuer.");
      return;
    }

    setSubmitting(true);
    const result =
      signupChannel === "phone"
        ? await signUpWithPhone({
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            password,
            cgvAccepted: true,
            rememberMe: true,
          })
        : await signUpWithEmail({
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim() || undefined,
            password,
            cgvAccepted: true,
            rememberMe: true,
          });
    setSubmitting(false);

    if (!result.ok || !result.data) {
      setErrorMessage(result.error ?? "Impossible de créer ton compte pour le moment.");
      return;
    }

    setAuthenticatedSession(result.data);
    setSuccessMessage("Ton compte Lambano est prêt. Redirection en cours...");
    router.replace(resolveLandingRoute(result.data.user.role));
  }

  async function handleForgotSubmit() {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setErrorMessage("Saisis l'adresse e-mail associée à ton compte.");
      return;
    }

    setSubmitting(true);
    const result = await requestPasswordReset({ email: email.trim() });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(result.error ?? "Impossible d'envoyer ta demande pour le moment.");
      return;
    }

    setSuccessMessage(
      "Si un compte correspond à cet e-mail, tu vas recevoir les instructions de réinitialisation.",
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <ScrollView
        contentContainerClassName="gap-5 px-4 pb-10 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-full bg-[#F2186E]">
              <Text className="text-base font-bold text-[#09090B]">L</Text>
            </View>
            <View>
              <Text className="text-base font-bold text-[#09090B]">{BRAND_NAME}</Text>
              <Text className="text-xs text-[#52525B]">{BRAND_PROMISE}</Text>
            </View>
          </View>

          <Button
            variant="outline"
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace("/(client)/(tabs)");
              }
            }}
            accessibilityLabel="Retour à l'accueil"
          >
            <Text className="text-sm font-semibold text-[#09090B]">Retour</Text>
          </Button>
        </View>

        <SlowConnectionBanner visible={isSlowConnection}>
          <View className="gap-4 rounded-2xl border border-[#E4E4E7] bg-white p-4">
            <View className="flex-row gap-2 rounded-xl bg-[#F4F4F5] p-1">
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === "login" }}
                onPress={() => switchMode("login")}
                className={cn(
                  "min-h-[44px] flex-1 items-center justify-center rounded-lg px-3",
                  mode === "login" ? "bg-[#A00F48]" : "bg-transparent",
                )}
              >
                <Text
                  className={cn(
                    "text-sm font-semibold",
                    mode === "login" ? "text-white" : "text-[#09090B]",
                  )}
                >
                  Te connecter
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === "signup" }}
                onPress={() => switchMode("signup")}
                className={cn(
                  "min-h-[44px] flex-1 items-center justify-center rounded-lg px-3",
                  mode === "signup" ? "bg-[#A00F48]" : "bg-transparent",
                )}
              >
                <Text
                  className={cn(
                    "text-sm font-semibold",
                    mode === "signup" ? "text-white" : "text-[#09090B]",
                  )}
                >
                  Créer un compte
                </Text>
              </Pressable>
            </View>

            {errorMessage ? (
              <View
                accessibilityRole="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3"
              >
                <Text className="text-sm font-medium text-[#991B1B]">{errorMessage}</Text>
              </View>
            ) : null}

            {successMessage ? (
              <View className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3">
                <Text className="text-sm font-medium text-[#065F46]">{successMessage}</Text>
              </View>
            ) : null}

            {mode === "login" ? (
              <View className="gap-4">
                <Input
                  label="Téléphone gabonais ou e-mail"
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  placeholder="062001122 ou nom@exemple.com"
                  helperText="Tu peux saisir ton numéro local gabonais ou ton adresse e-mail."
                />

                <Input
                  label="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="••••••••"
                />

                <Pressable
                  accessibilityRole="button"
                  onPress={() => switchMode("forgot")}
                  className="min-h-[44px] justify-center self-end"
                >
                  <Text className="text-sm font-semibold text-[#A00F48] underline">
                    Mot de passe oublié ?
                  </Text>
                </Pressable>

                <Button
                  disabled={submitting}
                  onPress={() => {
                    void handleLoginSubmit();
                  }}
                >
                  <Text className="text-sm font-semibold text-white">
                    {submitting ? "Connexion en cours..." : "Te connecter"}
                  </Text>
                </Button>
              </View>
            ) : null}

            {mode === "signup" ? (
              <View className="gap-4">
                <View className="gap-1.5">
                  <Text className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
                    Méthode d&apos;inscription
                  </Text>
                  <View className="flex-row gap-2">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: signupChannel === "phone" }}
                      onPress={() => setSignupChannel("phone")}
                      className={cn(
                        "min-h-[44px] flex-1 items-center justify-center rounded-lg border px-3",
                        signupChannel === "phone"
                          ? "border-[#09090B] bg-[#09090B]"
                          : "border-zinc-300 bg-white",
                      )}
                    >
                      <Text
                        className={cn(
                          "text-sm font-semibold",
                          signupChannel === "phone" ? "text-white" : "text-[#09090B]",
                        )}
                      >
                        Par téléphone
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: signupChannel === "email" }}
                      onPress={() => setSignupChannel("email")}
                      className={cn(
                        "min-h-[44px] flex-1 items-center justify-center rounded-lg border px-3",
                        signupChannel === "email"
                          ? "border-[#09090B] bg-[#09090B]"
                          : "border-zinc-300 bg-white",
                      )}
                    >
                      <Text
                        className={cn(
                          "text-sm font-semibold",
                          signupChannel === "email" ? "text-white" : "text-[#09090B]",
                        )}
                      >
                        Par e-mail
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <Input
                  label="Ton nom complet"
                  value={name}
                  onChangeText={setName}
                  placeholder="Ex. Grace Mba"
                />

                {signupChannel === "phone" ? (
                  <>
                    <Input
                      label="Numéro WhatsApp / téléphone"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholder="062001122 ou +241062001122"
                      helperText="Format accepté : numéro gabonais local ou +241..."
                    />
                    <Input
                      label="Adresse e-mail (optionnelle)"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="nom@exemple.com"
                    />
                  </>
                ) : (
                  <>
                    <Input
                      label="Adresse e-mail"
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="nom@exemple.com"
                    />
                    <Input
                      label="Téléphone WhatsApp (optionnel)"
                      value={phone}
                      onChangeText={setPhone}
                      keyboardType="phone-pad"
                      placeholder="062001122"
                    />
                  </>
                )}

                <Input
                  label="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  placeholder="8 caractères minimum"
                  helperText="Utilise au moins 8 caractères pour sécuriser ton compte."
                />

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: cgvAccepted }}
                  onPress={() => setCgvAccepted((prev) => !prev)}
                  className="min-h-[44px] flex-row items-start gap-3 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-3"
                >
                  <View
                    className={cn(
                      "mt-0.5 h-5 w-5 items-center justify-center rounded border",
                      cgvAccepted ? "border-[#A00F48] bg-[#A00F48]" : "border-zinc-400 bg-white",
                    )}
                  >
                    {cgvAccepted ? <Text className="text-xs font-bold text-white">✓</Text> : null}
                  </View>
                  <Text className="flex-1 text-sm leading-5 text-[#09090B]">
                    J&apos;accepte les Conditions Générales de Vente et je reconnais que le
                    transport est aux risques et périls du client.
                  </Text>
                </Pressable>

                <Button
                  disabled={submitting}
                  onPress={() => {
                    void handleSignupSubmit();
                  }}
                >
                  <Text className="text-sm font-semibold text-white">
                    {submitting ? "Création en cours..." : "Créer mon compte"}
                  </Text>
                </Button>
              </View>
            ) : null}

            {mode === "forgot" ? (
              <View className="gap-4">
                <Text className="text-sm leading-5 text-[#52525B]">
                  Indique l&apos;adresse e-mail de ton compte. Nous t&apos;enverrons les
                  instructions pour choisir un nouveau mot de passe.
                </Text>

                <Input
                  label="Adresse e-mail"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="nom@exemple.com"
                />

                <Button
                  disabled={submitting}
                  onPress={() => {
                    void handleForgotSubmit();
                  }}
                >
                  <Text className="text-sm font-semibold text-white">
                    {submitting ? "Envoi en cours..." : "Recevoir le lien de réinitialisation"}
                  </Text>
                </Button>

                <Button variant="ghost" onPress={() => switchMode("login")}>
                  <Text className="text-sm font-semibold text-[#A00F48] underline">
                    Retour à la connexion
                  </Text>
                </Button>
              </View>
            ) : null}
          </View>
        </SlowConnectionBanner>

        <WhatsAppButton />
      </ScrollView>
    </SafeAreaView>
  );
}
