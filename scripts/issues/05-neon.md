## Contexte

Neon Serverless Postgres (offre gratuite : 0,5 Go, 190 h de calcul) avec une branche par PR GitHub. Le catalogue synchronisé utilisera la recherche plein texte `tsvector` au Sprint 2 : garder les extensions Postgres et l'ORM compatibles.

## Tâches

- [ ] Projet Neon avec branches `main` (prod) et `staging` ; intégration GitHub créant/supprimant une branche par PR
- [ ] Drizzle ORM + pilote `postgres` (`postgres.js`) retenus et documentés dans `docs/adr/0001-stack-technique-et-orm.md` (critères : démarrages à froid serverless, migrations en CI, adaptateur Better-Auth)
- [ ] Première migration : tables Better-Auth + `audit_log` (acteur, action, type/id d'entité, avant/après, horodatage)
- [ ] Conventions inscrites dans l'ADR : identifiants uniques et stables pour les objets métier, montants monétaires en entiers (unités mineures) + code devise, horodatages UTC, historisation des changements de statut

## Critères d'acceptation

- [ ] `migrate` s'exécute en CI sur la branche de la PR et est idempotent
- [ ] Chaque PR reçoit sa propre branche de base de données, supprimée à la fermeture de la PR
- [ ] ADR fusionné

## Notes

Les tables métier (tarifs, catalogue, devis, commandes) viendront avec leurs stories respectives, pas dans ce ticket.

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 couche données, §4 ligne 5 (Neon)
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §15 modèle de données, §27 règles (IDs stables, historique de statuts, audit)
