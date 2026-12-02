import { type CatalogProvider, CatalogProviderConfigurationError } from "./catalog.types.js";
import { MockCatalogProvider } from "./mock-catalog.provider.js";

export type SupportedCatalogProviderName = "mock";

export function resolveCatalogProvider(env: NodeJS.ProcessEnv = process.env): CatalogProvider {
  const rawName = (env.CATALOG_PROVIDER ?? "mock").trim().toLowerCase();

  if (!rawName || rawName === "mock") {
    return new MockCatalogProvider();
  }

  if (
    rawName === "setalabs" ||
    rawName === "rapidapi" ||
    rawName === "cj" ||
    rawName === "otcommerce"
  ) {
    throw new CatalogProviderConfigurationError(
      `Le fournisseur catalogue « ${rawName} » est réservé pour la Phase post-décision PO (#14) et n'est pas encore configuré.`,
    );
  }

  throw new CatalogProviderConfigurationError(
    `Fournisseur catalogue inconnu : « ${rawName} ». Valeurs supportées : mock.`,
  );
}
