import { BRAND_PROMISE, COLORS } from "@lambano/shared";
import { describe, expect, it } from "vitest";

describe("@lambano/web", () => {
  it("importe les jetons de design depuis @lambano/shared", () => {
    expect(COLORS.primary).toBe("#F2186E");
    expect(COLORS.primaryDark).toBe("#A00F48");
    expect(BRAND_PROMISE).toContain("Lambano");
  });
});
