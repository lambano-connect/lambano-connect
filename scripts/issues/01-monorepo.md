## Contexte

Monorepo Turborepo validé lors de la synchro développeurs : `apps/api` (monolithe modulaire NestJS), `apps/web` (Next.js App Router), `apps/mobile` (Expo / EAS), `packages/shared`. L'API doit maintenir des frontières de domaine strictes afin que les modules puissent être extraits vers Docker/Hetzner ultérieurement.

## Tâches

- [ ] Workspaces + gestionnaire de paquets (documenter le choix dans le README), pipelines Turborepo pour `lint`, `typecheck`, `test`, `build`
- [ ] `tsconfig` de base avec références de projets ; `packages/shared` consommable par les trois applications
- [ ] Configuration partagée Biome (@biomejs/biome)
- [ ] Version unique de React entre le web et le mobile (le SDK Expo dicte la version ; épingler Next.js en conséquence)
- [ ] Squelette NestJS avec modules métier vides : `auth`, `catalog`, `pricing`, `orders`, `payments`, `logistics`, `notifications`, `admin`
- [ ] Valider que Metro/Expo résout correctement `packages/shared` dans le monorepo (Helena)

## Critères d'acceptation

- [ ] `turbo run lint typecheck test build` passe depuis un clone propre
- [ ] Un build de dev Expo sur appareil Android importe une constante depuis `packages/shared`
- [ ] Next.js et NestJS importent tous deux cette même constante depuis `packages/shared`

## Notes

Aucun import inter-modules dans `apps/api` en dehors des API publiques de chaque module.

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 pile technique, §2 structure GitHub Projects
