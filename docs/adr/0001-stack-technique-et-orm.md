# ADR 0001 — Pile technique et choix d'architecture du monorepo

- **Statut :** Accepté
- **Date :** Novembre 2026
- **Décideurs :** Équipe technique Lambano Connect

## Contexte

Nous devons livrer le MVP de Lambano Connect (Shop avec synchronisation de catalogues partenaires E1–E10 + collage de lien C3, Send C4, Suivi 10 états C8–C9, vue opérateur O1 et back-office A1–A8) en 90 jours avec un plafond FinOps de 100 à 150 €/mois et une capacité de migration en 2 heures de Vercel/Neon/Upstash vers un VPS Docker Hetzner.

## Décisions retenues

1. **Gestionnaire de paquets & Monorepo : `pnpm` (v10) + `Turborepo`**
   - Espaces de travail (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`).
   - Version unique de React (`19.3.1`) imposée via `pnpm.overrides` et `node-linker=hoisted` pour garantir une résolution immédiate avec Metro/Expo.

2. **Qualité de code (Linter & Formateur) : `Biome` (`@biomejs/biome`)**
   - Remplace ESLint + Prettier par un binaire unique ultra-rapide, avec support des décorateurs TypeScript (`unsafeParameterDecoratorsEnabled`) pour NestJS.

3. **Serveur API : `NestJS v12.5+` avec `@nestjs/platform-node` (`NodeAdapter`)**
   - Utilise l'adaptateur `NodeAdapter` qui s'exécute directement sur `node:http` (le plus rapide des adaptateurs NestJS, recommandé à partir de Nest v12.3 et par défaut en v13) tout en conservant les utilitaires compatibles Express.
   - Architecture en monolithe modulaire (`auth`, `catalog`, `pricing`, `orders`, `payments`, `logistics`, `notifications`, `admin`).

4. **Base de données & ORM : PostgreSQL (Neon) + `Drizzle ORM` + pilote `postgres` (`postgres.js`)**
   - Démarrage à froid quasi nul en environnement serverless (contrairement au moteur binaire de Prisma).
   - Connexion standard via `postgres` (`prepare: false` pour la compatibilité PgBouncer de Neon), fonctionnant à l'identique sur Vercel et sur un conteneur PostgreSQL/Hetzner sans verrouillage propriétaire.

5. **Authentification : `Better-Auth` (auto-hébergé dans l'API + adaptateur Drizzle)**
   - Table de sessions unifiée dans PostgreSQL.
   - Cookies HTTP-only pour l'application web Next.js et plugin `bearer()` pour l'application mobile Expo (`SecureStore`).
   - 0 €/MAU quel que soit le nombre d'utilisateurs.

6. **Web & UI Desktop/Mobile-First : `Next.js` (App Router) + `Tailwind CSS v4` + `Radix UI` (paquet unifié `radix-ui`)**
   - Rendu serveur (SSR) pour le catalogue synchronisé (E1–E10) sur connexions 3G lentes au Gabon.
   - Composants accessibles construits sur le paquet officiel unifié `radix-ui` et les jetons de marque partagés (`#F2186E`, `#A00F48`).

7. **Application Mobile (Client & Opérateur O1) : `Expo` + `Expo Router` + `NativeWind v4` + `RN Reusables` (`@rn-primitives/*`) + `TestFlight`**
   - Cibles de distribution dès le MVP : smartphones Android 360 px (APK EAS / Google Play) et iOS via **TestFlight** (`eas build` + `eas submit` configurés dans `apps/mobile/eas.json`).
   - Même patron d'architecture de composants (`cva` + `clsx` + `tailwind-merge` + `Slot`) entre le Web (Radix UI) et le Mobile (`@rn-primitives`).

8. **Tests : `Vitest` (unitaires/intégration) + `Playwright` (E2E avec profil Android 360 px)**
   - Exécution rapide en TypeScript natif pour les tests unitaires via `turbo run test` et tests de bout en bout via Playwright.
