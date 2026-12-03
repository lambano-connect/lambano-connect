"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOutSession } from "@/lib/auth-client";
import { resetWebUser } from "@/lib/observability/posthog-web";

export function AdminSignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    await signOutSession();
    resetWebUser();
    router.push("/connexion");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      <span>{loading ? "Déconnexion..." : "Se déconnecter"}</span>
    </button>
  );
}
