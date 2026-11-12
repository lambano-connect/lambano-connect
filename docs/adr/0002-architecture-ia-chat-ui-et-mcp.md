# ADR 0002 — Architecture AI-Ready : Omnibox C3, Generative Chat UI et Serveur MCP

- **Statut** : Proposé (Option 1 retenue : _AI & MCP-Ready dès le Sprint 1, zéro retard sur le MVP_)
- **Date** : 2026-11-12
- **Décideurs** : Équipe technique Lambano Connect & Product Owner (Joseph)

---

## 1. Contexte et objectif

Lambano Connect combine trois parcours dans son MVP :

1. **Catalogue synchronisé (`E1–E10`)** : produits importés depuis Shein, Zara, Amazon, TikTok Shop.
2. **Achat par lien ou demande libre (`C3`)** : le client colle une URL externe ou décrit son besoin.
3. **Envoi de colis (`C4`) & Suivi à 10 états (`C8`)**.

Nous souhaitons moderniser l'interface utilisateur selon les standards actuels (**Omnibox intelligente**, **Generative Chat UI** affichant des composants interactifs, et **Model Context Protocol — MCP**) tout en respectant **deux contraintes strictes** :

- **Zéro retard sur la feuille de route MVP (90 jours)** et respect du plafond FinOps (`100–150 €/mois` hors fournisseurs métiers).
- **Règle d'or métier ([Business Model 2026 §14](../business-model-2026.md))** :
  > _« L'IA est un assistant encadré : elle peut lire un lien produit, extraire les informations, classer un article et préparer un pré-devis, mais elle ne fixe jamais de prix librement et n'exécute jamais un achat ou un paiement seule. »_

---

## 2. Décision architecturale (Option 1 — "AI & MCP-Ready" dès le Sprint 1)

Plutôt que de remplacer les écrans du MVP par un chatbot textuel (moins efficace sur mobile 3G/4G pour parcourir un catalogue ou envoyer une preuve Airtel Money), nous adoptons une architecture **hybride et déterministe en 3 couches** :

```mermaid
flowchart LR
  subgraph Clients["Clients (Web Next.js / Mobile Expo / Futur WhatsApp)"]
    Omni["Omnibox C3 & Barre E1<br/>(URL collée OU langage naturel)"]
    GenUI["Cartes Generative UI<br/>(ProductCard, QuoteCard, TrackingCard)"]
  end

  subgraph API["apps/api (NestJS @nestjs/platform-node)"]
    Agent["Orchestrateur IA / Routeur d'intention"]
    MCP["Registre d'Outils MCP (@lambano/shared Zod)"]
    Catalog["CatalogProvider<br/>(Synchro E1-E10 + parseUrl C3)"]
    Pricing["PricingEngine déterministe<br/>(Tables tariff_rule & commission_tier)"]
    Orders["OrderService<br/>(10 statuts & traçabilité)"]
  end

  Omni -->|"Lien ou texte libre"| Agent
  Agent -->|"Tool Call typé (Zod)"| MCP
  MCP --> Catalog
  MCP --> Pricing
  MCP --> Orders
  MCP -->|"Payload JSON typé (zéro hallucination)"| GenUI
```

### A. Contrat d'outils MCP centralisé dans `packages/shared`

Dès le Sprint 1, chaque capacité métier exposée à l'IA est définie comme un **outil MCP** doté d'un schéma d'entrée/sortie **Zod** strict dans [`packages/shared/src/index.ts`](../../packages/shared/src/index.ts) :

