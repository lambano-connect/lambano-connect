import { BRAND_NAME, formatOrderNumber } from "@lambano/shared";
import { describe, expect, it } from "vitest";

describe("@lambano/mobile", () => {
  it("résout @lambano/shared dans le monorepo", () => {
    expect(BRAND_NAME).toBe("Lambano Connect");
    expect(formatOrderNumber(2026, 42)).toBe("LAM-2026-0042");
  });
});
