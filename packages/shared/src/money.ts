/** Taux de parité fixe : 1 € = 655,957 FCFA (XAF / XOF) */
export const EUR_TO_FCFA_RATE = 655.957 as const;

export type CurrencyCode = "EUR" | "XAF";

/**
 * Convertit des centimes d'euro (ex: 1906 = 19,06 €) en FCFA entiers (ex: 12500 FCFA).
 */
export function eurCentsToFcfa(eurCents: number): number {
  return Math.round((eurCents / 100) * EUR_TO_FCFA_RATE);
}

/**
 * Convertit un montant en FCFA entiers (ex: 12500 FCFA) en centimes d'euro (ex: 1906 = 19,06 €).
 */
export function fcfaToEurCents(fcfa: number): number {
  return Math.round((fcfa / EUR_TO_FCFA_RATE) * 100);
}

/**
 * Formate un montant en FCFA selon le brief designer : « 12 500 FCFA » (espace insécable / normale).
 */
export function formatFcfa(fcfa: number): string {
  const rounded = Math.round(fcfa);
  const grouped = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${grouped} FCFA`;
}

/**
 * Formate des centimes d'euro selon le brief designer : « 19,06 € ».
 */
export function formatEurCents(eurCents: number): string {
  const euros = (eurCents / 100).toFixed(2).replace(".", ",");
  const [intPart = "0", decPart = "00"] = euros.split(",");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${groupedInt},${decPart} €`;
}

/**
 * Calcule les frais de traitement Mobile Money (2 % avec minimum 500 FCFA).
 */
export function calculateProcessingFeeFcfa(amountFcfa: number): number {
  if (amountFcfa <= 0) return 0;
  return Math.max(500, Math.round(amountFcfa * 0.02));
}
