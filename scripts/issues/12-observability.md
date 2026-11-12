## Contexte

Offres gratuites : Sentry (5 000 erreurs/mois), PostHog (1 million d'événements/mois). Indispensables pour mesurer le pilote (objectif : au moins 30 commandes payées en 6 semaines, litiges < 5 %).

## Tâches

- [ ] Sentry intégré dans `api`, `web` et `mobile` avec tags de version (release), d'environnement et source maps
- [ ] PostHog intégré dans `web` et `mobile` ; événements de l'entonnoir : `catalog_product_viewed`, `quote_requested`, `quote_viewed`, `quote_accepted`, `payment_submitted`, `payment_confirmed`
- [ ] Aucune donnée personnelle (PII) dans les événements ou rapports d'erreur (RGPD) : uniquement l'identifiant interne utilisateur, jamais de téléphone ni d'e-mail
- [ ] Désactivé par défaut en développement local

## Critères d'acceptation

- [ ] Une erreur de test déclenchée depuis chaque application remonte dans Sentry avec le bon environnement
- [ ] L'entonnoir de conversion des devis est visible dans PostHog depuis un build de preview

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §4 ligne 11 (PostHog + Sentry)
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §15 protection des données, §16 critères de passage phase 1
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §18 RGPD
