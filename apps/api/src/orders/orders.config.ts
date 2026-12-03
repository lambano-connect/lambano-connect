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
  const categoryBounds: Record<ParcelCategory, WeightAnomalyBounds> = {
    STANDARD: {
      minGrams: parsePositiveInt(env.WEIGHT_BOUNDS_STANDARD_MIN_G, 100),
      maxGrams: parsePositiveInt(env.WEIGHT_BOUNDS_STANDARD_MAX_G, 5000),
    },
    ELECTRICAL: {
      minGrams: parsePositiveInt(env.WEIGHT_BOUNDS_ELECTRICAL_MIN_G, 150),
      maxGrams: parsePositiveInt(env.WEIGHT_BOUNDS_ELECTRICAL_MAX_G, 8000),
    },
    BULKY: {
      minGrams: parsePositiveInt(env.WEIGHT_BOUNDS_BULKY_MIN_G, 1500),
      maxGrams: parsePositiveInt(env.WEIGHT_BOUNDS_BULKY_MAX_G, 35000),
    },
    DOCUMENT: {
      minGrams: parsePositiveInt(env.WEIGHT_BOUNDS_DOCUMENT_MIN_G, 50),
      maxGrams: parsePositiveInt(env.WEIGHT_BOUNDS_DOCUMENT_MAX_G, 2000),
    },
  };

  return {
    categoryBounds,
    varianceThresholdPercent: parsePositiveInt(env.WEIGHT_ANOMALY_THRESHOLD_PERCENT, 10),
  };
}
