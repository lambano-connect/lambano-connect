## Contexte

L'API tourne sur Vercel du Jour 1 au Jour 90, mais nous garantissons une migration en ~2 heures vers un VPS Hetzner CX32 (Coolify/Docker, ~7,50 €/mois) dès qu'un déclencheur est atteint : tâches de synchro catalogue dépassant le timeout Vercel de 10–60 s, besoin de WebSockets/workers cron persistants, ou facture Vercel approchant 40 €/mois.

## Tâches

- [ ] `Dockerfile` multi-stage pour `apps/api` (dépendances de prod uniquement, utilisateur non-root)
- [ ] `docker-compose.prod.yml` à la racine du dépôt : `api` + `redis:7`
- [ ] Configuration exclusivement par variables d'environnement : chaîne de connexion Postgres standard, URL Redis (adaptateur `ioredis` / Upstash), endpoint S3 pour R2
- [ ] Guide court `docs/deploy-hetzner.md` : `docker compose up -d` + bascule de l'enregistrement DNS `api.<domaine>` dans Cloudflare

## Critères d'acceptation

- [ ] `docker compose -f docker-compose.prod.yml up` sert `/health` en local face à une branche Neon
- [ ] Aucune API spécifique au runtime propriétaire Vercel dans le code de `apps/api`

## Notes

Conserver les médias sur Cloudflare R2 même après la migration (zéro frais de sortie, plus rapide pour la 3G au Gabon).

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §5 stratégie d'évolution cloud et migration en 2 heures
