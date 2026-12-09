# Lambano Connect

Monorepo du MVP (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`). La planification et le suivi se font dans le projet GitHub **Lambano Connect - MVP**.

- **Guide de contribution & conventions** : [CONTRIBUTING.md](CONTRIBUTING.md)
- **Périmètre MVP (source de vérité)** : [docs/MVP_SCOPE.md](docs/MVP_SCOPE.md)
- **Organisation du travail** (projet GitHub, sprints, conventions) : [docs/PROJECT_SETUP.md](docs/PROJECT_SETUP.md)
- **Architecture & Diagramme de base de données** : [docs/database-schema.md](docs/database-schema.md)
- **Décisions d'architecture (ADR)** : [docs/adr/README.md](docs/adr/README.md) ([ADR 0001 — Stack technique & ORM](docs/adr/0001-stack-technique-et-orm.md), [ADR 0002 — Architecture AI-Ready & MCP](docs/adr/0002-architecture-ia-chat-ui-et-mcp.md))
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

### Pourquoi `pnpm` + `Turborepo` ?

- **`pnpm` (v10)** : gestion stricte des espaces de travail (`apps/*`, `packages/*`), `node-linker=hoisted` dans `.npmrc` pour une résolution immédiate avec Metro/Expo, et `pnpm.overrides` verrouillant une version unique de `react` (`19.3.1`) entre Next.js et Expo.
- **`Turborepo`** : orchestration des pipelines `lint`, `typecheck`, `test` et `build` avec dépendance amont automatique (`"dependsOn": ["^build"]`) garantissant que `@lambano/shared` est compilé avant les applications et mis en cache.

## Démarrage rapide

### 1. Prérequis

- **Node.js** `>= 22.0.0`
- **pnpm** `>= 10.0.0` (`corepack enable`)
- **Docker** (pour PostgreSQL 16 et Redis 7 en local)
- **Expo Go** / émulateur Android ou simulateur iOS pour l'application mobile

### 2. Cloner et installer les dépendances

```bash
git clone https://github.com/lambano-connect/lambano-connect.git
cd lambano-connect
pnpm install
```

### 3. Configurer les variables d'environnement

Copier le modèle racine ainsi que celui de chaque application (aucun secret réel n'est versionné) :

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

> **Note (`apps/api`) :** NestJS charge automatiquement `apps/api/.env` via `@nestjs/config` lorsque l'API est lancée depuis le workspace (et utilise le `.env` racine en repli). Les commandes Drizzle restent à lancer avec les variables d'environnement exportées.

### MCP pour les outils de développement

Le fichier `.mcp.json` à la racine configure les serveurs MCP partagés du projet, notamment
Next.js DevTools et Playwright. Claude Code et Copilot dans VS Code peuvent lire ce fichier
de workspace ; dans VS Code, activez `chat.mcp.workspaceRootConfig.enabled` si l'option
workspace `.mcp.json` n'est pas proposée dans les personnalisations MCP.

Les serveurs Node.js démarrent avec `npx` au premier usage ; le serveur `fetch` nécessite
`uvx` (fourni par `uv`). Il faut donc Node.js avec `npx`, ainsi que `uv` avec `uvx`.
Next.js DevTools nécessite le serveur de développement Next.js lancé ; Playwright démarre
son navigateur en mode headless. Pour vérifier leur connexion, redémarrez ou rechargez la
configuration MCP dans votre client et demandez à l'agent de lister les routes Next ou
d'ouvrir une page locale avec Playwright. La configuration ne partage aucun identifiant
personnel ni état de navigateur.

### 4. Démarrer PostgreSQL & Redis en local

```bash
docker run -d --name lambano-postgres \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=lambano \
  -p 5432:5432 postgres:16-alpine

docker run -d --name lambano-redis -p 6379:6379 redis:7-alpine
```

Appliquer ensuite les migrations Drizzle (une fois générées dans `apps/api/drizzle/`). Elles initialisent aussi, sans écraser les tarifs existants, la route FR → GA par défaut, ses règles et les paliers de commission :

```bash
set -a && source apps/api/.env && set +a
pnpm db:migrate
```

### 5. Lancer les trois applications

**Option A — Tout lancer via Turborepo :**

```bash
pnpm --filter @lambano/shared build
pnpm dev
```

**Option B — Lancer chaque application séparément (3 terminaux) :**

```bash
# Terminal 1 : API NestJS (http://localhost:4000/health)
pnpm --filter @lambano/api dev

# Terminal 2 : Web Next.js (http://localhost:3000)
pnpm --filter @lambano/web dev

# Terminal 3 : Mobile Expo (Metro bundler)
pnpm --filter @lambano/mobile dev
```

### 6. Vérifications et builds

```bash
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

Voir aussi [CONTRIBUTING.md](CONTRIBUTING.md) pour la Definition of Done, le nommage des branches et les règles d'ingénierie.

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
