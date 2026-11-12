## Décision attendue de

Joseph (PO). **Requise avant la fin du Sprint 2 (11 déc.)** : le MVP Shop synchronise les produits de marketplaces partenaires (Shein, TikTok Shop, Zara, Amazon), ce choix bloque donc le catalogue (E1–E10), le remplissage automatique en C3 et le jalon M1.

## Options comparées

| Fournisseur             | Sources                                | Coût                  | Verdict technique                                                                          |
| ----------------------- | -------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------ |
| **SetaLabs / RapidAPI** | Shein, TikTok Shop, Zara, Amazon, ASOS | 0–29 €/mois           | **Recommandé pour le MVP**, testé en synchro dev, JSON propre, cache 24 h (-80 % d'appels) |
| **OTCommerce**          | Shein, Taobao, 1688, Amazon, Trendyol  | ~140 €/mois min       | Phase 2, à différer jusqu'à > 150 commandes/mois (consomme tout le budget FinOps)          |
| **CJdropshipping**      | Entrepôts CJ, AliExpress/1688          | 0 €                   | Bon complément gratuit, mais pas d'URL officielles Shein/Zara                              |
| **DSers / Importify**   | AliExpress / via extension Chrome      | 0–35 €/mois + Shopify | Non recommandé (exige une boutique Shopify payante, pas d'API headless)                    |

## Points à trancher

- [ ] Fournisseur et forfait retenus
- [ ] Plafond mensuel accepté (budget global outillage : 100–150 €/mois)
- [ ] Premières catégories et marketplaces partenaires à synchroniser + volume approximatif de produits (dimensionne le quota d'appels API)
- [ ] Conditions d'utilisation : vérifier que l'affichage des données produit est autorisé (les API de scraping comportent un risque de blocage ; le collage de lien C3 sert de repli)

## Décision retenue

_(à compléter une fois tranché)_

## Sources

- [Périmètre du MVP (MVP_SCOPE)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) synchro catalogue, questions ouvertes
- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §3.A matrice catalogue, §4 ligne 9
