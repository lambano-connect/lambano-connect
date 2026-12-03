import { BRAND_PROMISE, COLORS } from "@lambano/shared";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AuthForm } from "@/app/(client)/connexion/auth-form";
import { LambanoLogo } from "@/components/brand/lambano-logo";
import { AdminShell } from "@/components/layout/admin-shell";
import { ClientShell } from "@/components/layout/client-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OrderCard } from "@/components/ui/order-card";
import { QuoteLine } from "@/components/ui/quote-line";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatusTimeline } from "@/components/ui/status-timeline";
import { contrastRatio, WEB_THEME_TOKENS } from "@/lib/theme";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("@lambano/web — Design tokens & contraste WCAG AA", () => {
  it("synchronise les jetons avec @lambano/shared et vérifie les seuils AA", () => {
    expect(COLORS.primary).toBe("#F2186E");
    expect(COLORS.primaryDark).toBe("#A00F48");
    expect(BRAND_PROMISE).toContain("Lambano");

    // Petit texte blanc sur #F2186E = 4.09:1 (< 4.5:1) -> réservé aux grands titres / accents
    const whiteOnPrimary = contrastRatio("#FFFFFF", COLORS.primary);
    expect(whiteOnPrimary).toBe(4.09);
    expect(whiteOnPrimary).toBeLessThan(4.5);

    // Petit texte blanc sur #A00F48 = 7.90:1 (>= 7.0:1 AAA & >= 4.5:1 AA)
    expect(contrastRatio("#FFFFFF", COLORS.primaryDark)).toBe(7.9);
    expect(contrastRatio("#FFFFFF", COLORS.primaryDark)).toBeGreaterThanOrEqual(4.5);

    // Texte noir #09090B sur #F2186E = 4.86:1 (>= 4.5:1 AA)
    expect(contrastRatio(COLORS.black, COLORS.primary)).toBe(4.86);
    expect(contrastRatio(COLORS.black, COLORS.primary)).toBeGreaterThanOrEqual(4.5);

    // Texte secondaire #52525B sur surface #F4F4F5 (>= 4.5:1 AA)
    expect(
      contrastRatio(WEB_THEME_TOKENS.surfaceMutedText, WEB_THEME_TOKENS.surfaceMuted),
    ).toBeGreaterThanOrEqual(4.5);

    // Badges sémantiques AA
    expect(
      contrastRatio(WEB_THEME_TOKENS.successText, WEB_THEME_TOKENS.successBg),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(WEB_THEME_TOKENS.warningText, WEB_THEME_TOKENS.warningBg),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(WEB_THEME_TOKENS.dangerText, WEB_THEME_TOKENS.dangerBg),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("@lambano/web — Kit de composants et mises en page", () => {
  it("rend le logo LAMBANO CONNECT avec capitales serif, sous-titre espacé et nom accessible cohérent", () => {
    const html = renderToStaticMarkup(React.createElement(LambanoLogo));
    expect(html).toContain("LAMBANO");
    expect(html).toContain("CONNECT");
    expect(html).toContain("font-serif");
    expect(html).toContain("sr-only");
    expect(html).toContain("— Accueil");
    expect(html).not.toContain('aria-label="Lambano Connect — Accueil"');
  });

  it("rend Button avec #A00F48 par défaut, accentLarge >= 18.67px bold et zone tactile >= 44px", () => {
    const defaultHtml = renderToStaticMarkup(React.createElement(Button, null, "Te connecter"));
    expect(defaultHtml).toContain("bg-[#A00F48]");
    expect(defaultHtml).toContain("min-h-[44px]");
    expect(defaultHtml).not.toContain("bg-[#F2186E] text-white");

    const accentHtml = renderToStaticMarkup(
      React.createElement(Button, { variant: "accent" }, "Action"),
    );
    expect(accentHtml).toContain("bg-[#F2186E]");
    expect(accentHtml).toContain("text-[#09090B]");

    const accentLargeHtml = renderToStaticMarkup(
      React.createElement(Button, { variant: "accentLarge" }, "Valider"),
    );
    expect(accentLargeHtml).toContain("bg-[#F2186E]");
    expect(accentLargeHtml).toContain("text-white");
    expect(accentLargeHtml).toContain("font-bold");
    expect(accentLargeHtml).toContain("text-xl");
    expect(accentLargeHtml).not.toContain("text-lg");
  });

  it("affiche le formulaire de nouveau mot de passe quand un jeton ?token= est fourni", () => {
    const html = renderToStaticMarkup(
      React.createElement(AuthForm, { resetToken: "reset_tok_123" }),
    );
    expect(html).toContain("Nouveau mot de passe");
    expect(html).toContain("Mettre à jour mon mot de passe");
  });

  it("rend Input avec label lié, aria-invalid et message d'erreur", () => {
    const html = renderToStaticMarkup(
      React.createElement(Input, {
        id: "phone-field",
        label: "Ton numéro WhatsApp",
        error: "Numéro invalide",
        helperText: "Format gabonais accepté",
        required: true,
      }),
    );
    expect(html).toContain('for="phone-field"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("Numéro invalide");
    expect(html).toContain("min-h-[44px]");
  });

  it("rend StatusBadge et StatusTimeline avec les libellés de @lambano/shared", () => {
    const badgeHtml = renderToStaticMarkup(
      React.createElement(StatusBadge, { status: "PAYMENT_VERIFICATION" }),
    );
    expect(badgeHtml).toContain("Paiement en cours de vérification");

    const timelineHtml = renderToStaticMarkup(
      React.createElement(StatusTimeline, {
        currentStatus: "WEIGHT_TOPUP_REQUESTED",
        lastMainStatus: "RECEIVED_IN_FRANCE",
      }),
    );
    expect(timelineHtml).toContain("Complément de paiement demandé");
    expect(timelineHtml).toContain("Demande reçue");
    expect(timelineHtml).toContain("Livrée");
  });

  it("rend OrderCard et QuoteLine avec les deux devises FCFA et EUR", () => {
    const cardHtml = renderToStaticMarkup(
      React.createElement(OrderCard, {
        orderNumber: "LAM-2026-0042",
        productTitle: "Veste Zara structurée",
        status: "IN_TRANSIT",
        createdAtLabel: "02/12/2026",
        totalEurCents: 1906,
        href: "/boutique",
      }),
    );
    expect(cardHtml).toContain("LAM-2026-0042");
    expect(cardHtml).toContain("FCFA");
    expect(cardHtml).toContain("19,06");
    expect(cardHtml).toContain("Voir ta commande");

    const quoteHtml = renderToStaticMarkup(
      React.createElement(QuoteLine, {
        label: "Total estimé",
        amountEurCents: 1906,
        highlight: true,
      }),
    );
    expect(quoteHtml).toContain("Total estimé");
    expect(quoteHtml).toContain("12\u202f503");
    expect(quoteHtml).toContain("19,06");
  });

  it("rend ClientShell (WhatsApp + risques et périls) et AdminShell (A1–A8 + Retour boutique)", () => {
    const clientHtml = renderToStaticMarkup(
      React.createElement(ClientShell, {
        children: React.createElement("p", null, "Contenu client"),
      }),
    );
    expect(clientHtml).toContain("Parler à Lambano sur WhatsApp");
    expect(clientHtml).toContain("Le transport est aux risques et périls du client.");
    expect(clientHtml).toContain('href="/boutique"');
    expect(clientHtml).toContain('href="/panier"');
    expect(clientHtml).toContain("Vérification du compte");

    const adminHtml = renderToStaticMarkup(
      React.createElement(AdminShell, {
        user: {
          id: "usr-1",
          name: "Fondatrice Lambano",
          email: "admin@lambano.ga",
          phone: null,
          role: "admin",
        },
        children: React.createElement("p", null, "Contenu admin"),
      }),
    );
    expect(adminHtml).toContain("Tableau de bord");
    expect(adminHtml).toContain("Devis à valider");
    expect(adminHtml).toContain("Paiements à confirmer");
    expect(adminHtml).toContain("Retour boutique");
    expect(adminHtml).toContain("Fondatrice Lambano");
  });
});
