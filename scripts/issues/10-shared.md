## Context
Single source of truth for statuses, money and validation used by the API, web and mobile. Statuses and prices must never be hard-coded in screens.

## Tasks
**Order status** (10 main states, client label / internal label):
1. Demande reçue / Demande reçue
2. Devis prêt / Devis envoyé
3. Paiement en cours de vérification / Devis accepté, paiement en attente de confirmation
4. Commande confirmée / Payée, achat effectué
5. Reçue en France / Réceptionnée en France, poids contrôlé
6. En transit / Expédiée
7. Arrivée au Gabon / Arrivée au Gabon
8. Disponible / Disponible au point relais ou en rendez-vous
9. Livraison en cours / Livraison en cours
10. Livrée / Livrée

- [ ] Parallel states: Complément de paiement demandé (weight gap), Litige ouvert, Annulée, Remboursée
- [ ] Allowed-transitions map + `canTransition(from, to, role)` helper
- [ ] Quote status (separate): pending admin validation (A4), sent, accepted, expired (48 h), refused
- [ ] Money: integer minor units; fixed rate **1 € = 655,957 FCFA**; documented rounding; formatters `12 500 FCFA` and `19,06 €` (fr-FR, narrow no-break space)
- [ ] Order number format `LAM-YYYY-NNNN` (e.g. LAM-2026-0001)
- [ ] Zod schemas: Shop request (C3: link or free description, quantity, size, colour, note, reception mode), Send request (C4: category standard/electrical/bulky/document, estimated weight, value, contents, recipient, reception mode)
- [ ] Catalog schemas: `CatalogProduct` (source marketplace, external ID, URL, title, images, merchant price + currency, variants, estimated weight, category, last synced at) and `Cart`/`CartItem` (catalog product or pasted link, variant, quantity) shared by web and mobile
- [ ] Reception mode enum: relay point, meeting with a courier (Libreville), home delivery. Prices come from configurable tariffs, not from shared code

## Acceptance criteria
- [ ] Unit tests: `12 500 FCFA` -> `19,06 €` (brief example) and back within the documented rounding; formatter output matches the brief exactly
- [ ] Invalid transition (e.g. Demande reçue -> Livrée) rejected by the helper
- [ ] Shared package imported by api, web and mobile with no duplicated enums

## Sources
- [MVP scope](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) catalog sync, cart
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 currency format, §5 C3/C4/C9, §7 statuses
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §6 fixed rate, §8 customer journey
- [Cahier des charges v1 (legacy)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §22 centralised statuses, §27 no hard-coded rules
