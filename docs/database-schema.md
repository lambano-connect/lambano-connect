# Architecture et Schéma de Base de Données — Lambano Connect

> **Support de présentation pour l'équipe technique**
> **Implémentation Drizzle ORM :** [`apps/api/src/db/schema.ts`](../apps/api/src/db/schema.ts)
> **SGBD :** PostgreSQL (Neon Serverless en Phase 1 → Hetzner Cloud en Phase 2)

---

## 1. Principes directeurs du modèle de données

Conformément au [Périmètre du MVP](MVP_SCOPE.md), au [Business Model 2026](business-model-2026.md) et aux règles d'ingénierie du [Cahier des charges (§27)](cahier-des-charges-v1.md) :

1. **Aucune règle commerciale codée en dur :** les tarifs au kilo, les routes logistiques (`Solvia Service`, `Samba Transit`), les paliers de commission d'achat et le supplément « valeur > 200 € (10 %) » sont stockés dans `tariff_route`, `tariff_rule` et `commission_tier` (écran Admin **A6**), avec un historique immuable dans `tariff_history`.
2. **Montants monétaires en entiers (unités mineures) :**
   - En **centimes d'euro** (`*_eur_cents`, ex. `1906` = `19,06 €`) pour les coûts marchands/transitaires européens.
   - En **FCFA entiers** (`*_fcfa`, ex. `12500` = `12 500 FCFA`) pour les encaissements Mobile Money et livraisons locales, avec le taux fixe `1 € = 655,957 FCFA`.
3. **Synchronisation temps réel Web (Next.js) ↔ Mobile (Expo) :**
   - Table de sessions unique `session` gérée par **Better-Auth** (cookies HTTP-only sur le Web + jetons Bearer dans `SecureStore` sur iOS/TestFlight et Android).
   - Panier persisté côté serveur (`cart` + `cart_item`) doublé d'un cache Upstash Redis.
4. **Traçabilité et réassurance client :**
   - Chaque transition parmi les **10 états de commande** (+ 4 états parallèles) est enregistrée dans `order_status_history` (timeline client **C9** et vue admin **A3**).
   - Toutes les preuves visuelles (captures Mobile Money **C6**, photos de pesée en France **O1**, preuves de remise au Gabon **O1**, photos de litiges **C12**) sont référencées dans `media_file` et stockées sur **Cloudflare R2** en WebP `< 200 Ko`.
5. **Base de données unique et modulaire :** un seul schéma PostgreSQL partagé entre les parcours **Shop**, **Send**, **Suivi**, et conçu dès le départ pour accueillir **Lambano Voyageur** (Phase 2) et **Lambano Business B2B** (Phase 3) sans refonte.

---

## 2. Vue d'ensemble — Diagramme Entité-Relation du MVP (19 tables)

```mermaid
erDiagram
    USER ||--o{ SESSION : "se connecte (Web + Expo)"
    USER ||--o{ ACCOUNT : "authentification"
    USER ||--o{ USER_ADDRESS : "carnet d'adresses (C15)"
    USER ||--o| CART : "panier synchronisé (E6)"
    USER ||--o{ ORDER : "passe commande (C8)"
    USER ||--o{ NOTIFICATION : "reçoit (C14)"
    USER ||--o{ AUDIT_LOG : "actions sensibles"

    CATALOG_PRODUCT ||--o{ CART_ITEM : "ajouté au panier (E1-E4)"
    CART ||--o{ CART_ITEM : "contient"

    TARIFF_ROUTE ||--o{ TARIFF_RULE : "grille par catégorie (A6)"
    TARIFF_RULE ||--o{ TARIFF_HISTORY : "historique modifs (A6)"
    TARIFF_ROUTE ||--o{ ORDER : "route appliquée"

    ORDER ||--o{ ORDER_ITEM : "articles / colis (C3, C4)"
    CATALOG_PRODUCT ||--o{ ORDER_ITEM : "référence catalogue"
    USER_ADDRESS ||--o{ ORDER : "lieu de livraison"

    ORDER ||--o{ QUOTE : "devis 48h & compléments (C5, C10, A4)"
    ORDER ||--o{ ORDER_STATUS_HISTORY : "timeline 10 états (C9, A3)"
    ORDER ||--o{ PAYMENT : "paiements Mobile Money (C6, A5)"
    QUOTE ||--o{ PAYMENT : "règle le devis"

    ORDER ||--o{ SHIPMENT : "colis & pesée (O1)"
    ORDER ||--o{ DISPUTE : "litiges (C12, A7)"
    ORDER ||--o{ MEDIA_FILE : "photos R2 (<200 Ko)"
    PAYMENT ||--o{ MEDIA_FILE : "capture paiement (C6)"
    SHIPMENT ||--o{ MEDIA_FILE : "photo réception/pesée (O1)"
```

