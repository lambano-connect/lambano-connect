# Périmètre du MVP — Lambano Connect (90 jours)

Journal de décision définissant le périmètre du MVP. Lorsque les documents divergent, **ce fichier prévaut**.

## Ordre de priorité des sources (du plus récent au plus ancien)

1. **Ce fichier** (novembre 2026, après la synchro développeurs)
2. [database-schema.md](database-schema.md) : architecture et diagramme Entité-Relation des 19 tables du MVP (`apps/api/src/db/schema.ts`)
3. [roadmap-90-days-finops.md](roadmap-90-days-finops.md) : pile technique, jalons, fournisseurs, budget FinOps
4. [designer-brief.md](designer-brief.md) + [wireframes-mvp.md](wireframes-mvp.md) : écrans C1–C15, A1–A8, O1, statuts, règles UX
5. [business-model-2026.md](business-model-2026.md) : tarifs, commissions, flux de paiement, règles métier
6. [cahier-des-charges-v1.md](cahier-des-charges-v1.md) : **document historique orienté B2B**. Son périmètre MVP est remplacé, mais il reste la référence pour les règles transverses (permissions §4, documents §13, modèle de données §15, sécurité/RGPD §18, principes IA §19, règles équipe dev §27)

Phases ultérieures (hors MVP 90 jours) : Lambano Business (B2B), [Lambano Voyageur](lambano-voyageur-wireframes.md), routes Dakar, multilingue, paiement par carte bancaire. _(Note : l'application mobile Expo est distribuée dès le MVP sur Android via APK/Google Play et sur iOS via **TestFlight**)._

## Services du MVP

| Service         | Ce que fait le client                                                                                                                                                 | Écrans            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **Shop**        | (a) Parcourt un catalogue synchronisé depuis les marketplaces partenaires, ajoute au panier, obtient un devis ; ou (b) colle un lien produit / décrit un produit (C3) | E1–E10, C3, C5–C7 |
| **Send**        | Expédie un colis qu'il possède déjà                                                                                                                                   | C4, C5–C7         |
| **Suivi**       | Suit ses commandes, paie les compléments de poids, signale un problème                                                                                                | C8–C10, C12–C14   |
| **Admin / Ops** | Valide les devis, confirme les paiements, modifie les tarifs, traite les colis                                                                                        | A1–A8, O1         |

## Décision : la synchronisation de produits depuis d'autres marketplaces est incluse dans le MVP

Le brief designer (octobre 2026) ne prévoyait que le collage de lien et repoussait les suggestions de produits en V2. **Ce point est remplacé :** le MVP Shop inclut également un catalogue navigable alimenté par des produits synchronisés depuis des marketplaces partenaires (Shein, TikTok Shop, Zara, Amazon). Le collage de lien (C3) est conservé pour tout produit hors catalogue.

### Fonctionnement retenu

- **Fournisseur derrière un adaptateur.** La synchronisation passe par l'interface `CatalogProvider` (#11). Le choix du fournisseur est une décision du PO (#14) ; SetaLabs / RapidAPI est la recommandation technique pour le MVP.
- **Synchronisé dans notre base de données.** Les catégories sélectionnées sont importées dans Postgres (Neon, table `catalog_product`) et indexées avec la recherche plein texte `tsvector`. Les réponses du fournisseur sont mises en cache dans Upstash pendant 24 h pour réduire les appels API de ~80 %.
- **Le prix marchand n'est pas le prix client.** Un produit synchronisé affiche le prix marchand à titre indicatif. Le client obtient toujours un devis complet Lambano (produit + commission d'achat + transport + emballage + livraison, valable 48 h) avant de payer, calculé par le moteur de tarification (A6) à partir des tarifs configurables (`tariff_route`, `tariff_rule`, `commission_tier`).
- **Le poids est estimé.** Le poids catalogue provient du fournisseur ou d'une valeur par défaut de la catégorie ; le poids réel est pesé à la réception en France (O1) et la règle d'écart de poids s'applique (complément C10 au-delà de 10 %).
- **Un humain valide chaque achat.** Le prix et la disponibilité sont revérifiés par un opérateur avant l'achat. La synchronisation n'achète jamais automatiquement et ne fige jamais un prix final.
- **Le panier est persisté côté serveur**, indexé par `user_id` (`cart` + `cart_item`) et partagé entre le web et le mobile (E6 → devis C5).
- **Les tâches respectent les limites serverless.** La synchronisation tourne par petits lots (QStash / cron) dans la limite du délai d'exécution des fonctions Vercel. Le dépassement de cette limite est le déclencheur documenté pour migrer l'API et les workers vers Hetzner (feuille de route §5).

## Écrans boutique web E1–E10

La feuille de route mentionne `E1–E10` sans les détailler individuellement. Éléments connus de la feuille de route : **E1–E4 = navigation par catégories sélectionnées**, **E6 = panier**. La liste ci-dessous est une **proposition à confirmer avec le designer** :

| ID         | Écran                                                                              | Statut                                         |
| ---------- | ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| **E1**     | Accueil boutique : boutiques partenaires et catégories mises en avant              | issu de la feuille de route (navigation E1–E4) |
| **E2**     | Liste d'une catégorie                                                              | issu de la feuille de route (navigation E1–E4) |
| **E3**     | Résultats de recherche + filtres                                                   | issu de la feuille de route (navigation E1–E4) |
| **E4**     | Fiche produit (photos, prix marchand, taille/couleur, total estimé jusqu'au Gabon) | issu de la feuille de route (navigation E1–E4) |
| **E5**     | _À définir_                                                                        | —                                              |
| **E6**     | Panier (persisté côté serveur, multi-appareils)                                    | issu de la feuille de route                    |
| **E7–E10** | _À définir_                                                                        | —                                              |

## Questions ouvertes pour le PO

- Quelles catégories et quelles marketplaces partenaires sélectionner en premier, et quel volume approximatif de produits.
- Conditions d'utilisation : vérifier que l'affichage des données du fournisseur retenu est autorisé (les API de scraping comportent un risque de blocage ; le collage de lien C3 sert de repli).
- Fréquence de rafraîchissement des prix, et comportement attendu si un produit disparaît ou change de prix après l'émission du devis.
