# Conception du Job de Synchronisation Catalogue (`CatalogProvider`)

> **Statut Sprint 2 (Ticket #11) :** Documentation d'architecture et interfaces TypeScript uniquement (`apps/api/src/catalog/catalog-sync.types.ts`). Le câblage runtime QStash / Cron sera activé après la décision PO sur le fournisseur catalogue (#14).

---

## 1. Contexte & Objectifs

Lambano Connect alimente :

- **La vitrine synchronisée (`E1–E4`)** à partir de marketplaces partenaires (`SHEIN`, `ZARA`, `AMAZON`, `TIKTOK_SHOP`, `ASOS`) stockées localement dans la table Postgres `catalog_product`.
- **Le remplissage automatique par lien (`C3` / `parseUrl`)** permettant aux clients de coller l'URL d'un produit hors catalogue.
- **La revérification pré-achat (`getProduct`)** avant qu'un opérateur ne valide l'achat réel auprès du marchand.

Contraintes d'architecture & FinOps (`docs/MVP_SCOPE.md`, `docs/roadmap-90-days-finops.md`) :

1. **Budget serverless Vercel :** respecter strictement la fenêtre d'exécution Vercel (10 s sur Hobby, 60 s sur Pro).
2. **Maîtrise des coûts API fournisseurs :** réduire d'au moins **80 %** les appels externes grâce au cache **Upstash Redis (TTL 24 h = 86 400 s)** et à la synchronisation incrémentale en base Postgres.
3. **Séparation stricte des prix :** `merchant_price_eur_cents` est purement indicatif ; le prix client final est toujours calculé côté serveur par le moteur de tarification configurable (`A6`), jamais par l'adaptateur catalogue ni par l'IA.

---

## 2. Contrats TypeScript (`catalog-sync.types.ts`)

Les interfaces définies dans `apps/api/src/catalog/catalog-sync.types.ts` isolent l'orchestration du stockage :

- `CatalogSyncTarget` : `{ marketplace, categorySlug, parcelCategory? }`
- `CatalogSyncBatchRequest` : `{ target, cursor, batchSize, syncRunId, syncStartedAtIso, maxDurationMs }`
- `CatalogSyncBatchResult` : `{ syncRunId, marketplace, categorySlug, processedCount, upsertedCount, markedUnavailableCount, nextCursor, hasMore, durationMs }`
- `CatalogSyncRepository` :
  - `upsertProductsBatch(products, syncStartedAt)`
  - `markDisappearedUnavailable({ marketplace, categorySlug, syncStartedAt })`
- `CatalogSyncJob` : `runBatch(request)`

---

## 3. Orchestration par petits lots (QStash / Cron Vercel)

Pour éviter tout dépassement de timeout Vercel lors de la synchronisation d'une catégorie complète :

```text
Vercel Cron (1x / 24h)
   │
   ▼  Publie 1 message par (marketplace, categorySlug)
Upstash QStash
   │
   ▼  POST /internal/catalog/sync-batch  (batchSize = 20..25, maxDurationMs = 7500)
CatalogSyncJob.runBatch(request)
   ├── 1. Appel CatalogProvider.listCategory(marketplace, categorySlug, cursor)
   ├── 2. Upsert idempotent en base (upsertProductsBatch)
   ├── 3a. Si hasMore === true && nextCursor !== null :
   │       -> Enfile le lot suivant dans QStash avec le MÊME syncRunId et syncStartedAtIso
   └── 3b. Si hasMore === false :
           -> Appelle markDisappearedUnavailable({ marketplace, categorySlug, syncStartedAt })
```

### Garde-fous temporels et résilience

- **Taille de lot bornée :** `batchSize` entre `20` et `25` produits par requête HTTP afin de maintenir la latence d'un lot sous `2–4 s` (marge de sécurité par rapport au budget `maxDurationMs <= 7 500 ms` sur Vercel Hobby 10 s).
- **Idempotence & reprises QStash :** en cas de retry QStash sur timeout réseau, le même `(cursor, syncStartedAtIso)` peut être rejoué sans créer de doublons grâce à l'upsert sur `(marketplace, external_id)`.
- **Signatures QStash :** l'endpoint interne vérifiera les en-têtes `Upstash-Signature` (clé courante + clé suivante).

---

## 4. Upsert idempotent par `(marketplace, external_id)`

La table `catalog_product` (`apps/api/src/db/schema.ts`) possède déjà l'index unique composite :

- `catalog_product_marketplace_ext_idx` sur `(marketplace, external_id)`.

Stratégie SQL Drizzle :

1. Normalisation côté adaptateur : les champs propriétaires du fournisseur (`vendorSku`, codes internes, devises brutes) restent encapsulés dans l'adaptateur qui expose uniquement un `CatalogProduct` validé par Zod (`merchantPriceEurCents` entier positif).
2. `INSERT INTO catalog_product (...) VALUES (...) ON CONFLICT (marketplace, external_id) DO UPDATE SET` :
   - met à jour `source_url`, `title`, `category_slug`, `parcel_category`, `images`, `merchant_price_eur_cents`, `estimated_weight_grams`, `sizes`, `colors`, `available`, `last_synced_at = syncStartedAt`.
   - **préserve `catalog_product.id`** (clé primaire UUID existante) afin de ne jamais casser les références `cart_item.catalog_product_id` ou `order_item.catalog_product_id`.

---

## 5. Marquage des produits disparus (`available = false`)

Un produit absent du flux fournisseur lors d'un cycle complet ne doit **jamais** être supprimé par `DELETE` :

- Les tables `cart_item` et `order_item` référencent `catalog_product.id` (`ON DELETE SET NULL`). Supprimer des lignes effacerait l'historique ou casserait la navigation client sur les paniers en cours.
- À la place, chaque exécution conserve un horodatage unique `syncStartedAt` propagé de lot en lot.
- Une fois la dernière page traitée (`hasMore === false` et `nextCursor === null`), le job exécute :

```sql
UPDATE catalog_product
SET available = false
WHERE marketplace = $1
  AND category_slug = $2
  AND available = true
  AND last_synced_at < $3; -- syncStartedAt
```

Condition de sécurité : ce balayage n'est exécuté **que** si tous les lots précédents de la catégorie ont réussi (`hasMore === false`), évitant ainsi de désactiver tout un catalogue en cas d'erreur transitoire du fournisseur à mi-parcours.

---

## 6. Stratégie de cache Upstash Redis (TTL 24 h = 86 400 s)

Implémentée dès maintenant dans `apps/api/src/catalog/catalog-cache.store.ts` et `catalog.service.ts` :

- **Clés versionnées :**
  - Catégorie paginée : `lambano:catalog:v1:<provider>:cat:<marketplace>:<category>:<cursor|first>`
  - Fiche produit : `lambano:catalog:v1:<provider>:prod:<marketplace>:<externalId>`
  - Parsing d'URL (`C3`) : `lambano:catalog:v1:<provider>:url:<sha256(url)>`
- **TTL :** `86 400` secondes (`CATALOG_CACHE_TTL_SECONDS`) -> un produit ou lien consulté plusieurs fois dans la journée ne consomme qu'**un seul** appel fournisseur (réduction visée : **-80 %** des appels API).
- **Résilience :** `UpstashRestCatalogCacheStore` (HTTP `/pipeline` compatible Vercel Edge/Serverless) et `RedisTcpCatalogCacheStore` (compatible Redis 7 Docker/Hetzner), avec bascule automatique sur `InMemoryCatalogCacheStore` en cas d'indisponibilité réseau du cache.
- **Revérification pré-achat :** `CatalogService.getProduct(marketplace, externalId, { bypassCache: true })` (et `GET /catalog/products/:marketplace/:externalId?fresh=true`) contourne le cache pour obtenir le prix et la disponibilité temps réel juste avant l'achat par un opérateur.

---

## 7. Déclencheur de migration vers Hetzner (Phase 2)

Conformément à `docs/roadmap-90-days-finops.md` (§5), le modèle QStash + lots Vercel reste en place tant que :

- le volume quotidien reste < 50 000 produits synchronisés ;
- la latence moyenne des fournisseurs reste < 3 s par page.

**Critères de bascule vers BullMQ + Redis 7 (VPS Hetzner) :**

1. Dépassement régulier de 50 % du quota mensuel QStash ou besoin de parallélisme multi-catégories soutenu.
2. Fournisseur imposant des appels lents (> 8 s) incompatibles avec le timeout serverless Vercel.
3. Besoin de jobs longs de recalcul/indexation plein texte (`tsvector`) en base Postgres.

Grâce à l'interface `CatalogSyncJob`, migrer de QStash vers un worker BullMQ sur Hetzner ne nécessite aucun changement dans les adaptateurs `CatalogProvider` ni dans `CatalogSyncRepository`.