| Nom de l'outil MCP    | Rôle autorisé                                 | Service backend appelé                             | Ce qu'il fait (100 % déterministe)                                                                                                                                         |
| :-------------------- | :-------------------------------------------- | :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search_catalog`      | `client`, `operator`, `admin`                 | `CatalogService` (`catalog_product`)               | Recherche dans le catalogue synchronisé (Shein, Zara, Amazon, TikTok Shop) par mots-clés, catégorie et budget max en FCFA.                                                 |
| `parse_product_url`   | `client`, `operator`, `admin`                 | `CatalogProvider.parseUrl`                         | Extrait titre, prix marchand, devise, images et poids estimé depuis une URL collée en `C3`.                                                                                |
| `simulate_quote`      | `client`, `operator`, `admin`                 | `PricingEngine` (`tariff_rule`, `commission_tier`) | Calcule un **pré-devis provisoire** en EUR (centimes) et FCFA (`1 € = 655,957 FCFA`) à partir des tarifs configurés en `A6`. Le LLM ne fait **aucun** calcul arithmétique. |
| `get_order_tracking`  | `client` (ses commandes), `operator`, `admin` | `OrderService` (`order`, `order_status_history`)   | Retourne l'état exact (parmi les 10 statuts officiels) et l'historique d'une commande `LAM-YYYY-NNNN`.                                                                     |
| `audit_order_anomaly` | `operator`, `admin`                           | `CopilotAdminService` (`A2` / `A4`)                | Signale à l'opérateur si le poids déclaré en `C3`/`C4` diverge fortement du poids moyen de la catégorie avant envoi du devis final.                                        |

### B. L'écran `C3` devient une "Omnibox Shopping & Devis"

Sans créer d'écran supplémentaire au MVP, le champ principal de l'écran **`C3 — Acheter avec un lien ou une demande`** accepte deux types de saisies :

1. **Une URL directe** (ex. `https://www.shein.com/...`) -> appelle directement `parse_product_url` + `simulate_quote` (sans même consommer de jetons LLM si l'URL est reconnue).
2. **Une demande en langage naturel** (ex. _« Je cherche une robe de soirée noire taille M sur Zara ou Shein à moins de 35 000 FCFA livrée à Libreville »_) -> l'orchestrateur traduit la phrase en appel `search_catalog` + `simulate_quote`.

### C. Réponses en "Generative UI" (Cartes interactives, pas de longs pavés de texte)

Que ce soit dans l'Omnibox `C3` ou dans un futur tiroir de chat, la réponse de l'API renvoie un tableau de **cartes UI structurées (`AiUiCardPayload`)** que le Web (Radix UI) et le Mobile (RN Reusables) affichent avec leurs vrais composants natifs :

- `product_card` : photo WebP, badge marketplace (`Shein`, `Zara`…), prix marchand, bouton **« Ajouter au panier »**.
- `provisional_quote_card` : décomposition complète en **FCFA** (prix principal) et **EUR** (secondaire), mention obligatoire _« Estimation provisoire avant pesée réelle en France »_, bouton **« Demander la validation du devis »**.
- `order_tracking_card` : barre de progression sur les 10 statuts officiels de `LAM-YYYY-NNNN`.

---

## 3. Choix technologiques retenus et conformité RGPD (Sprint 2 / 3)

Conformément à notre gouvernance technique, voici les briques retenues pour `apps/api`, `apps/web` et `apps/mobile` :

| Couche                                                     | Choix recommandé                                                                                                                                                             | Alternative                                    | Pourquoi ce choix ?                                                                                                                                                                                                                                                                                                                                                                                                    |
| :--------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Module MCP Backend (`apps/api`)**                        | **`@nestjs/mcp`** + **`@modelcontextprotocol/server`** + `zod`                                                                                                               | `@rekog/mcp-nest` (communautaire)              | **`@nestjs/mcp`** est le module officiel de l'équipe NestJS v12. Contrairement à `@rekog/mcp-nest` (qui impose Express ou Fastify), `@nestjs/mcp` supporte nativement **`@nestjs/platform-node` (`NodeAdapter`)** en _Streamable HTTP stateless_ (compatible Vercel), décore directement les providers avec `@Tool({ inputSchema })` et exécute les **Guards / Interceptors** NestJS (RBAC Better-Auth + `audit_log`). |
| **Generative UI & Streaming (`apps/web` & `apps/mobile`)** | **Vercel AI SDK (`ai` + `@ai-sdk/react`)**                                                                                                                                   | **TanStack AI** ou appels REST JSON classiques | `Vercel AI SDK` consomme directement les outils MCP et rend des cartes typées (`toolInvocations`) sur Next.js App Router et Expo, avec repli REST simple sur 3G/4G instable.                                                                                                                                                                                                                                           |
| **Modèle LLM conforme RGPD (résidence UE / Paris)**        | **1. Mistral AI (`Mistral Small` — Paris)**<br/>**2. Gemini 2.5 Flash via Vertex AI (`europe-west9` Paris)**<br/>**3. Claude Haiku 4.5 via AWS Bedrock (`eu-west-3` Paris)** | API US directes (AI Studio / Anthropic US)     | Garantit l'hébergement des traitements en **France / Union Européenne**, un **DPA RGPD** signé, et le mode **Zero Data Retention / Zéro entraînement** sur les requêtes.                                                                                                                                                                                                                                               |

