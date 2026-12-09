import type { ParcelCategory } from "@lambano/shared";
import type { WeightAnomalyBounds, WeightAnomalyConfig } from "./orders.types.js";

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw?.trim()) {
    return fallback;
  }
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

export function resolveWeightAnomalyConfig(
  env: NodeJS.ProcessEnv = process.env,
): WeightAnomalyConfig {
  function resolveBounds(minEnv: string, maxEnv: string, defaults: WeightAnomalyBounds) {
    const minGrams = parsePositiveInt(env[minEnv], defaults.minGrams);
    const maxGrams = parsePositiveInt(env[maxEnv], defaults.maxGrams);
    return minGrams <= maxGrams ? { minGrams, maxGrams } : defaults;
  }

  const categoryBounds: Record<ParcelCategory, WeightAnomalyBounds> = {
    STANDARD: resolveBounds("WEIGHT_BOUNDS_STANDARD_MIN_G", "WEIGHT_BOUNDS_STANDARD_MAX_G", {
      minGrams: 100,
      maxGrams: 5000,
    }),
    ELECTRICAL: resolveBounds("WEIGHT_BOUNDS_ELECTRICAL_MIN_G", "WEIGHT_BOUNDS_ELECTRICAL_MAX_G", {
      minGrams: 150,
      maxGrams: 8000,
    }),
    BULKY: resolveBounds("WEIGHT_BOUNDS_BULKY_MIN_G", "WEIGHT_BOUNDS_BULKY_MAX_G", {
      minGrams: 1500,
      maxGrams: 35000,
    }),
    DOCUMENT: resolveBounds("WEIGHT_BOUNDS_DOCUMENT_MIN_G", "WEIGHT_BOUNDS_DOCUMENT_MAX_G", {
      minGrams: 50,
      maxGrams: 2000,
    }),
  };

  return {
    categoryBounds,
    varianceThresholdPercent: parsePositiveInt(env.WEIGHT_ANOMALY_THRESHOLD_PERCENT, 10),
  };
}