---

## 3. Détail par domaine fonctionnel (avec colonnes)

### 3.1 Identité, Sessions Multi-Plateformes (Better-Auth) & Adresses (`C1`, `C15`, `A8`)

```mermaid
erDiagram
    user {
        text id PK
        text name
        text email UK
        boolean email_verified
        text phone UK
        text role "client | operator_fr | operator_ga | admin"
        text preferred_neighborhood
        text preferred_relay_point
        text internal_notes "notes admin (A8)"
        timestamptz cgv_accepted_at
        timestamptz created_at
    }

    session {
        text id PK
        text user_id FK
        text token UK "Cookie Web ou Bearer Expo"
        timestamptz expires_at
        text ip_address
        text user_agent
    }

    account {
        text id PK
        text user_id FK
        text provider_id
        text account_id
        text password "hashé"
    }

    verification {
        text id PK
        text identifier
        text value
        timestamptz expires_at
    }

    user_address {
        text id PK
        text user_id FK
        text label "Maison, Bureau..."
        text recipient_name
        text recipient_phone
        text city "Libreville, Owendo, Akanda"
        text neighborhood
        text reception_mode "RELAY_POINT | COURIER_MEETING_LBV | HOME_DELIVERY_*"
        boolean is_default
    }

    user ||--o{ session : "possède"
    user ||--o{ account : "possède"
    user ||--o{ user_address : "enregistre"
```

---

### 3.2 Catalogue Marketplaces Synchronisé & Panier Serveur (`E1–E6`, `C3`)

Le catalogue importe périodiquement les produits des marketplaces partenaires (**Shein, TikTok Shop, Zara, Amazon**) via l'adaptateur `CatalogProvider`. L'utilisateur peut ajouter au panier un produit du catalogue (`catalog_product_id`) ou un lien externe collé en **C3** (`source_url`).

```mermaid
erDiagram
    catalog_product {
        text id PK
        text marketplace "SHEIN | ZARA | AMAZON | TIKTOK_SHOP"
        text external_id "ID marchand (unique par marketplace)"
        text source_url
        text title "Indexé en plein texte (tsvector)"
        text category_slug
        text parcel_category "STANDARD | ELECTRICAL | BULKY | DOCUMENT"
        jsonb images
         integer merchant_price_eur_cents "Prix marchand indicatif"
        integer estimated_weight_grams
        jsonb sizes
        jsonb colors
        boolean available
        timestamptz last_synced_at
    }

    cart {
        text id PK
        text user_id FK "Unique par utilisateur (synchro Web/Mobile)"
        text reception_mode
        timestamptz updated_at
    }

    cart_item {
        text id PK
        text cart_id FK
        text catalog_product_id FK "Nullable si lien collé C3"
        text source_url
        text title
        integer quantity
        text size
        text color
        text note
        integer unit_price_eur_cents
        integer estimated_weight_grams
    }

    catalog_product ||--o{ cart_item : "référence"
    cart ||--o{ cart_item : "contient"
```

---

### 3.3 Moteur de Tarification Configurable & Historique (`A6`)

Permet à l'administrateur de modifier à tout moment les coûts transitaires (`Solvia Service` 15–18 €/kg, `Samba Transit` 5 000 FCFA/kg), les prix clients (18–22 €/kg), les paliers de commission (5 € min, 8 %, 7 %, 6 %, 5 %) et la règle des articles > 200 € (+10 %), tout en gardant la trace de chaque changement.

