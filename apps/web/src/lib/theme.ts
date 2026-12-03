import { COLORS } from "@lambano/shared";

/**
 * Jetons UI Web alignés sur `@lambano/shared` et vérifiés WCAG 2.1 AA.
 * - `#A00F48` (7.90:1 sur blanc) : petits textes blancs, boutons standards, liens d'accentuation
 * - `#F2186E` (4.09:1 sur blanc, 4.86:1 avec `#09090B`) : uniquement grands titres en gras (>= 18,67px bold / >= 24px),
 *   accents non textuels ou accompagné de texte noir `#09090B`.
 * - `#52525B` (`zinc-600`, 7.03:1 sur `#F4F4F5`) : texte secondaire sur surfaces gris clair `#F4F4F5`.
 */
export const WEB_THEME_TOKENS = {
  brandPrimary: COLORS.primary,
  brandPrimaryDark: COLORS.primaryDark,
  ink: COLORS.black,
  surface: COLORS.white,
  surfaceMuted: COLORS.muted,
  surfaceMutedText: "#52525B",
  border: COLORS.border,
  successText: "#065F46",
  successBg: "#ECFDF5",
  warningText: "#78350F",
  warningBg: "#FFFBEB",
  dangerText: "#991B1B",
  dangerBg: "#FEF2F2",
} as const;

function hexToRgb(hex: string): [number, number, number] {
  const normalized = hex.replace(/^#/, "");
  if (normalized.length !== 6) {
    throw new Error(`Couleur hexadécimale invalide : ${hex}`);
  }
  const value = Number.parseInt(normalized, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function linearizeChannel(channel8Bit: number): number {
  const srgb = channel8Bit / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
