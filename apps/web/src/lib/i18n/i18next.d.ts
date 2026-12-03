import "i18next";
import { resources } from "@lambano/shared";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: (typeof resources)["fr"];
  }
}