```mermaid
erDiagram
    tariff_route {
        text id PK
        text code UK "FR_GA_SOLVIA | SN_GA_SAMBA"
        text origin_country "FR | SN"
        text destination_country "GA"
        text destination_zone "LIBREVILLE | OWENDO_AKANDA | PROVINCE"
        text partner_name "Solvia Service | Samba Transit"
        boolean active
    }

    tariff_rule {
        text id PK
        text route_id FK
        text parcel_category "STANDARD | ELECTRICAL | BULKY | DOCUMENT"
        integer forwarder_cost_per_kg_eur_cents "Ex: 1500 (15,00 €)"
        integer client_price_per_kg_eur_cents "Ex: 1800 (18,00 €)"
        integer min_billable_weight_grams "1000 g (1 kg min)"
        integer weight_step_grams "500 g (paliers de 0,5 kg)"
        integer high_value_threshold_eur_cents "20000 (200,00 €)"
        integer high_value_surcharge_bp "1000 (10 %)"
        text updated_by_user_id FK
        timestamptz updated_at
    }

    tariff_history {
        text id PK
        text tariff_rule_id FK
        text changed_by_user_id FK
        jsonb old_values
        jsonb new_values
        timestamptz changed_at
    }

    commission_tier {
        text id PK
        integer min_amount_eur_cents
        integer max_amount_eur_cents
        integer rate_bp "800 (8%) -> 500 (5%)"
        integer minimum_fee_eur_cents "500 (5,00 €)"
        boolean active
    }

    tariff_route ||--o{ tariff_rule : "définit"
    tariff_rule ||--o{ tariff_history : "trace"
```

---

### 3.4 Commandes (10 états), Devis (TTL 48 h) & Compléments de Poids (`C3–C10`, `A2–A4`)

Gère aussi bien les demandes **Shop** (achat) que **Send** (colis déjà possédé). Lorsqu'un colis pesé en France (**O1**) dépasse de plus de 10 % le poids estimé, un devis de type `WEIGHT_TOPUP` (**C10**) est émis et la commande prend le statut parallèle `WEIGHT_TOPUP_REQUESTED`.

```mermaid
erDiagram
    order {
        text id PK
        text order_number UK "LAM-2026-0001"
        text user_id FK
        text service_type "SHOP | SEND"
        text status "10 états : REQUEST_RECEIVED .. DELIVERED"
        text parallel_status "WEIGHT_TOPUP_REQUESTED | DISPUTE_OPEN | CANCELLED | REFUNDED"
        text route_id FK
        text reception_mode
        text delivery_address_id FK
        integer estimated_weight_grams
        integer actual_weight_grams "Pesé en France (O1)"
        integer actual_forwarder_cost_eur_cents "Coût réel transitaire (A3)"
        integer net_margin_eur_cents "Marge nette calculée (A1, A3)"
        text internal_notes
        timestamptz created_at
    }

    order_item {
        text id PK
        text order_id FK
        text catalog_product_id FK
        text product_url
        text title
        text parcel_category
        integer quantity
        text size
        text color
        integer unit_price_eur_cents
    }

    quote {
        text id PK
        text order_id FK
        integer version
        text quote_type "INITIAL | WEIGHT_TOPUP (C10)"
        text status "PENDING_VALIDATION (A4) | SENT | ACCEPTED | EXPIRED | REFUSED"
        integer product_subtotal_eur_cents
        integer lambano_commission_eur_cents
        integer transport_cost_eur_cents
        integer high_value_surcharge_eur_cents "Valeur de l'article (10%) si > 200€"
        integer packaging_fee_fcfa "500 à 3 000 FCFA"
        integer delivery_fee_fcfa "0, 2 000 ou 3 000 FCFA"
        integer processing_fee_fcfa "2 % (min 500 FCFA)"
        integer total_eur_cents
        integer total_fcfa "Affiché en gros (C5)"
        timestamptz risks_and_perils_accepted_at "Case CGV + risques et périls"
        timestamptz expires_at "Validité 48 h"
    }

    order_status_history {
        text id PK
        text order_id FK
        text from_status
        text to_status
        text changed_by_user_id FK
        text note
        timestamptz created_at
    }

    order ||--o{ order_item : "détaille"
    order ||--o{ quote : "chiffre"
    order ||--o{ order_status_history : "historise"
```

---

### 3.5 Paiements, Opérations Terrain (`O1`), Médias Cloudflare R2 & Litiges (`C6`, `A5`, `C12`, `A7`)

