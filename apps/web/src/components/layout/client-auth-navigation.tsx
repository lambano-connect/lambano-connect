"use client";

import { User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient, signOutSession } from "@/lib/auth-client";
import { resetWebUser } from "@/lib/observability/posthog-web";

type ClientAuthNavigationProps = {
  variant: "header" | "mobile";
};

const HEADER_LINK_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#A00F48] px-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#09090B] sm:px-3.5";

const MOBILE_LINK_CLASS =
  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium text-[#A00F48] hover:bg-zinc-50";

export function ClientAuthNavigation({ variant }: ClientAuthNavigationProps) {
  const router = useRouter();
  const sessionQuery = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  if (sessionQuery.isPending) {
    return (
      <span aria-live="polite" className="text-xs text-[#52525B]">
        Vérification du compte…
      </span>
    );
  }

  if (sessionQuery.error) {
    return (
      <span role="alert" className="text-xs text-red-800">
        Session indisponible
      </span>
    );
  }

  if (!sessionQuery.data) {
    return (
      <Link
        href="/connexion"
        className={variant === "mobile" ? MOBILE_LINK_CLASS : HEADER_LINK_CLASS}
      >
        {variant === "mobile" ? (
          <>
            <User className="h-4 w-4" aria-hidden="true" />
            <span>Connexion</span>
          </>
        ) : (
          "Connexion"
        )}
      </Link>
    );
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    const result = await signOutSession();
    setSigningOut(false);

    if (!result.ok) {
      setSignOutError(result.error ?? "Impossible de fermer la session. Réessaie.");
      return;
    }

    resetWebUser();
    router.refresh();
  }

  return (
    <div className={variant === "mobile" ? "contents" : "flex items-center gap-2"}>
      {variant === "header" ? (
        <span
          className="hidden max-w-32 truncate text-sm font-medium text-[#09090B] sm:inline"
          title={sessionQuery.data.user.name}
        >
          {sessionQuery.data.user.name}
        </span>
      ) : null}
      <button
        type="button"
        disabled={signingOut}
        onClick={() => {
          void handleSignOut();
        }}
        className={variant === "mobile" ? MOBILE_LINK_CLASS : HEADER_LINK_CLASS}
        aria-label="Se déconnecter"
      >
        {variant === "mobile" ? (
          <>
            <User className="h-4 w-4" aria-hidden="true" />
            <span>{signingOut ? "Déconnexion…" : "Déconnexion"}</span>
          </>
        ) : signingOut ? (
          "Déconnexion…"
        ) : (
          "Se déconnecter"
        )}
      </button>
      {signOutError ? (
        <span role="alert" className="text-xs text-red-800">
          {signOutError}
        </span>
      ) : null}
    </div>
  );
}
