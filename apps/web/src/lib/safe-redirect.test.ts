import { describe, expect, it } from "vitest";
import { resolveSafeNextPath } from "@/lib/safe-redirect";

describe("resolveSafeNextPath — protection contre l'open redirect", () => {
  it("autorise uniquement les chemins relatifs même-origine valides", () => {
    expect(resolveSafeNextPath("/admin/paiements?tab=1")).toBe("/admin/paiements?tab=1");
    expect(resolveSafeNextPath("/boutique/women-dresses#haut")).toBe(
      "/boutique/women-dresses#haut",
    );
    expect(resolveSafeNextPath("/")).toBe("/");
  });

  it("rejette les vecteurs d'open redirect avec backslash, caractères de contrôle et doubles slashs", () => {
    expect(resolveSafeNextPath("/\\evil.com")).toBe("/");
    expect(resolveSafeNextPath("/\t/evil.com")).toBe("/");
    expect(resolveSafeNextPath("//evil.com")).toBe("/");
    expect(resolveSafeNextPath("https://evil.com")).toBe("/");
    expect(resolveSafeNextPath("/\n/evil.com")).toBe("/");
    expect(resolveSafeNextPath("///evil.com")).toBe("/");
    expect(resolveSafeNextPath("/\u0000/evil.com")).toBe("/");
    expect(resolveSafeNextPath("/\u007fevil.com")).toBe("/");
    expect(resolveSafeNextPath("javascript:alert(1)")).toBe("/");
    expect(resolveSafeNextPath(undefined)).toBe("/");
    expect(resolveSafeNextPath("")).toBe("/");
  });
});
