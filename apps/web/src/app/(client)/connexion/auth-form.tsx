"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  mapWebAuthErrorMessage,
  requestPasswordReset,
  resetPassword,
  signInWithIdentifier,
  signUpWithEmail,
  signUpWithPhone,
} from "@/lib/auth-client";
import { identifyWebUser } from "@/lib/observability/posthog-web";
import { resolveSafeNextPath } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";

type AuthMode = "login" | "signup" | "forgot" | "reset";
type SignupChannel = "phone" | "email";

export { resolveSafeNextPath };

export interface AuthFormProps {
  nextPath?: string;
  resetToken?: string;
  initialError?: string;
  initialErrorCode?: string;
}

export function AuthForm({ nextPath, resetToken, initialError, initialErrorCode }: AuthFormProps) {
  const router = useRouter();
  const safeNext = resolveSafeNextPath(nextPath);
  const trimmedResetToken = resetToken?.trim() || "";

  const [mode, setMode] = useState<AuthMode>(trimmedResetToken ? "reset" : "login");
  const [signupChannel, setSignupChannel] = useState<SignupChannel>("phone");

  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [cgvAccepted, setCgvAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialError?.trim()
      ? initialError
      : initialErrorCode?.trim()
        ? mapWebAuthErrorMessage(initialErrorCode, null)
        : null,
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

    if (!result.ok) {
      setErrorMessage(
        mapWebAuthErrorMessage(result.code, result.error, "Identifiant ou mot de passe incorrect."),
      );
      return;
    }

    const signedInUserId = (result.data as { user?: { id?: string } } | null)?.user?.id;
    if (signedInUserId) {
      identifyWebUser(signedInUserId);
    }

    setSuccessMessage("Connexion réussie. Redirection en cours...");
    router.push(safeNext);
    router.refresh();
  }

  async function handleSignupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

    if (!result.ok) {
      setErrorMessage(
        mapWebAuthErrorMessage(
          result.code,
          result.error,
          "Impossible de créer ton compte pour le moment.",
        ),
      );
      return;
    }

    const signedUpUserId = (result.data as { user?: { id?: string } } | null)?.user?.id;
    if (signedUpUserId) {
      identifyWebUser(signedUpUserId);
    }

    setSuccessMessage("Ton compte Lambano est prêt. Redirection en cours...");
    router.push(safeNext);
    router.refresh();
  }

  async function handleForgotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim()) {
      setErrorMessage("Saisis l'adresse e-mail associée à ton compte.");
      return;
    }

    setSubmitting(true);
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/connexion` : undefined;
    const result = await requestPasswordReset({
      email: email.trim(),
      redirectTo,
    });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(
        mapWebAuthErrorMessage(
          result.code,
          result.error,
          "Impossible d'envoyer la demande pour le moment.",
        ),
      );
      return;
    }

    setSuccessMessage(
      "Si un compte correspond à cet e-mail, tu vas recevoir les instructions de réinitialisation.",
    );
  }

  async function handleResetPasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!trimmedResetToken) {
      setErrorMessage("Le jeton de réinitialisation est manquant. Demande un nouveau lien.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage("Choisis un nouveau mot de passe d'au moins 8 caractères.");
      return;
    }

    setSubmitting(true);
    const result = await resetPassword({
      newPassword,
      token: trimmedResetToken,
    });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMessage(
        mapWebAuthErrorMessage(
          result.code,
          result.error,
          "Ce lien de réinitialisation est invalide ou expiré. Demande un nouveau lien.",
        ),
      );
      return;
    }

    setNewPassword("");
    setPassword("");
    setMode("login");
    setSuccessMessage("Ton mot de passe a été mis à jour. Tu peux maintenant te connecter.");
    router.replace(
      safeNext === "/" ? "/connexion" : `/connexion?next=${encodeURIComponent(safeNext)}`,
    );
  }

  return (
    <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5 sm:p-6">
      <div
        role="tablist"
        aria-label="Choix d'authentification"
        className="grid grid-cols-2 gap-2 rounded-xl bg-[#F4F4F5] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login"}
          onClick={() => switchMode("login")}
          className={cn(
            "min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
            mode === "login"
              ? "bg-[#A00F48] text-white"
              : "bg-transparent text-[#09090B] hover:bg-white",
          )}
        >
          Te connecter
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => switchMode("signup")}
          className={cn(
            "min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
            mode === "signup"
              ? "bg-[#A00F48] text-white"
              : "bg-transparent text-[#09090B] hover:bg-white",
          )}
        >
          Créer un compte
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {errorMessage}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-800"
        >
          {successMessage}
        </div>
      ) : null}

      {mode === "login" ? (
        <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4" noValidate>
          <Input
            id="login-identifier"
            name="identifier"
            label="Téléphone gabonais ou e-mail"
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="062001122 ou nom@exemple.com"
            helperText="Tu peux saisir ton numéro local gabonais ou ton adresse e-mail."
          />

          <Input
            id="login-password"
            name="password"
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => switchMode("forgot")}
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
            >
              Mot de passe oublié ?
            </button>
          </div>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Connexion en cours..." : "Te connecter"}
          </Button>
        </form>
      ) : null}

      {mode === "signup" ? (
        <form onSubmit={handleSignupSubmit} className="mt-5 space-y-4" noValidate>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#52525B]">
              Méthode d&apos;inscription
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={signupChannel === "phone"}
                onClick={() => setSignupChannel("phone")}
                className={cn(
                  "min-h-[44px] rounded-lg border px-3 text-sm font-semibold transition-colors",
                  signupChannel === "phone"
                    ? "border-[#09090B] bg-[#09090B] text-white"
                    : "border-zinc-300 bg-white text-[#09090B] hover:bg-zinc-100",
                )}
              >
                Par téléphone
              </button>
              <button
                type="button"
                aria-pressed={signupChannel === "email"}
                onClick={() => setSignupChannel("email")}
                className={cn(
                  "min-h-[44px] rounded-lg border px-3 text-sm font-semibold transition-colors",
                  signupChannel === "email"
                    ? "border-[#09090B] bg-[#09090B] text-white"
                    : "border-zinc-300 bg-white text-[#09090B] hover:bg-zinc-100",
                )}
              >
                Par e-mail
              </button>
            </div>
          </div>

          <Input
            id="signup-name"
            name="name"
            label="Ton nom complet"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex. Grace Mba"
          />

          {signupChannel === "phone" ? (
            <>
              <Input
                id="signup-phone"
                name="phone"
                label="Numéro WhatsApp / téléphone"
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="062001122 ou +241062001122"
                helperText="Format accepté : numéro gabonais local ou +241..."
              />
              <Input
                id="signup-email-optional"
                name="email"
                label="Adresse e-mail (optionnelle)"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nom@exemple.com"
              />
            </>
          ) : (
            <>
              <Input
                id="signup-email"
                name="email"
                label="Adresse e-mail"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nom@exemple.com"
              />
              <Input
                id="signup-phone-optional"
                name="phone"
                label="Téléphone WhatsApp (optionnel)"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="062001122"
              />
            </>
          )}

          <Input
            id="signup-password"
            name="password"
            label="Mot de passe"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="8 caractères minimum"
            helperText="Utilise au moins 8 caractères pour sécuriser ton compte."
          />

          <label
            htmlFor="signup-cgv"
            className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border border-[#E4E4E7] bg-[#F4F4F5] p-3 text-sm text-[#09090B]"
          >
            <input
              id="signup-cgv"
              name="cgvAccepted"
              type="checkbox"
              checked={cgvAccepted}
              onChange={(event) => setCgvAccepted(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#A00F48]"
            />
            <span>
              J&apos;accepte les{" "}
              <strong className="font-semibold">Conditions Générales de Vente</strong> et je
              reconnais que le transport est aux risques et périls du client.
            </span>
          </label>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Création en cours..." : "Créer mon compte"}
          </Button>
        </form>
      ) : null}

      {mode === "forgot" ? (
        <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4" noValidate>
          <p className="text-sm text-[#52525B]">
            Indique l&apos;adresse e-mail de ton compte. Nous t&apos;enverrons un lien pour choisir
            un nouveau mot de passe.
          </p>

          <Input
            id="forgot-email"
            name="email"
            label="Adresse e-mail"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nom@exemple.com"
          />

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Envoi en cours..." : "Recevoir le lien de réinitialisation"}
          </Button>

          <button
            type="button"
            onClick={() => switchMode("login")}
            className="inline-flex min-h-[44px] w-full items-center justify-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Retour à la connexion
          </button>
        </form>
      ) : null}

      {mode === "reset" ? (
        <form onSubmit={handleResetPasswordSubmit} className="mt-5 space-y-4" noValidate>
          <p className="text-sm text-[#52525B]">
            Choisis un nouveau mot de passe pour ton compte Lambano Connect.
          </p>

          <Input
            id="reset-new-password"
            name="newPassword"
            label="Nouveau mot de passe"
            type="password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            placeholder="8 caractères minimum"
            helperText="Utilise au moins 8 caractères pour sécuriser ton compte."
          />

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? "Enregistrement..." : "Mettre à jour mon mot de passe"}
          </Button>

          <button
            type="button"
            onClick={() => switchMode("login")}
            className="inline-flex min-h-[44px] w-full items-center justify-center text-sm font-semibold text-[#A00F48] underline underline-offset-4"
          >
            Retour à la connexion
          </button>
        </form>
      ) : null}
    </div>
  );
}
