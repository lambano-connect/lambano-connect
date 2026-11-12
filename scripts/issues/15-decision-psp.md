## Décision attendue de

Joseph (PO). Démarrer le dossier KYB dès maintenant : **l'onboarding prend 2 à 4 semaines**. Le mode de paiement manuel Airtel Money / MobiCash (C6 + A5) est livré dans tous les cas, donc ce point ne bloque pas le Jour 1.

## Options comparées

| PSP          | Couverture                                                      | Frais      | Notes                                                                                                                    |
| ------------ | --------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| **pawaPay**  | Gabon Airtel + Moov/MobiCash, Sénégal Wave/Orange/Free, 18 pays | ~2,2–3,2 % | API télécom directe, règlement en EUR/USD (élimine le circuit fragile de carte prépayée BGFIBank), KYB strict (2–4 sem.) |
| **CinetPay** | CEMAC + UEMOA + cartes                                          | ~2,5–3,5 % | Onboarding le plus simple pour une entité enregistrée en Afrique, page de paiement hébergée                              |
| **NotchPay** | Cameroun, CEMAC/UEMOA                                           | ~2–3 %     | Meilleure expérience développeur ; vérifier au préalable la stabilité du push USSD MobiCash Gabon (+241) en production   |

Le client paie 2 % de frais de traitement (minimum 500 FCFA) pour couvrir les frais Mobile Money ; ce n'est pas de la marge.

## Critères de choix

Pays d'immatriculation légale de Lambano (auto-entreprise : plafonds de CA et achats pour compte de tiers à vérifier avec le comptable) et domiciliation du compte bancaire (BGFIBank au Gabon aujourd'hui).

## Points à trancher

- [ ] PSP retenu
- [ ] Dossier KYB soumis (date)

## Décision retenue

_(à compléter une fois tranché)_

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §3.B matrice PSP
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §7 frais de traitement, §9 flux d'argent, §15 statut juridique
