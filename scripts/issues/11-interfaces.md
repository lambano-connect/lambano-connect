## Contexte

Joseph (PO) n'a pas encore arrêté le choix des fournisseurs pour le catalogue et le PSP. Des interfaces d'adaptateur strictes nous permettent de construire les Sprints 2 et 3 dès maintenant et de brancher le fournisseur retenu ensuite.

## Tâches

**`CatalogProvider`** (alimente le catalogue synchronisé E1–E10 ainsi que le remplissage automatique par lien en C3)

- [ ] `listCategory(marketplace, category, cursor)` -> page de produits, pour la synchronisation par lots dans notre base Postgres
- [ ] `getProduct(marketplace, externalId)` -> prix et disponibilité à jour (revérifiés avant l'achat)
- [ ] `parseUrl(url)` -> produit extrait pour le remplissage auto en C3 (titre, prix + devise, images, marchand, indices optionnels de poids/catégorie)
- [ ] Sortie normalisée vers le schéma partagé `CatalogProduct` ; les champs propres au fournisseur restent encapsulés dans l'adaptateur
- [ ] Conception du job de synchronisation (documentation + interface uniquement sur ce sprint) : petits lots via QStash/cron respectant le timeout Vercel, upsert par `(marketplace, externalId)`, marquage des produits disparus comme indisponibles
- [ ] Mise en cache des réponses dans Upstash (TTL 24 h ; objectif -80 % d'appels API)
- [ ] `MockCatalogProvider` avec jeux de données de test pour Shein, Zara, Amazon, TikTok Shop (catégories + URL)

**`PaymentGateway`** (C6)

- [ ] `initiate({ amountFcfa, method: airtel|mobicash, msisdn, reference })`, `getStatus(id)`, `verifyWebhook(req)`
- [ ] `ManualPaymentGateway` implémenté réellement : ID de transaction + capture d'écran (R2), statut en attente jusqu'à confirmation par un admin dans A5. Activé via feature flag
- [ ] `MockPaymentGateway` couvrant les scénarios de succès, d'échec et de timeout

## Critères d'acceptation

- [ ] Le fournisseur actif est sélectionné par variable d'environnement ; basculer entre mock et fournisseur réel ne nécessite aucun changement en dehors de l'adaptateur
- [ ] Des tests de contrat s'exécutent sur les mocks en CI
- [ ] Flux manuel : envoi de preuve -> confirmation admin -> la commande passe à `Commande confirmée`

## Notes

Candidats fournisseurs : catalogue SetaLabs/RapidAPI, CJdropshipping, OTCommerce ; PSP pawaPay, CinetPay, NotchPay. Les prix marchands synchronisés sont indicatifs : le prix client provient toujours du moteur de tarification (A6). L'IA peut lire un lien et préparer un devis mais ne fixe jamais de prix et n'achète jamais : un humain valide chaque achat.

## Sources

- [Périmètre du MVP (MVP_SCOPE)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) décision synchro catalogue
- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §3 matrices de décision et secours manuel
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §5 C3, C6 ; §6 A5
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §9 paiements, §14 règles IA
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §12/§16 service de paiement interchangeable
