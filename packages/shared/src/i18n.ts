export const DEFAULT_LOCALE = "fr" as const;

export const supportedLocales = ["fr", "en"] as const;

export type Locale = (typeof supportedLocales)[number];

export const resources = {
  en: {
    translation: {
      common: {
        continueToShop: "Continue to shop",
        retry: "Try again",
      },
      mobile: {
        error: {
          unexpectedMessage: "An unexpected error occurred. No personal data was sent.",
          unexpectedTitle: "Technical issue",
        },
        loading: {
          preparingWorkspace: "Preparing your Lambano Connect workspace...",
        },
        network: {
          sessionUnavailable: "Session temporarily unavailable",
          unableToVerifySession: "Unable to verify your session on this network.",
        },
      },
    },
  },
  fr: {
    translation: {
      common: {
        continueToShop: "Continuer vers la boutique",
        retry: "Réessayer",
      },
      mobile: {
        error: {
          unexpectedMessage:
            "Une erreur inattendue est survenue. Aucune donnée personnelle n'a été transmise.",
          unexpectedTitle: "Incident technique",
        },
        loading: {
          preparingWorkspace: "Préparation de ton espace Lambano Connect...",
        },
        network: {
          sessionUnavailable: "Session temporairement indisponible",
          unableToVerifySession: "Impossible de vérifier ta session sur ce réseau.",
        },
      },
    },
  },
} as const;

export function resolveLocale(languageTag: string | null | undefined): Locale {
  const language = languageTag?.split(/[-_]/, 1)[0]?.toLowerCase();
  return language === "en" ? "en" : DEFAULT_LOCALE;
}
