export const BRAND_NAME = "Lambano Connect" as const;
export const BRAND_PROMISE = "Tu trouves. Lambano s'occupe du reste." as const;
export const BRAND_SUBTITLE = "Achat · Transport · Regroupement · Livraison" as const;

export const COLORS = {
  /** Rose magenta — action principale (ratio contraste blanc = 4.09:1 : grands textes / boutons gras) */
  primary: "#F2186E",
  /** Framboise foncé — dégradé et petits textes blancs accessibles AA (ratio = 7.9:1) */
  primaryDark: "#A00F48",
  black: "#09090B",
  white: "#FFFFFF",
  muted: "#F4F4F5",
  mutedForeground: "#71717A",
  border: "#E4E4E7",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
} as const;

export const LAYOUT = {
  /** Largeur mobile-first de référence (Android au Gabon) */
  mobileMinWidthPx: 360,
  /** Taille minimale des zones de toucher (accessibilité) */
  minTouchTargetPx: 44,
  /** Taille maximale des images WebP uploadées vers Cloudflare R2 */
  maxUploadWebpBytes: 200 * 1024,
  /** Durée de validité d'un devis client */
  quoteTtlHours: 48,
} as const;
