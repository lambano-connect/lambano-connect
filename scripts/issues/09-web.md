## Contexte

Next.js App Router sert la boutique web client (catalogue synchronisé E1–E10 et écrans C1–C15) ainsi que le back-office d'administration (A1–A8). Usage sur ordinateur d'abord pour l'admin, mais mobile-first (360 px) pour les pages client.

## Tâches

- [ ] Squelette App Router avec deux mises en page (layouts) : client/boutique (mobile-first, héberge E1–E10 et C1–C15) et admin (barre latérale pour A1–A8)
- [ ] Routes boutique préparées : `/boutique` (E1), `/boutique/[category]` (E2), `/recherche` (E3), `/produit/[id]` (E4), `/panier` (E6). Pages produits rendues côté serveur (SSR) pour le SEO et les connexions lentes
- [ ] Jetons de design (design tokens) dans `packages/shared` partagés entre web et mobile : rose magenta `#F2186E` (action principale), framboise foncé `#A00F48`, noir, blanc, ainsi que succès/avertissement/erreur/gris
- [ ] Typographie : capitales serif pour le mot-symbole « LAMBANO », sans-serif fine et espacée pour l'interface
- [ ] Connexion (C1) branchée sur Better-Auth (cookie HTTP-only) ; les routes admin exigent le rôle `admin` côté serveur
- [ ] Kit de composants de base du brief : bouton, champ de saisie, carte de commande, badge de statut, timeline de statuts, ligne de devis

## Critères d'acceptation

- [ ] La connexion fonctionne et pose un cookie HTTP-only ; un non-admin reçoit une erreur 403 sur `/admin/*`
- [ ] Score d'accessibilité Lighthouse >= 90 sur la page de connexion en 360 px
- [ ] Contraste des couleurs vérifié : **le texte blanc sur `#F2186E` a un ratio de 4,09:1**, sous le seuil AA pour du texte courant. À réserver aux grands textes/titres en gras, ou utiliser `#A00F48` (7,9:1) pour du petit texte blanc

## Notes

Les polices exactes du logo doivent encore être relevées dans le fichier source du logo (brief §12.1). Le gris dans les wireframes indique un contenu à définir.

## Sources

- [Périmètre du MVP (MVP_SCOPE)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) synchro catalogue, écrans E1–E10
- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 application web
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §1 livrables (kit de composants), §6 écrans admin, §9–10 design et marque
- [Wireframes MVP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/wireframes-mvp.md) légende des couleurs
