import { QueryClientProvider } from "@tanstack/react-query";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Linking } from "react-native";
import { describe, expect, it, vi } from "vitest";
import appConfig from "../app.json";
import BoutiqueScreen from "./app/(client)/(tabs)/boutique";
import CommandesScreen from "./app/(client)/(tabs)/commandes";
import ClientHomeScreen from "./app/(client)/(tabs)/index";
import NotificationsScreen from "./app/(client)/(tabs)/notifications";
import ProfilScreen from "./app/(client)/(tabs)/profil";
import OperatorHomeScreen from "./app/(operator)/index";
import ConnexionScreen from "./app/connexion";
import { Button, buttonTextVariants, buttonVariants } from "./components/ui/button";
import { Input } from "./components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SlowConnectionBanner,
} from "./components/ui/screen-state";
import { StatusBadge } from "./components/ui/status-badge";
import { openWhatsAppSupport, WhatsAppButton } from "./components/ui/whatsapp-button";
import { AUTH_SESSION_QUERY_KEY, AuthSessionProvider } from "./lib/auth-context";
import { createMobileQueryClient } from "./lib/query-client";

function renderWithProviders(node: React.ReactElement): string {
  const queryClient = createMobileQueryClient();
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <AuthSessionProvider>{node}</AuthSessionProvider>
    </QueryClientProvider>,
  );
}

describe("Composants UI et écrans Expo Lambano", () => {
  it("applique le contraste AA #A00F48 et min-h-[44px] sur Button", () => {
    const html = renderToStaticMarkup(
      <Button>
        <span>Valider</span>
      </Button>,
    );
    expect(html).toContain("bg-[#A00F48]");
    expect(html).toContain("min-h-[44px]");
  });

  it("rend WhatsAppButton en français et ouvre le lien profond WhatsApp", async () => {
    const html = renderToStaticMarkup(<WhatsAppButton />);
    expect(html).toContain("Parler à Lambano sur WhatsApp");
    expect(html).toContain("min-h-[44px]");

    const openSpy = vi.spyOn(Linking, "openURL").mockResolvedValue();
    const canOpenSpy = vi.spyOn(Linking, "canOpenURL").mockResolvedValue(true);

    const res = await openWhatsAppSupport("Besoin d'aide");
    expect(res.ok).toBe(true);
    expect(canOpenSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining("https://wa.me/"));
  });

  it("rend les états LoadingState, ErrorState, EmptyState et SlowConnectionBanner sans effacer la saisie", () => {
    const loadingHtml = renderToStaticMarkup(<LoadingState label="Chargement 3G..." />);
    expect(loadingHtml).toContain("progressbar");
    expect(loadingHtml).toContain("Chargement 3G...");

    const errorHtml = renderToStaticMarkup(
      <ErrorState message="Réseau indisponible" onRetry={() => {}} />,
    );
    expect(errorHtml).toContain("Réessayer");
    expect(errorHtml).toContain("Réseau indisponible");

    const emptyHtml = renderToStaticMarkup(
      <EmptyState title="Rien ici" message="Catalogue en attente" />,
    );
    expect(emptyHtml).toContain("Rien ici");

    const slowHtml = renderToStaticMarkup(
      <SlowConnectionBanner visible={true}>
        <Input label="Téléphone" value="062001122" />
      </SlowConnectionBanner>,
    );
    expect(slowHtml).toContain("Connexion lente détectée");
    expect(slowHtml).toContain("062001122");
  });

  it("rend C1, C2, E1, C8, C14, C15 et O1 sans onglets client dans O1", () => {
    const c1Html = renderWithProviders(<ConnexionScreen />);
    expect(c1Html).toContain("Te connecter");
    expect(c1Html).toContain("Créer un compte");
    expect(c1Html).toContain("Mot de passe oublié ?");

    const c2Html = renderWithProviders(<ClientHomeScreen />);
    expect(c2Html).toContain("Acheter un produit");
    expect(c2Html).toContain("Suivre un colis");
    expect(c2Html).toContain("Le transport est aux risques et périls du client.");

    const e1Html = renderWithProviders(<BoutiqueScreen />);
    expect(e1Html).toContain("Marketplaces partenaires");
    expect(e1Html).toContain("Shein");

    const c8Html = renderWithProviders(<CommandesScreen />);
    expect(c8Html).toContain("Mes commandes");
    expect(c8Html).toContain("En transit");

    const c14Html = renderWithProviders(<NotificationsScreen />);
    expect(c14Html).toContain("Notifications");

    const c15Html = renderWithProviders(<ProfilScreen />);
    expect(c15Html).toContain("Mon profil");
    expect(c15Html).toContain("Te connecter ou créer un compte");

    const o1Html = renderWithProviders(<OperatorHomeScreen />);
    expect(o1Html).toContain("Vue Opérateur (O1)");
    expect(o1Html).toContain("Se déconnecter");
    expect(o1Html).not.toContain("Marketplaces partenaires");
    expect(o1Html).not.toContain("Notifications");
  });

  it("protège StatusBadge contre les statuts inconnus sans TypeError", () => {
    const unknownHtml = renderToStaticMarkup(<StatusBadge status="FUTURE_UNKNOWN_STATUS" />);
    expect(unknownHtml).toContain("Statut inconnu");

    const protoHtml = renderToStaticMarkup(<StatusBadge status="toString" />);
    expect(protoHtml).toContain("Statut inconnu");
  });

  it("affiche une invite de reconnexion en tutoiement lorsque C8 ou C14 reçoit un 401/403 (unauthenticated: true)", () => {
    const queryClient = createMobileQueryClient();
    queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, {
      token: "expired_tok",
      user: {
        id: "usr_1",
        name: "Grace Mba",
        email: "grace@lambano.test",
        phone: "+241062001122",
        role: "client",
      },
    });
    queryClient.setQueryData(["orders", "list", "usr_1"], {
      orders: [],
      endpointPending: false,
      unauthenticated: true,
    });
    queryClient.setQueryData(["notifications", "list", "usr_1"], {
      notifications: [],
      endpointPending: false,
      unauthenticated: true,
    });

    const commandesHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider>
          <CommandesScreen />
        </AuthSessionProvider>
      </QueryClientProvider>,
    );
    expect(commandesHtml).toContain("Ta session a expiré");
    expect(commandesHtml).toContain("Reconnecte-toi pour voir tes commandes");
    expect(commandesHtml).toContain("Te reconnecter");
    expect(commandesHtml).not.toContain("pas encore de commande active");

    const notificationsHtml = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider>
          <NotificationsScreen />
        </AuthSessionProvider>
      </QueryClientProvider>,
    );
    expect(notificationsHtml).toContain("Ta session a expiré");
    expect(notificationsHtml).toContain("Reconnecte-toi pour voir tes notifications");
    expect(notificationsHtml).toContain("Te reconnecter");
    expect(notificationsHtml).not.toContain("Aucune notification pour le moment");
  });

  it("utilise text-[#09090B] sur le bouton accent (contraste AA) et déclare whatsapp dans app.json iOS", () => {
    const accentClasses = buttonVariants({ variant: "accent" });
    expect(accentClasses).toContain("text-[#09090B]");
    expect(accentClasses).not.toContain("text-white");

    const accentTextClasses = buttonTextVariants({ variant: "accent" });
    expect(accentTextClasses).toContain("text-[#09090B]");
    expect(accentTextClasses).not.toContain("text-white");

    expect(appConfig.expo.ios.infoPlist.LSApplicationQueriesSchemes).toContain("whatsapp");
  });
});
