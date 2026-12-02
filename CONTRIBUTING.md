# Guide de contribution — Lambano Connect

Bienvenue sur le dépôt **Lambano Connect**. Ce document rassemble nos conventions de développement pour garder un rythme fluide entre l'équipe produit, le backend, le web et le mobile.

---

## 1. Prérequis et démarrage rapide

- **Node.js** `>= 22.0.0`
- **pnpm** `>= 10.0.0` (activé via `corepack enable`)
- **Docker** (PostgreSQL 16 + Redis 7 en local)
- **Outils du monorepo** : `Turborepo` et `Biome` (`@biomejs/biome`)

Pour l'installation pas à pas des trois applications (`apps/api`, `apps/web`, `apps/mobile`), suis le guide dans [README.md](README.md#démarrage-rapide).

---

## 2. Flux Git, branches et Pull Requests

La branche `main` est la branche de référence déployable. Aucun push direct ou `force push` n'est autorisé.

### Nommage des branches

Chaque branche est créée depuis `main` à jour en suivant ces préfixes :

- `feat/<écran-ou-scope>-<description>` — nouvelle fonctionnalité (ex. `feat/C6-psp-adapter`, `feat/shared-domain-contracts`)
- `fix/<scope>-<description>` — correction de bug (ex. `fix/C5-quote-expiry`)
- `chore/<scope>-<description>` — outillage, configuration, documentation, refactoring technique (ex. `chore/contributing-adr-env`)

### Pull Requests et fusion

- **Modèle de PR obligatoire** : [`.github/pull_request_template.md`](.github/pull_request_template.md).
- **Liaison au ticket** :
  - Utiliser `Closes #<N>` dans la section _Quoi & pourquoi_ lorsque tous les critères du ticket sont livrés.
  - Utiliser `Refs #<N>` si une validation externe (appareil physique, clé fournisseur, etc.) reste ouverte.
- **Stratégie de fusion** : **Squash merge uniquement** (`main` conserve un historique linéaire propre) avec suppression automatique de la branche après fusion.
- **Vérifications avant ouverture de PR** :

  ```bash
  pnpm lint
  pnpm typecheck
  pnpm test
  pnpm build
  ```

  Pour les évolutions d'interface Web ou Mobile, exécuter également `pnpm test:e2e` et joindre des captures d'écran à **360 px** de largeur.

---

## 3. Definition of Done (DoD)

Une tâche ou une PR est considérée comme terminée lorsque :

1. Tous les critères d'acceptation du ticket GitHub lié sont remplis et vérifiés.
2. `pnpm lint`, `pnpm typecheck`, `pnpm test` et `pnpm build` passent sans erreur ni avertissement bloquant.
3. Les contrats partagés (`packages/shared`) sont mis à jour dès qu'un statut, un schéma Zod, un format monétaire ou un type d'API évolue, sans duplication dans `apps/*`.
4. Aucun secret réel n'est commité ; `.env.example` (à la racine et dans les apps concernées) est mis à jour si une nouvelle variable est introduite.
5. Les changements d'interface client sont vérifiés en largeur mobile **360 px** avec captures d'écran ou enregistrement joints à la PR.
6. La documentation et les [ADR](docs/adr/README.md) sont mis à jour si une décision d'architecture change.

---

## 4. Règles d'ingénierie et règles métier (Cahier des charges §27)

1. **Aucune règle commerciale codée en dur** : les tarifs (`tariff_route`, `tariff_rule`), paliers de commission (`commission_tier`), statuts, catégories et paramètres métier restent configurables en base de données et dans les services dédiés — jamais figés dans le code UI ou `packages/shared`.
2. **Base de données unifiée** : _Shop_, _Send_, _Suivi_, _Logistique_ et le futur module _Business_ partagent une unique base PostgreSQL ([`apps/api/src/db/schema.ts`](apps/api/src/db/schema.ts)). Ne jamais créer de bases indépendantes par service.
3. **Permissions vérifiées côté serveur** : toute route API protégée contrôle l'authentification et le rôle (`client`, `operator_fr`, `operator_ga`, `admin`) côté serveur via les Guards NestJS. Un masquage côté client ne remplace jamais une vérification serveur.
4. **Traçabilité et historisation obligatoires** :
   - Chaque changement de statut d'une commande est historisé dans `order_status_history`.
   - Chaque modification de tarif est historisée dans `tariff_history`.
   - Toute action sensible (connexion, changement de rôle, réinitialisation de mot de passe, validation de devis ou de paiement, ouverture/résolution de litige) est journalisée dans `audit_log`.
5. **Frontières modulaires strictes (`apps/api/src/*`)** : chaque module NestJS (`auth`, `catalog`, `pricing`, `orders`, `payments`, `logistics`, `notifications`, `admin`, `uploads`) expose uniquement son API publique afin de préserver la capacité d'extraction vers Docker / Hetzner.
6. **Règle d'or IA** : l'IA assiste (extraction de lien, recherche catalogue, pré-devis déterministe), mais ne fixe jamais de prix librement et n'exécute jamais d'achat ni de paiement sans validation humaine ([ADR 0002](docs/adr/0002-architecture-ia-chat-ui-et-mcp.md)).

---

## 5. Conventions de langues et de ton

- **Français obligatoire** pour : la documentation (`README.md`, `CONTRIBUTING.md`, `docs/`), les tickets GitHub, les titres/descriptions de PR et l'interface utilisateur V1.
- **Tutoiement chaleureux et direct** dans l'interface client ([`docs/designer-brief.md`](docs/designer-brief.md) §3) : privilégier des phrases courtes, claires et rassurantes (ex. _« Tu recevras ton devis sous 48 h »_, _« Parler à Lambano sur WhatsApp »_).
- **Anglais obligatoire** pour tous les identifiants techniques : noms de fichiers, classes, fonctions, variables, schémas Zod, routes REST, tables et colonnes SQL.

---

## 6. Variables d'environnement et secrets

- Ne jamais commiter `.env`, `.env.local` ou de clés réelles (tokens R2, secrets Better-Auth, clés PSP, chaînes de connexion production).
- Maintenir synchronisés le modèle racine [`.env.example`](.env.example) et les modèles dédiés par application :
  - [`apps/api/.env.example`](apps/api/.env.example)
  - [`apps/web/.env.example`](apps/web/.env.example)
  - [`apps/mobile/.env.example`](apps/mobile/.env.example)

---

## 7. Documents de référence

- [Organisation du projet, sprints et workflow GitHub (`docs/PROJECT_SETUP.md`)](docs/PROJECT_SETUP.md)
- [Périmètre MVP — Source de vérité (`docs/MVP_SCOPE.md`)](docs/MVP_SCOPE.md)
- [Index des Architecture Decision Records (`docs/adr/README.md`)](docs/adr/README.md)
- [Schéma de base de données et diagramme ER (`docs/database-schema.md`)](docs/database-schema.md)
- [Brief designer UI/UX (`docs/designer-brief.md`)](docs/designer-brief.md)
- [Cahier des charges v1 — Règles transverses §27 (`docs/cahier-des-charges-v1.md`)](docs/cahier-des-charges-v1.md)
