## Contexte

`apps/web` (Next.js) et `apps/api` (NestJS en fonctions serverless) sont déployés sur Vercel avec CI/CD sans configuration et un environnement de prévisualisation (preview) par PR.

## Tâches

- [ ] Deux projets Vercel avec répertoires racines `apps/web` et `apps/api` ; ignorer les builds quand l'application n'est pas impactée (`turbo-ignore`)
- [ ] Trois environnements : développement, preview/staging, production ; variables d'environnement documentées dans `.env.example`
- [ ] Les déploiements de preview pointent vers la branche Neon de la PR
- [ ] Les previews web appellent la preview API correspondante (et non la production)

## Critères d'acceptation

- [ ] L'ouverture d'une PR publie les URL de preview web et API
- [ ] `/health` sur la preview API répond OK et indique la branche de base de données utilisée
- [ ] La production est déployée uniquement depuis `main`

## Notes

L'offre Hobby suffit pendant l'échafaudage, mais **Hobby interdit un usage commercial** : prévoir le passage à Vercel Pro (~18,50 €/mois) avant le pilote (Mois 3). Surveiller les délais d'exécution des fonctions (10–60 s).

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 pile technique, §4 ligne 3 (Vercel), §5 déclencheurs de migration
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §16 environnements distincts dev/staging/prod