### Conformité RGPD par conception (Cahier des charges v1 §18)

Pour respecter strictement le RGPD sans alourdir le parcours client :

1. **Zéro donnée personnelle (PII) envoyée au LLM** :
   - Les 5 outils MCP (`search_catalog`, `parse_product_url`, `simulate_quote`, `get_order_tracking`, `audit_order_anomaly`) ne prennent en entrée que des données **non identifiantes** : une URL marchande, une recherche produit (_« Baskets T42 »_), un poids en grammes, une ville de destination (`LIBREVILLE`), ou un numéro de commande pseudonymisé (`LAM-2026-0001`).
   - Le nom, l'e-mail, le téléphone, l'adresse exacte et les preuves de paiement Mobile Money restent strictement dans le contexte serveur NestJS (`McpContext` / session Better-Auth) et ne sont **jamais injectés dans le prompt du LLM**.
2. **Résidence des données en France / UE (`europe-west9` / `eu-west-3` / Mistral Paris)** :
   - Si l'équipe choisit **Mistral AI**, l'opérateur est français et nativement RGPD.
   - Si l'équipe choisit **Gemini 2.5 Flash** ou **Claude Haiku 4.5**, les appels passent par les endpoints européens **Google Cloud Vertex AI (`europe-west9` — Paris)** ou **AWS Bedrock (`eu-west-3` — Paris)** où le contrat entreprise garantit : _aucune conservation des prompts hors région UE_ et _aucun entraînement sur les données clients_.

---

## 4. Séquence d'exécution sans hallucination

```mermaid
sequenceDiagram
  autonumber
  actor Client as Client (Web / Mobile Expo)
  participant UI as Omnibox C3 / Chat UI
  participant API as apps/api (Orchestrateur + MCP)
  participant Cat as CatalogProvider (Cache Redis / Postgres)
  participant Price as PricingEngine (Drizzle / tariff_rule)

  Client->>UI: Colle un lien Shein OU écrit "Baskets Nike T42 livrées à Libreville"
  UI->>API: POST /api/assistant/query { input, receptionMode: "relay_point" }
  alt Entrée = URL directe détectée
    API->>Cat: MCP Tool: parse_product_url(url)
  else Entrée = Langage naturel
    API->>Cat: MCP Tool: search_catalog(query, maxPriceFcfa)
  end
  Cat-->>API: CatalogProduct (prix EUR, poids estimé g, catégorie)
  API->>Price: MCP Tool: simulate_quote(items, route: FR->GA, mode)
  Price-->>API: Devis déterministe (Centimes EUR + FCFA @ 655,957)
  API-->>UI: Cartes Generative UI (product_card + provisional_quote_card)
  UI-->>Client: Affiche la carte produit + devis en FCFA avec bouton [Confirmer la demande]
```

---

## 5. Conséquences et garde-fous

- **Positif** :
  - **0 jour de retard sur le Sprint 1** : les contrats d'outils MCP sont déjà prêts dans `@lambano/shared`, et les services du Sprint 2 (`CatalogProvider`, `PricingEngine`, `OrderService`) s'y branchent directement.
  - **100 % conforme à la règle d'or IA** : le LLM n'a aucun droit d'écriture sur les tables `order`, `quote`, `payment` ou `tariff_rule`. Toute création de devis officiel (`A4`) ou validation de paiement (`A5`) reste soumise au workflow humain et à `audit_log`.
  - **Prêt pour WhatsApp (Phase 2)** : le serveur MCP pourra être branché tel quel sur l'API WhatsApp Cloud pour permettre aux clients gabonais de demander un devis ou suivre un colis par message.
- **Points de vigilance** :
  - Toujours prévoir un **mode dégradé sans IA** : si le quota LLM est atteint ou si l'API IA est indisponible, le formulaire classique `C3` (saisie manuelle + collage de lien) continue de fonctionner à 100 %.
