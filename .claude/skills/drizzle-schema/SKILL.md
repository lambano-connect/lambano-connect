---
name: drizzle-schema
description: Inspect, design, and migrate PostgreSQL database tables using Drizzle ORM conforming to the 19-table schema and indexes in docs/database-schema.md.
---

# Drizzle ORM Schema & Migration Guide

**Goal:** Maintain database schema integrity across the 19 MVP tables in `apps/api/src/db/schema.ts` matching `docs/database-schema.md`.

## Architectural Guidelines

1. **Monetary Values**:
   - Always store monetary amounts in integer cents (`integer("..._eur_cents")`) or integer FCFA (`integer("..._fcfa")`). Never use floating-point numbers.
2. **Order Status Machine**:
   - Canonical status column (`status`) must strictly adhere to `ORDER_STATUSES` from `@lambano/shared` (10 sequential states):
     1. `REQUEST_RECEIVED` (Demande reçue)
     2. `QUOTE_READY` (Devis prêt)
     3. `PAYMENT_VERIFICATION` (Paiement en cours de vérification)
     4. `ORDER_CONFIRMED` (Commande confirmée)
     5. `RECEIVED_IN_FRANCE` (Reçue en France)
     6. `IN_TRANSIT` (En transit)
     7. `ARRIVED_IN_GABON` (Arrivée au Gabon)
     8. `AVAILABLE` (Disponible au point relais)
     9. `OUT_FOR_DELIVERY` (Livraison en cours)
     10. `DELIVERED` (Livrée)
   - Exceptional/branching statuses (`parallel_status` column) must adhere to `PARALLEL_ORDER_STATUSES`:
     - `WEIGHT_TOPUP_REQUESTED` (Complément de paiement demandé suite à écart de poids > 10 %)
     - `DISPUTE_OPEN` (Litige ouvert en cours de qualification)
     - `CANCELLED` (Annulée)
     - `REFUNDED` (Remboursée)
   - State transitions must be validated using `canTransitionOrderStatus(from, to, role)` from `@lambano/shared/src/statuses.ts`.
3. **Order Number Format**:
   - Format must match `LAM-YYYY-NNNN` (e.g. `LAM-2026-0001`).
4. **Timestamps**:
   - Use `timestamp("created_at", { withTimezone: true }).notNull().defaultNow()`.

## Migration Commands

- Generate migration SQL from schema changes:

  ```bash
  pnpm db:generate
  ```

- Apply pending migrations to the configured database:

  ```bash
  pnpm db:migrate
  ```

- Inspect schema: Use the `postgres` MCP server or view `apps/api/src/db/schema.ts`.
