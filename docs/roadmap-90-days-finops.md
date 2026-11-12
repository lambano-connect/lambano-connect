# Lambano Connect — Feuille de route d'exécution et FinOps sur 90 jours

> Original (FR) : [originals/Lambano_Connect_Feuille_de_route_90_jours_FinOps_FR.pdf](originals/Lambano_Connect_Feuille_de_route_90_jours_FinOps_FR.pdf) · Anglais : [originals/LambanoConnect90DayRoadmapFinOpsPlan.pdf](originals/LambanoConnect90DayRoadmapFinOpsPlan.pdf)

_Plan d'architecture technique et FinOps — V2.0 (Après synchro dev)_
_Architecture de synchronisation unifiée mobile + web, ventilation des coûts par service (Jour 1 à Jour 90), matrices de décision pour le PO et déclencheurs de migration Cloud → Hetzner/AWS_

| PROPRIÉTAIRE DU PROJET (PO) | ÉQUIPE D'INGÉNIERIE                                        | HORIZON CIBLE                             | PLAFOND FINOPS MENSUEL |
| --------------------------- | ---------------------------------------------------------- | ----------------------------------------- | ---------------------- |
| Joseph (Lambano Connect)    | PM / Architecte principal + 2 développeurs (temps partiel) | Jour 1 à Jour 90 (nov. 2026 – janv. 2027) | 100 € – 150 € / mois   |

---

## 1. Architecture post-synchro confirmée et synchronisation d'état multi-clients

À l'issue de la synchro développeurs du lundi, l'ancienne spécification d'approvisionnement B2B a été remplacée par le MVP B2C « Shop, Send & Suivi » d'octobre 2026, avec synchronisation des marketplaces partenaires externes (Shein, TikTok Shop, Zara, Amazon). Pour garantir l'absence de dépendance à un fournisseur (_vendor lock-in_) et rester proche de 0 € pendant le développement, l'équipe a verrouillé la pile suivante :

### Couche Frontend et API principale

- **Application mobile (Client et Opérateur terrain) :** React Native + Expo (EAS), compatible avec les appareils Android 360 px à faible bande passante au Gabon (APK / Google Play), iOS via **TestFlight**, et avec le scan/pesée à une main de l'opérateur (O1).
- **Application web (Marketplace + Back-office Admin) :** Next.js (App Router) déployé sur Vercel, servant la boutique web publique/client (E1–E10, C1–C15) et les vues Admin (A1–A8).
- **Serveur API :** monolithe modulaire NestJS (`@nestjs/platform-node`) déployé sur les Vercel Serverless Functions du Jour 1 au Jour 90 (CI/CD sans configuration), structuré avec des frontières de domaine strictes pour une extraction Docker instantanée.

### Couche Données, Auth, Stockage et Workflow

