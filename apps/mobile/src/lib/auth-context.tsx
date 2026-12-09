import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
  type AuthSession,
  type AuthUser,
  fetchCurrentSession,
  signOutSession,
} from "./auth-client";
import { identifyMobileUser, resetMobileUser } from "./observability/posthog-mobile";

export const AUTH_SESSION_QUERY_KEY = ["auth", "session"] as const;

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

export interface SignOutOptions {
  redirectTo?: string;
}

export interface AuthSessionContextValue {
  status: AuthStatus;
  session: AuthSession | null;
  user: AuthUser | null;
  error: string | null;
  isRefetching: boolean;
  pendingSignOutRedirect: string | null;
  clearPendingSignOutRedirect: () => void;
  refreshSession: () => Promise<void>;
  setAuthenticatedSession: (session: AuthSession) => void;
  signOut: (options?: SignOutOptions) => Promise<void>;
  continueAsGuest: () => void;
}

const AuthSessionContext = React.createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [pendingSignOutRedirect, setPendingSignOutRedirect] = React.useState<string | null>(null);
  const wasIdentifiedRef = React.useRef(false);

  const clearPendingSignOutRedirect = React.useCallback(() => {
    setPendingSignOutRedirect(null);
  }, []);

  const sessionQuery = useQuery({
    queryKey: AUTH_SESSION_QUERY_KEY,
    queryFn: async () => {
      const result = await fetchCurrentSession();
      if (result.status === "error") {
        throw new Error(result.error);
      }
      return result.session;
    },
    retry: 1,
    staleTime: 0,
  });

  const status: AuthStatus = sessionQuery.isLoading
    ? "loading"
    : sessionQuery.isError
      ? "error"
      : sessionQuery.data
        ? "authenticated"
        : "unauthenticated";

  const authenticatedUserId = sessionQuery.data?.user?.id ?? null;

  React.useEffect(() => {
    void queryClient.cancelQueries({ queryKey: ["assistant"] });
    queryClient.removeQueries({ queryKey: ["assistant"] });
    if (status === "authenticated" && authenticatedUserId) {
      wasIdentifiedRef.current = true;
      void identifyMobileUser(authenticatedUserId);
      return;
    }
    if (status === "unauthenticated" && wasIdentifiedRef.current) {
      wasIdentifiedRef.current = false;
      void resetMobileUser();
    }
  }, [authenticatedUserId, status]);

  const value: AuthSessionContextValue = {
    status,
    session: sessionQuery.data ?? null,
    user: sessionQuery.data?.user ?? null,
    error: sessionQuery.error instanceof Error ? sessionQuery.error.message : null,
    isRefetching: sessionQuery.isRefetching,
    pendingSignOutRedirect,
    clearPendingSignOutRedirect,
    refreshSession: async () => {
      await sessionQuery.refetch();
    },
    setAuthenticatedSession: (nextSession) => {
      setPendingSignOutRedirect(null);
      if (
        queryClient.getQueryData<AuthSession>(AUTH_SESSION_QUERY_KEY)?.user?.id !==
        nextSession.user.id
      ) {
        void queryClient.cancelQueries({ queryKey: ["assistant"] });
        queryClient.removeQueries({ queryKey: ["assistant"] });
      }
      queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, nextSession);
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["operator"] });
    },
    signOut: async (options) => {
      await signOutSession();
      wasIdentifiedRef.current = false;
      void resetMobileUser();
      setPendingSignOutRedirect(options?.redirectTo ?? null);
      queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null);
      void queryClient.cancelQueries({ queryKey: ["assistant"] });
      queryClient.removeQueries({ queryKey: ["assistant"] });
      queryClient.removeQueries({ queryKey: ["orders"] });
      queryClient.removeQueries({ queryKey: ["notifications"] });
      queryClient.removeQueries({ queryKey: ["operator"] });
    },
    continueAsGuest: () => {
      wasIdentifiedRef.current = false;
      void resetMobileUser();
      setPendingSignOutRedirect(null);
      queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null);
      void queryClient.cancelQueries({ queryKey: ["assistant"] });
      queryClient.removeQueries({ queryKey: ["assistant"] });
    },
  };

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession(): AuthSessionContextValue {
  const ctx = React.useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error("useAuthSession doit être utilisé à l'intérieur d'AuthSessionProvider.");
  }
  return ctx;
}
