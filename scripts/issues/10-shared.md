## Contexte

Source unique de vérité pour les statuts, les devises, le catalogue et la validation, partagée par l'API, le web et le mobile. Les statuts et les tarifs ne doivent jamais être codés en dur dans les écrans.

## Tâches

**Statuts de commande** (10 états principaux, libellé côté client / étape interne) :

1. `Demande reçue` / `Demande reçue`
2. `Devis prêt` / `Devis envoyé`
3. `Paiement en cours de vérification` / `Devis accepté, paiement en attente de confirmation`
4. `Commande confirmée` / `Payée, achat effectué`
5. `Reçue en France` / `Réceptionnée en France, poids contrôlé`
6. `En transit` / `Expédiée`
7. `Arrivée au Gabon` / `Arrivée au Gabon`
8. `Disponible` / `Disponible au point relais ou en rendez-vous`
9. `Livraison en cours` / `Livraison en cours`
10. `Livrée` / `Livrée`

- [ ] Statuts parallèles : `Complément de paiement demandé` (écart de poids), `Litige ouvert`, `Annulée`, `Remboursée`
- [ ] Table des transitions autorisées + fonction `canTransition(from, to, role)`
- [ ] Statuts de devis (distincts) : en attente de validation admin (A4), envoyé, accepté, expiré (48 h), refusé
- [ ] Monnaie : entiers en unités mineures ; taux fixe **1 € = 655,957 FCFA** ; règle d'arrondi documentée ; formateurs `12 500 FCFA` et `19,06 €` (fr-FR, espace fine insécable)
- [ ] Format du numéro de commande `LAM-YYYY-NNNN` (ex. `LAM-2026-0001`)
- [ ] Schémas du catalogue synchronisé : `CatalogProduct` (marketplace source, ID externe, URL, titre, images, prix marchand + devise, variantes, poids estimé, catégorie, date de synchro) et `Cart`/`CartItem` (produit du catalogue ou lien collé, variante, quantité) partagés entre web et mobile
- [ ] Schémas Zod des demandes : demande d'achat Shop (C3 : lien ou description libre, quantité, taille, couleur, note, mode de réception) et demande d'envoi Send (C4 : catégorie standard/électrique/encombrant/document, poids estimé, valeur, contenu, destinataire, mode de réception)
- [ ] Énumération des modes de réception : point relais, rendez-vous livreur (Libreville), livraison à domicile. Les prix proviennent des tarifs configurables (A6), jamais du code partagé

## Critères d'acceptation

- [ ] Tests unitaires : `12 500 FCFA` -> `19,06 €` (exemple du brief) et conversion inverse selon l'arrondi documenté ; le formatage correspond exactement au brief
- [ ] Une transition invalide (ex. `Demande reçue` -> `Livrée`) est rejetée par le validateur
- [ ] Le paquet `packages/shared` est importé par `api`, `web` et `mobile` sans duplication d'énumérations

## Sources

- [Périmètre du MVP (MVP_SCOPE)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) synchro catalogue, panier
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 format des devises, §5 C3/C4/C9, §7 statuts
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §6 taux fixe, §8 parcours client
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §22 statuts centralisés, §27 pas de règles en dur