- **Authentification :** Better-Auth (hébergé dans notre couche API/Web, adossé à Neon Postgres) avec JWT + jetons Bearer pour Expo et cookies HTTP-only pour Next.js.
- **Base de données :** Neon Serverless PostgreSQL (branches par PR GitHub, auto-suspension, recherche plein texte via `tsvector`).
- **Cache et files d'attente :** Upstash Serverless Redis (compatible HTTP/REST avec les fonctions serverless Vercel).
- **Stockage objet :** Cloudflare R2 (compatible S3, zéro frais de sortie pour les captures d'écran de paiement et les photos de colis).

> [!NOTE]
> **Synchronisation d'état en temps réel entre plateformes (Web ↔ App mobile)**
> Les utilisateurs parcourent souvent les catalogues partenaires sur l'application web Next.js, puis passent à l'application mobile React Native Expo pour payer via Airtel Money/MobiCash ou suivre leurs colis — ou n'utilisent qu'une seule plateforme. Pour garantir une synchronisation fluide :
> 1. Le panier, les devis brouillons et les sélections (E6/C5) sont persistés côté serveur dans Neon Postgres + mis en cache dans Upstash Redis avec `user_id` comme clé (et non dans le stockage local de l'appareil) ;
> 2. Better-Auth partage une table de sessions unifiée entre les cookies Web et les jetons Expo SecureStore ;
> 3. TanStack Query, côté Next.js comme côté Expo, invalide le cache au focus de la fenêtre/de l'app et s'abonne aux changements de statut, de sorte qu'une action sur le Web apparaît sur le mobile en moins de 500 ms.

```mermaid
flowchart LR
  subgraph Clients["Clients & Webhooks"]
    Mobile["App mobile (Expo Android + TestFlight iOS) - Vue Client + Opérateur (O1)"]
    Web["App web (Next.js) - Marketplace + Admin (A1-A8)"]
    Ext["Webhooks / API externes (Synchro catalogue, PSP, WhatsApp / Resend / Expo)"]
  end

  subgraph API["Monolithe modulaire NestJS (Vercel)"]
    Auth["Garde Better-Auth (JWT + synchro de session)"]
    Cat["Catalogue & Panier (Synchro + analyseur d'URL)"]
    Quote["Tarification & Devis (EUR/FCFA + TTL 48 h)"]
    Pay["Adaptateur de paiement (PSP + preuve manuelle)"]
    Ord["Commandes & Logistique (machine à 10 états)"]
    Notif["Notifications & Bus de synchro (Expo Push, Email Resend, lien WhatsApp)"]
  end

  subgraph Data["Données & Stockage"]
    Neon["Neon Serverless Postgres (Utilisateurs, commandes, tarifs, FTS)"]
    Upstash["Upstash Serverless Redis (Panier multi-appareils, cache catalogue, rate limit & BullMQ/QStash)"]
    R2["Cloudflare R2 Storage (Preuves de paiement et photos de colis via URL présignées)"]
  end

  Mobile --> API
  Web --> API
  Ext --> API
  API --> Neon
  API --> Upstash
  API --> R2
```

---

## 2. Diagramme de la feuille de route d'exécution sur 90 jours (structure GitHub Projects)

Tout le travail est suivi dans un tableau GitHub Projects unifié, avec des sprints de 2 semaines, sur notre monorepo Turborepo (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`). Chaque jalon livre une tranche verticale testable :

| Chantier                   | MOIS 1 (J1–30 • Nov)                   | MOIS 2 (J31–60 • Déc)                                                                      | MOIS 3 (J61–90 • Janv)                          |
| -------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| **1. Fondations & Auth**   | Domaine, GitHub, Neon, R2, Better-Auth | —                                                                                          | —                                               |
| **2. Catalogue & Devis**   | Moteur de prix (A6), Catalogue, C3-C5  | —                                                                                          | —                                               |
| **3. Paiements (PSP)**     | —                                      | PSP (C6) + secours manuel (A5)                                                             | —                                               |
| **4. Logistique & O1**     | —                                      | Suivi 10 états (C8-C9), O1, C10                                                            | —                                               |
| **5. Synchro Web & Expo**  | —                                      | État panier/devis partagé (Upstash), Expo Mobile P1 (Android + TestFlight) + Admin Next.js | —                                               |
| **6. Pilote & Télémétrie** | —                                      | —                                                                                          | Notifs (WA/Push), audit 3G, pilote 20 commandes |
| **Jalon (Milestone)**      | **M1 : Devis & catalogue en ligne**    | **M2 : Paiement & suivi E2E**                                                              | **M3 : Pilote en production**                   |

---

## 3. Décisions du PO en attente : matrices de comparaison Synchro catalogue et PSP

Lors de la synchro développeurs du jour, nous avons testé SetaLabs pour la synchronisation du catalogue et évalué des agrégateurs de paiement. Comme notre architecture NestJS repose sur des interfaces d'adaptateur strictes `CatalogProvider` et `PaymentGateway`, l'équipe d'ingénierie peut développer dès maintenant les modules centraux pendant que Joseph (PO) choisit le fournisseur commercial en fonction des tarifs et de la couverture :

### A. Options d'intégration du catalogue marketplace (pour E1–E10 et remplissage auto C3)

_Note d'architecture :_ DSers, Importify et CJdropshipping sont principalement conçus comme des plugins de dropshipping Shopify/WooCommerce (axés sur l'exécution AliExpress/1688), alors que Lambano a besoin de données européennes de mode rapide/retail (Shein, TikTok Shop, Zara, Amazon) extraites vers une base de données personnalisée.

| Fournisseur                                               | Sources prises en charge                                                               | Modèle tarifaire                                                                   | Verdict d'ingénierie et compromis pour le PO                                                                                                                                                                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. SetaLabs / RapidAPI Scrapers** _(Testé aujourd'hui)_ | Shein, TikTok Shop, Zara, Amazon, ASOS (endpoints produits et recherche en temps réel) | 0 € – 29 € / mois (offre gratuite pour le dev ; ~15–29 €/mois pour 10k–50k appels) | **Idéal pour le MVP (Jour 1–90).** API JSON propres pour l'analyse de liens en temps réel (C3) et la navigation par catégories sélectionnées (E1–E4). Aucun engagement initial ; la mise en cache des réponses dans Upstash Redis pendant 24 h réduit les appels API de 80 %. |
| **2. OpenTrade Commerce (OTCommerce)**                    | Shein, Taobao, 1688, Tmall, Alibaba, Amazon, Trendyol                                  | ~140 € / mois (150 $/mois de dépôt minimum, 0,006 $/appel par clé marketplace)     | **Idéal pour la synchro de catalogue lourde de la Phase 2.** Catalogue et recherche normalisés de niveau entreprise, mais ~150 $/mois minimum par marketplace — ce qui consomme 100 % de notre budget FinOps de 150 € dès le Jour 1. À différer jusqu'à >150 commandes/mois.  |
| **3. CJdropshipping API**                                 | Entrepôts globaux CJ, AliExpress/1688, TikTok US/UE                                    | 0 € / mois (API REST gratuite ; paiement uniquement par article acheté en gros)    | **Bon catalogue gratuit complémentaire.** Dispose d'une API REST officielle et documentée à 0 €/mois, idéale pour la mode sans marque/l'électronique, mais ne récupère pas les URL officielles Shein ou Zara.                                                                 |
| **4. DSers / Importify**                                  | AliExpress (DSers) / 30+ sites via extension Chrome (Importify)                        | 0 € – 35 € / mois (nécessite une boutique hôte Shopify/WooCommerce)                | **Non recommandé pour une pile sur mesure.** Aucun des deux n'offre d'API REST headless autonome pour des applications Next.js/Expo personnalisées, et tous deux exigent une boutique Shopify payante (32 $/mois) comme pont intermédiaire.                                   |

### B. Options de prestataires de services de paiement (PSP) (Mobile Money Gabon + expansion)

Le modèle économique de Joseph facture au client des frais de traitement de 2 % (min. 500 FCFA) pour couvrir les frais de Mobile Money. Le PO doit choisir selon le lieu d'enregistrement légal de Lambano et de son compte bancaire :

| Candidat PSP    | Couverture Gabon et corridors                                                                                  | Frais de transaction                                                            | Critères de décision du PO (règlement et onboarding)                                                                                                                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. pawaPay**  | API télécom directe au Gabon (Airtel Money + Moov/MobiCash) + Sénégal (Wave, Orange, Free) + 18 pays africains | ~2,2 % – 3,2 % (1 % pawaPay + ~1,2–2,2 % opérateur MNO ; 0 € de frais mensuels) | **Infrastructure directe la plus solide et règlement en EUR.** Règle les paiements transfrontaliers en EUR/USD (éliminant la solution fragile de la carte prépayée BGFIBank), mais exige un onboarding KYB d'entreprise rigoureux (2–4 semaines). |
| **2. CinetPay** | CEMAC (Gabon Airtel & MobiCash) + UEMOA (Sénégal Wave/Orange) + Visa/Mastercard                                | ~2,5 % – 3,5 % (0 € de frais d'installation/mensuels)                           | **Solution tout-en-un CEMAC + UEMOA la plus rapide.** Onboarding plus simple pour les entités enregistrées en Afrique que pawaPay ; inclut d'emblée page de paiement hébergée + push USSD direct + prise en charge des cartes.                    |
| **3. NotchPay** | Fort sur les corridors Cameroun et CEMAC/UEMOA, API REST moderne et webhooks adaptés aux développeurs          | ~2,0 % – 3,0 % (0 € de frais mensuels)                                          | **Meilleure expérience développeur (type Stripe).** Vérifier la disponibilité réelle en production pour le push USSD direct MobiCash Gabon (+241) sur votre niveau de compte marchand avant de le verrouiller comme unique fournisseur.           |

> [!TIP]
> **Atténuation des risques intégrée :** quel que soit le PSP choisi par Joseph, l'écran C6 inclut un secours à activer par feature flag (saisie manuelle de l'ID de transaction + téléversement de capture d'écran, vérifié dans l'Admin A5), afin que Lambano puisse accepter Airtel Money et MobiCash dès le Jour 1 pendant la finalisation de la conformité KYB du PSP.

---

## 4. Inventaire complet des services et prévision des coûts mensuels sur 90 jours

Ci-dessous, chaque service d'infrastructure, de développement et tiers requis du Jour 1 au Jour 90, rapproché de notre budget cible de 100 € – 150 € / mois :

| Service et rôle                                                                             | Fournisseur retenu                                | Mois 1 (J1–30) Dev et QA interne                                                      | Mois 2 (J31–60) Staging et bêta                                             | Mois 3 (J61–90) Pilote (40–100 commandes)                                                      | Niveau                   |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------ |
| **1. Nom de domaine et DNS**                                                                | Cloudflare Registrar / Namecheap                  | 12,00 € (achat annuel unique, ex. lambanoconnect.com)                                 | 0,00 € (inclus dans l'annuel)                                               | 0,00 € (inclus dans l'annuel)                                                                  | Payé 1 fois              |
| **2. Gestion du code source et feuille de route**                                           | Organisation GitHub + GitHub Projects             | 0,00 € (offre gratuite : dépôts privés illimités, tableau Projects, 2 000 min de CI)  | 0,00 €                                                                      | 0,00 €                                                                                         | Gratuit                  |
| **3. Hébergement Web (Next.js) + API (NestJS)**                                             | Vercel (Serverless Functions + Edge CDN)          | 0,00 € (niveau Hobby/Preview pendant l'échafaudage)                                   | 0,00 € (ou 18,50 € si siège d'équipe Pro activé tôt)                        | 18,50 € (20 $ Vercel Pro pour la prod commerciale + délais d'exécution plus longs)             | Gratuit → Pro            |
| **4. Build mobile et push**                                                                 | Expo (EAS Free) + Google Play + Apple TestFlight  | 0,00 € (builds EAS gratuits)                                                          | 23,00 € (Google Play) + 99,00 €/an (Apple Developer pour TestFlight)        | 0,00 € (notifications push Expo et mises à jour OTA 100 % gratuites)                           | Gratuit + comptes stores |
| **5. Base de données principale**                                                           | Neon Serverless PostgreSQL                        | 0,00 € (offre gratuite : 0,5 Go de stockage, 190 h de calcul, branches dev/staging)   | 0,00 € (offre gratuite)                                                     | 0,00 € – 17,50 € (l'offre gratuite supporte aisément 5 000+ commandes ; 19 $ Launch si besoin) | Gratuit                  |
| **6. Auth et synchro de session**                                                           | Better-Auth (auto-hébergé dans l'API + base Neon) | 0,00 € (open source, 0 €/MAU, utilisateurs et rôles illimités)                        | 0,00 €                                                                      | 0,00 € (évite 25 $/mois de frais Clerk/Supabase Auth)                                          | Gratuit                  |
| **7. Cache Redis et limitation de débit**                                                   | Upstash Serverless Redis                          | 0,00 € (offre gratuite : 500 000 commandes/mois, 256 Mo)                              | 0,00 € (offre gratuite)                                                     | 0,00 € – 2,00 € (paiement à l'usage : 0,20 $ par 100k commandes au-delà du gratuit)            | Gratuit                  |
| **8. Stockage objet (S3)**                                                                  | Cloudflare R2                                     | 0,00 € (offre gratuite : 10 Go/mois de stockage, 0 € de bande passante sortante)      | 0,00 € (la compression WebP côté client <200 Ko maintient l'usage <1 Go)    | 0,00 € (10 Go = ~50 000 photos compressées de colis/paiement)                                  | Gratuit                  |
| **9. API de synchro du catalogue**                                                          | SetaLabs / RapidAPI (choix du PO)                 | 0,00 € (bac à sable gratuit / quota développeur pendant l'intégration)                | 15,00 € (forfait Basic pour staging et synchro de catégories sélectionnées) | 15,00 € – 28,00 € (mis en cache dans Upstash Redis pour minimiser les appels API)              | Choix du PO              |
| **10. Notifications (Email, Push, WhatsApp)**                                               | Resend (Email) + Expo Push + Meta WA Cloud        | 0,00 € (Resend : 3 000 emails gratuits/mois ; Expo Push : gratuit)                    | 0,00 € (liens WhatsApp gratuits ; modèles utilitaires Meta ~0,01 €/msg)     | 3,00 € (~300 messages de statut WhatsApp automatisés pendant le pilote)                        | Gratuit / Usage          |
| **11. Analytique produit et suivi d'erreurs**                                               | PostHog Cloud + Sentry                            | 0,00 € (PostHog : 1M d'événements gratuits/mois ; Sentry : 5k erreurs gratuites/mois) | 0,00 €                                                                      | 0,00 €                                                                                         | Gratuit                  |
| **12. Passerelle de paiement (PSP)**                                                        | pawaPay / CinetPay / NotchPay                     | 0,00 € (intégration API sandbox)                                                      | 0,00 € (0 € de frais mensuels fixes)                                        | 0,00 € fixe (2,2–3,2 % par transaction couverts par les 2 % de frais de traitement du client)  | Répercuté                |
| **COÛT TOTAL PROJETÉ DE L'INFRASTRUCTURE PAR MOIS** _(Budget cible : 100 € – 150 € / mois)_ | —                                                 | **12,00 €** _(achat du domaine uniquement)_                                           | **38,00 €** _(+ 99 €/an Apple Developer pour TestFlight)_                   | **36,50 € – 69,00 €** _(largement sous le plafond de 150 € du PO)_                             | **Sous plafond FinOps**  |

---

## 5. Stratégie d'évolution cloud : quand passer du serverless à Hetzner puis à AWS

Démarrer sur du serverless managé (Vercel + Neon + Upstash + R2) offre à nos 2 développeurs à temps partiel une maintenance DevOps nulle pendant la phase critique de 90 jours de construction. Toutefois, les plateformes serverless deviennent coûteuses ou restrictives dès que le trafic et les tâches d'arrière-plan augmentent. Voici les déclencheurs de télémétrie précis pour la migration des composants :

| Composant                                | Phase 1 : Cloud serverless (Jour 1 – Jour 90+ MVP)                                                | Phase 2 : Passage à Hetzner Cloud (Point idéal : mois 4–12 / traction)                                                                                                                                                                                                                                                                  | Phase 3 : Passage à AWS (Échelle entreprise / Série A)                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **API NestJS et workers d'arrière-plan** | **Vercel Serverless :** Idéal pour des aperçus de PR Git rapides et un faible volume de requêtes. | **À MIGRER EN PREMIER (déclencheur) :** Les tâches de synchro/scraping du catalogue dépassent le délai d'exécution de 10 s–60 s de Vercel, OU besoin de WebSockets persistants / workers cron, OU la facture Vercel approche >40 €/mois. **Cible :** VPS Hetzner CX32 (8 Go de RAM, 4 vCPU) exécutant Coolify/Docker pour ~7,50 €/mois. | **Déclencheur :** Haute disponibilité multi-régions requise entre l'Europe et l'Afrique, OU conformité institutionnelle stricte (PCI-DSS / ISO 27001) exigée par les partenaires bancaires. **Cible :** AWS ECS Fargate / EKS. |
| **Base de données PostgreSQL**           | **Neon Serverless PG :** 0 € à 17,50 €/mois ; branchement instantané pour dev/staging.            | **Déclencheur :** Les heures de calcul restent actives 24/7 et le stockage dépasse 10 Go, poussant la facture Neon >35 €/mois. **Cible :** instance Hetzner Cloud dédiée avec sauvegardes automatisées pgBackRest vers Cloudflare R2 (~12 €/mois).                                                                                      | **Déclencheur :** Volume supérieur à 2 500+ commandes/mois dans 4+ pays nécessitant un basculement Multi-AZ automatisé et des réplicas en lecture. **Cible :** AWS RDS PostgreSQL / Aurora.                                    |
| **Cache Redis et file de tâches**        | **Upstash Redis :** 0 € tant que <500k commandes/mois.                                            | **À MIGRER AVEC NESTJS (déclencheur) :** Dès que NestJS passe sur Hetzner, lancer un conteneur Docker Redis 7 local sur le même VPC Hetzner. **Coût :** 0,00 € (commandes illimitées, latence inférieure à la milliseconde pour les files BullMQ de synchro du catalogue).                                                              | **Déclencheur :** Plusieurs nœuds d'API à mise à l'échelle automatique nécessitent un basculement Redis géré en cluster. **Cible :** AWS ElastiCache.                                                                          |
| **Stockage objet (photos et documents)** | **Cloudflare R2 :** 0 € jusqu'à 10 Go, 0,015 $/Go ensuite, 0 € de bande passante sortante.        | **À GARDER SUR CLOUDFLARE R2 !** Ne pas déplacer le stockage des médias vers les disques Hetzner. Le CDN edge mondial de R2 en Afrique + l'absence de frais de sortie sont moins chers et plus rapides pour les utilisateurs 3G du Gabon que MinIO auto-hébergé.                                                                        | Garder sur R2 ou AWS S3 + CloudFront uniquement si fortement couplé à AWS Textract/Rekognition pour l'OCR automatisé des factures.                                                                                             |
| **Frontend web Next.js**                 | **Vercel :** Réseau edge mondial + optimisation automatique des images.                           | **Migration optionnelle :** peut rester sur Vercel ou tourner en conteneur Docker aux côtés de NestJS sur Hetzner derrière le proxy CDN Cloudflare pour 0 € supplémentaire.                                                                                                                                                             | AWS CloudFront + ECS / Amplify si l'on consolide toute la facturation sous les crédits AWS Activate.                                                                                                                           |

### Comment nous garantissons une migration en 2 heures de Vercel/Neon/Upstash vers Hetzner

- **Aucun verrouillage sur un runtime cloud propriétaire :** bien que NestJS tourne d'abord sur Vercel, tous les endpoints utilisent des contrôleurs NestJS standard, des chaînes de connexion PostgreSQL standard (via Drizzle), des adaptateurs `ioredis`/Upstash standard et des URL présignées `@aws-sdk/client-s3` standard.
- **Prêt pour Docker dès le Jour 1 :** nous conservons un `Dockerfile` de production et un `docker-compose.prod.yml` à la racine du dépôt. Lorsque nous atteindrons le déclencheur de la Phase 2 (par ex. tâches lourdes de synchro de catalogue SetaLabs/OTCommerce en arrière-plan), migrer l'API et Redis de Vercel/Upstash vers un VPS Hetzner à 7,50 €/mois nécessitera seulement d'exécuter `docker compose up -d` et de basculer l'enregistrement DNS de `api.lambanoconnect.com` dans Cloudflare.
