import { mapWebAuthErrorMessage } from "@/lib/auth-client";
import { AuthForm } from "./auth-form";

interface ConnexionPageProps {
  searchParams: Promise<{ next?: string; token?: string; error?: string | string[] }>;
}

export default async function ConnexionPage({ searchParams }: ConnexionPageProps) {
  const resolved = await searchParams;
  const errorCode = typeof resolved.error === "string" ? resolved.error : undefined;
  const initialError = errorCode
    ? mapWebAuthErrorMessage(
        errorCode,
        null,
        "Ce lien de réinitialisation est invalide ou expiré. Demande un nouveau lien.",
      )
    : undefined;

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A00F48]">
          Espace client · C1
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-[#09090B]">
          Accède à ton compte Lambano
        </h1>
        <p className="text-sm text-[#52525B]">
          Connecte-toi par téléphone gabonais ou e-mail pour suivre tes devis et tes colis.
        </p>
      </div>

      <AuthForm
        nextPath={resolved.next}
        resetToken={resolved.token}
        initialError={initialError}
        initialErrorCode={errorCode}
      />
    </div>
  );
}
