/** Taux de parité fixe : 1 € = 655,957 FCFA (XAF / XOF) */
export const EUR_TO_FCFA_RATE = 655.957 as const;

/** Espace fine insécable (séparateur des milliers en typographie fr-FR) */
const NARROW_NBSP = "\u202f";
/** Espace insécable (séparateur avant le symbole monétaire en typographie fr-FR) */
const NBSP = "\u00a0";

export type CurrencyCode = "EUR" | "XAF";

/**
 * Convertit des centimes d'euro en FCFA entiers selon le taux fixe `1 € = 655,957 FCFA`.
 *
 * Règle d'arrondi : tous les montants sont manipulés en unités mineures entières (centimes d'euro,
 * FCFA entiers) et arrondis à l'entier le plus proche via `Math.round` (arrondi commercial demi-supérieur
 * pour les montants positifs). En raison de l'arrondi à 1 centime / 1 FCFA :
 * `12 500 FCFA -> 1 906 centimes (19,06 €)` et `1 906 centimes (19,06 €) -> 12 503 FCFA`.
 */
export function eurCentsToFcfa(eurCents: number): number {
  return Math.round((eurCents / 100) * EUR_TO_FCFA_RATE);
}

/**
 * Convertit un montant en FCFA entiers en centimes d'euro selon le taux fixe `1 € = 655,957 FCFA`.
 *
 * Règle d'arrondi : arrondi à l'entier de centime le plus proche via `Math.round`
 * (ex. `12 500 FCFA -> 1 906 centimes = 19,06 €`).
 */
export function fcfaToEurCents(fcfa: number): number {
  return Math.round((fcfa / EUR_TO_FCFA_RATE) * 100);
}

/**
 * Formate un montant en FCFA au format `fr-FR` : « 12\u202f500\u00a0FCFA »
 * (espace fine insécable `\u202f` pour les milliers, espace insécable `\u00a0` avant `FCFA`).
 */
export function formatFcfa(fcfa: number): string {
  const rounded = Math.round(fcfa);
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const sign = normalized < 0 ? "-" : "";
  const grouped = Math.abs(normalized)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NBSP);
  return `${sign}${grouped}${NBSP}FCFA`;
}

/**
 * Formate des centimes d'euro au format `fr-FR` : « 19,06\u00a0€ »
 * (espace fine insécable `\u202f` pour les milliers, espace insécable `\u00a0` avant `€`).
 */
export function formatEurCents(eurCents: number): string {
  const roundedCents = Math.round(eurCents);
  const normalized = Object.is(roundedCents, -0) ? 0 : roundedCents;
  const sign = normalized < 0 ? "-" : "";
  const absCents = Math.abs(normalized);
  const euros = (absCents / 100).toFixed(2).replace(".", ",");
  const [intPart = "0", decPart = "00"] = euros.split(",");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, NARROW_NBSP);
  return `${sign}${groupedInt},${decPart}${NBSP}€`;
}

/**
 * Calcule les frais de traitement Mobile Money (2 % avec minimum 500 FCFA).
 */
export function calculateProcessingFeeFcfa(amountFcfa: number): number {
  if (amountFcfa <= 0) return 0;
  return Math.max(500, Math.round(amountFcfa * 0.02));
}