```mermaid
erDiagram
    payment {
        text id PK
        text order_id FK
        text quote_id FK
        text method "AIRTEL_MONEY | MOBICASH | WAVE"
        text gateway "MANUAL (C6/A5) | PAWAPAY | CINETPAY | NOTCHPAY"
        integer amount_fcfa
        text transaction_reference "ID saisi par le client ou PSP"
        text status "PENDING | CONFIRMED | REJECTED | REFUNDED"
        text confirmed_by_user_id FK "Admin ayant validé dans A5"
        timestamptz confirmed_at
    }

    shipment {
        text id PK
        text order_id FK
        text tracking_number UK
        text forwarder_batch_ref
        integer declared_weight_grams
        integer verified_weight_grams "Saisi à une main dans O1 France"
        text weighed_by_operator_id FK
        timestamptz weighed_at
        text delivered_by_operator_id FK "Opérateur Gabon (O1)"
        timestamptz delivered_at
    }

    media_file {
        text id PK
        text owner_user_id FK
        text purpose "PAYMENT_PROOF | PARCEL_RECEPTION | DELIVERY_PROOF | DISPUTE_EVIDENCE"
        text order_id FK
        text payment_id FK
        text shipment_id FK
        text r2_object_key UK "Clé S3 dans Cloudflare R2"
        text mime_type "image/webp"
        integer size_bytes "Max 204 800 octets (200 Ko)"
    }

    dispute {
        text id PK
        text order_id FK
        text opened_by_user_id FK
        text reason "NON_COMPLIANT | DELAY | DAMAGE | OTHER"
        text description
        text qualification "LAMBANO_ERROR | MERCHANT_ERROR | TRANSPORT_ERROR | CLIENT_REQUEST"
        text status "OPEN | IN_REVIEW | RESOLVED | REJECTED"
        text decision_notes
        text resolved_by_user_id FK
    }

    payment ||--o{ media_file : "justificatif (C6)"
    shipment ||--o{ media_file : "photos colis (O1/C9)"
    order ||--o{ dispute : "signalement (C12/A7)"
```

---

## 4. Extensibilité — Comment les Phases 2 & 3 se branchent sans casser le MVP

Pour rassurer l'équipe sur la pérennité du modèle, voici comment les deux modules suivants s'ajoutent par simple extension (clés étrangères vers `user`, `order`, `shipment` et `media_file`) :

```mermaid
erDiagram
    %% Entités existantes du socle MVP
    USER["user (Socle MVP)"]
    ORDER["order (Socle MVP)"]
    SHIPMENT["shipment (Socle MVP)"]

    %% Phase 2 : Lambano Voyageur (V1-V10, C5b, A11-A13)
    TRAVELER_PROFILE["traveler_profile (Phase 2 - V2/A11)"] {
        text id PK
        text user_id FK
        text kyc_status "PENDING | VERIFIED | BLOCKED"
        numeric rating
    }
    TRAVELER_TRIP["traveler_trip (Phase 2 - V3/A12)"] {
        text id PK
        text traveler_id FK
        text origin_city
        text destination_city
        date departure_date
        integer available_weight_grams
        integer asking_price_per_kg_fcfa
        text status
    }
    TRAVELER_PARCEL_ASSIGNMENT["traveler_assignment (Phase 2 - V7/V9/A13)"] {
        text id PK
        text trip_id FK
        text shipment_id FK
        text handover_code_4digits "Ex: 4821 (V7/V9)"
        timestamptz picked_up_at
        timestamptz handed_over_at
    }

    %% Phase 3 : Lambano Business B2B (Cahier des charges v1 §7)
    COMPANY["company (Phase 3 - B2B)"] {
        text id PK
        text legal_name
        text country
        text tax_id
    }
    BUSINESS_MISSION["business_mission (Phase 3 - Sourcing B2B)"] {
        text id PK
        text company_id FK
        text product_spec
        integer target_quantity
        text pipeline_stage "Qualification -> Sourcing -> Offres -> Proposition"
    }
    SUPPLIER_OFFER["supplier_offer (Phase 3 - Comparateur)"] {
        text id PK
        text mission_id FK
        text supplier_name
        integer unit_price_eur_cents
        integer moq
    }

    USER ||--o| TRAVELER_PROFILE : "devient voyageur (V1)"
    TRAVELER_PROFILE ||--o{ TRAVELER_TRIP : "publie un vol (V3)"
    TRAVELER_TRIP ||--o{ TRAVELER_PARCEL_ASSIGNMENT : "transporte (A13)"
    SHIPMENT ||--o| TRAVELER_PARCEL_ASSIGNMENT : "affecté au voyageur (C5b)"

    USER }o--o| COMPANY : "appartient à"
    COMPANY ||--o{ BUSINESS_MISSION : "demande un sourcing"
    BUSINESS_MISSION ||--o{ SUPPLIER_OFFER : "reçoit des offres"
    BUSINESS_MISSION ||--o{ ORDER : "génère une expédition"
```
