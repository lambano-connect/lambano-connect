# Lambano Connect

Monorepo du MVP (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`). La planification et le suivi se font dans le projet GitHub **Lambano Connect - MVP**.

- **Organisation du travail** (projet GitHub, sprints, conventions) : [docs/PROJECT_SETUP.md](docs/PROJECT_SETUP.md)
- **Architecture & Diagramme de base de données** : [docs/database-schema.md](docs/database-schema.md)
- **Décisions d'architecture (ADR)** :
  - [ADR 0001 — Stack technique & ORM](docs/adr/0001-stack-technique-et-orm.md)
  - [ADR 0002 — Architecture AI-Ready : Omnibox C3, Generative Chat UI et Serveur MCP](docs/adr/0002-architecture-ia-chat-ui-et-mcp.md)
- **Scripts d'initialisation GitHub** : [scripts/](scripts/)

## Pile technique (Tech Stack)

| Couche                                  | Technologies retenues                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Monorepo & Gestionnaire**             | `pnpm` (v10) + `Turborepo`                                                                                                                        |
| **Linter & Formateur**                  | `Biome` (`@biomejs/biome` v2)                                                                                                                     |
| **API (`apps/api`)**                    | `NestJS` (v12.5) sur `@nestjs/platform-node` (`NodeAdapter` direct `node:http`)                                                                   |
| **Base de données & ORM**               | `PostgreSQL` (Neon Serverless / Hetzner) + `Drizzle ORM` + pilote `postgres` (`postgres.js`)                                                      |
| **Authentification**                    | `Better-Auth` (adaptateur Drizzle + plugin `bearer()` pour Expo + cookies HTTP-only pour Next.js)                                                 |
| **Web (`apps/web`)**                    | `Next.js` (App Router) + `Tailwind CSS v4` + `Radix UI` (paquet unifié `radix-ui`)                                                                |
| **Mobile (`apps/mobile`)**              | `Expo` (SDK 58) + `Expo Router` + `NativeWind v4` + `RN Reusables` (`@rn-primitives/*`) + `EAS Build / Submit` (Android APK & iOS **TestFlight**) |
| **Domaine partagé (`packages/shared`)** | `Zod`, taux fixe `1 € = 655,957 FCFA`, machine à 10 états de commande, schémas catalogue & devis                                                  |
| **Tests**                               | `Vitest` (unitaires/intégration) + `Playwright` (E2E avec profil Android 360 px)                                                                  |

## Démarrage rapide

```bash
cp .env.example .env
pnpm install

# Vérification complète du monorepo
pnpm lint        # Biome check (TS, TSX, CSS Tailwind)
pnpm typecheck   # tsc --noEmit sur tous les paquets
pnpm test        # Vitest sur shared, api, web, mobile
pnpm build       # Build Turborepo (shared, api, web, mobile)
pnpm test:e2e    # Playwright (profil Android 360 px + Desktop)

# Builds mobiles EAS (Android APK & iOS TestFlight)
pnpm --filter @lambano/mobile eas:preview:android
pnpm --filter @lambano/mobile eas:testflight
```

## Documentation (`docs/`)

Tous les documents de spécification sont disponibles en français au format Markdown dans [`docs/`](docs/), et les fichiers originaux (PDF, DOCX, PNG) sont conservés dans [`docs/originals/`](docs/originals/).

| Document                                                                   | Rôle                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [docs/MVP_SCOPE.md](docs/MVP_SCOPE.md)                                     | **Source de vérité du périmètre MVP** (tranche les divergences entre documents ; définit la synchronisation de produits marketplaces E1–E10 + le collage de lien C3)                                                            |
| [docs/database-schema.md](docs/database-schema.md)                         | **Architecture & Diagramme de base de données** (présentation d'équipe avec diagrammes Mermaid ER complets des 19 tables du MVP + extensibilité Phases 2/3)                                                                     |
| [docs/roadmap-90-days-finops.md](docs/roadmap-90-days-finops.md)           | Pile technique, architecture de synchro multi-clients, jalons à 90 jours, matrices de choix (Catalogue & PSP), budget FinOps, déclencheurs de migration Hetzner/AWS                                                             |
| [docs/designer-brief.md](docs/designer-brief.md)                           | Brief designer UI/UX : écrans C1–C15, A1–A8, O1, les 10 statuts de commande, contraintes mobile-first 360 px et identité visuelle                                                                                               |
| [docs/wireframes-mvp.md](docs/wireframes-mvp.md)                           | Guide de lecture des wireframes du MVP et règles d'affichage des prix et couleurs                                                                                                                                               |
| [docs/business-model-2026.md](docs/business-model-2026.md)                 | Tarifs (Solvia / Samba Transit), paliers de commission, taux fixe EUR/FCFA (`655,957`), flux de paiement et règles de gestion des risques                                                                                       |
| [docs/lambano-voyageur-wireframes.md](docs/lambano-voyageur-wireframes.md) | Wireframes d'une phase ultérieure (V1–V10, C5b, A11–A13) pour l'achat de kilos de voyageurs                                                                                                                                     |
| [docs/cahier-des-charges-v1.md](docs/cahier-des-charges-v1.md)             | Spécification initiale v1.0 orientée B2B — remplacée pour le périmètre MVP, conservée comme référence pour les permissions (§4), documents (§13), modèle de données (§15), sécurité/RGPD (§18) et règles de développement (§27) |
| [docs/PROJECT_SETUP.md](docs/PROJECT_SETUP.md)                             | Configuration de GitHub Projects, champs personnalisés, vues, workflows et feuille de route sur 6 sprints                                                                                                                       |
