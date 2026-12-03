import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, resolveLocale } from "./i18n.js";

describe("resolveLocale", () => {
  it("supports regional English and French language tags", () => {
    expect(resolveLocale("en-GB")).toBe("en");
    expect(resolveLocale("fr-CA")).toBe("fr");
  });

  it("falls back to French for missing or unsupported locales", () => {
    expect(resolveLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(resolveLocale("de-DE")).toBe(DEFAULT_LOCALE);
  });
});
