import { DEFAULT_LOCALE, resolveLocale, resources } from "@lambano/shared";
import { getLocales } from "expo-localization";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";

const locale = resolveLocale(getLocales()[0]?.languageTag);

const i18n = i18next.createInstance();

void i18n.use(initReactI18next).init({
  fallbackLng: DEFAULT_LOCALE,
  interpolation: {
    escapeValue: false,
  },
  lng: locale,
  resources,
});

export default i18n;
