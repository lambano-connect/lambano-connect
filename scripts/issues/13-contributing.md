## Contexte

Deux développeurs à temps partiel plus le PM : les conventions doivent être courtes, claires et écrites.

## Tâches

- [ ] `CONTRIBUTING.md` (en français) : nommage des branches (`feat/C6-psp-adapter`, `fix/...`, `chore/...`), squash merge, `Closes #N`, modèle de PR, Definition of Done
- [ ] Règles d'équipe issues du cahier des charges : aucune règle commerciale codée en dur (tarifs, commissions, statuts, catégories sont configurables), permissions vérifiées côté serveur, changements de statut historisés, actions sensibles tracées dans `audit_log`
- [ ] Langues : documentation, tickets, PR et interface utilisateur en français (tutoiement dans l'UI) ; identifiants de code en anglais
- [ ] Dossier `docs/adr/` avec modèle + index (premiers ADR : choix de l'ORM, mode d'authentification)
- [ ] `.env.example` pour chaque application, aucun secret réel commité
- [ ] Lien vers `docs/PROJECT_SETUP.md` et `docs/MVP_SCOPE.md`

## Critères d'acceptation

- [ ] Un nouveau développeur peut cloner le dépôt et lancer les trois applications en suivant uniquement la documentation

## Sources

- [PROJECT_SETUP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/PROJECT_SETUP.md) §5 conventions
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §27 règles pour l'équipe de développement
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 langue et ton
