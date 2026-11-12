## Contexte

Neon Serverless Postgres (offre gratuite : 0,5 Go, 190 h de calcul) avec une branche par PR GitHub. Le schéma complet du MVP (19 tables) est défini dans [`apps/api/src/db/schema.ts`](https://github.com/lambano-connect/lambano-connect/blob/main/apps/api/src/db/schema.ts) et illustré dans [`docs/database-schema.md`](https://github.com/lambano-connect/lambano-connect/blob/main/docs/database-schema.md). Le catalogue synchronisé utilisera la recherche plein texte `tsvector` au Sprint 2 : garder les extensions Postgres et l'ORM compatibles.

## Tâches

- [ ] Projet Neon avec branches `main` (prod) et `staging` ; intégration GitHub créant/supprimant une branche par PR
- [x] Drizzle ORM + pilote `postgres` (`postgres.js`) retenus et documentés dans [`docs/adr/0001-stack-technique-et-orm.md`](https://github.com/lambano-connect/lambano-connect/blob/main/docs/adr/0001-stack-technique-et-orm.md)
- [x] Schéma Drizzle initialisé dans `apps/api/src/db/schema.ts` + diagramme complet d'équipe dans [`docs/database-schema.md`](https://github.com/lambano-connect/lambano-connect/blob/main/docs/database-schema.md)
- [ ] Générer et appliquer la première migration SQL (`pnpm db:generate` + `pnpm db:migrate`) sur la branche Neon
- [ ] Conventions respectées : identifiants uniques et stables pour les objets métier, montants monétaires en entiers (unités mineures : centimes EUR et FCFA entiers), horodatages UTC, historisation des changements de statut (`order_status_history`) et des tarifs (`tariff_history`)

## Critères d'acceptation

- [ ] `pnpm db:migrate` s'exécute en CI sur la branche de la PR et est idempotent
- [ ] Chaque PR reçoit sa propre branche de base de données, supprimée à la fermeture de la PR
- [ ] Le diagramme [`docs/database-schema.md`](https://github.com/lambano-connect/lambano-connect/blob/main/docs/database-schema.md) est validé en revue d'équipe

## Sources

- [Schéma & Diagramme de base de données](https://github.com/lambano-connect/lambano-connect/blob/main/docs/database-schema.md) vue d'ensemble & 6 domaines
- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 couche données, §4 ligne 5 (Neon)
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §15 modèle de données, §27 règles (IDs stables, historique de statuts, audit)
