## Contexte

Conformément à l'[ADR 0002 — Architecture AI-Ready : Omnibox C3, Generative Chat UI et Serveur MCP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/adr/0002-architecture-ia-chat-ui-et-mcp.md), nous préparons dès le Sprint 1 les contrats d'outils **MCP (Model Context Protocol)** et les schémas de cartes **Generative UI** dans `@lambano/shared` et `apps/api`, **sans retarder le MVP** et en respectant la règle d'or métier :

> _« L'IA assiste, extrait et prépare un pré-devis via le moteur déterministe, mais ne fixe jamais de prix librement et n'exécute jamais un achat ou un paiement seule. »_

## Tâches

**1. Contrats d'outils MCP et cartes Generative UI dans `packages/shared`**

- [x] Définir les 5 descripteurs d'outils MCP en lecture seule (`readOnly: true`) et leurs rôles autorisés (`LAMBANO_MCP_TOOLS` dans `packages/shared/src/mcp.ts`) :
  - `search_catalog` (recherche dans `catalog_product` par mots-clés, marketplace, catégorie et budget FCFA)
  - `parse_product_url` (extraction normalisée d'une URL collée en `C3`)
  - `simulate_quote` (calcul déterministe de pré-devis EUR/FCFA via le moteur tarifaire `A6`)
  - `get_order_tracking` (statut actuel parmi les 10 états officiels et chronologie `LAM-YYYY-NNNN`)
  - `audit_order_anomaly` (alerte d'écart de poids pour le copilote opérateur `A2`/`A4`)
- [x] Définir l'union discriminée `AiUiCardPayloadSchema` (`product_card`, `provisional_quote_card`, `order_tracking_card`, `weight_anomaly_alert_card`) pour un rendu natif sur Web (Radix UI) et Mobile (RN Reusables)
- [x] Implémenter `classifyOmniboxInput(rawInput)` pour router immédiatement une URL collée vers `parse_product_url` sans consommer de jetons LLM

**2. Branchement dans `apps/api` avec `@nestjs/mcp` et conformité RGPD (Sprint 2 / Sprint 3)**

- [ ] Installer le module officiel **`@nestjs/mcp`** + `@modelcontextprotocol/server` dans `apps/api` (compatible nativement avec notre `@nestjs/platform-node` `NodeAdapter` en mode _Streamable HTTP stateless_ et avec les Guards RBAC NestJS)
- [ ] Configurer le fournisseur LLM en conformité **RGPD (résidence UE — Paris)** : **Mistral AI** (Paris), **Gemini 2.5 Flash via Vertex AI (`europe-west9` Paris)** ou **Claude Haiku 4.5 via AWS Bedrock (`eu-west-3` Paris)**, avec garantie _Zero Data Retention / Zéro entraînement_ et **zéro donnée personnelle (PII)** transmise dans les prompts
- [ ] Décorer les méthodes de `CatalogProvider`, `PricingEngine` et `OrderService` avec `@Tool({ description, inputSchema })` de `@nestjs/mcp`
- [ ] Connecter le champ principal de l'écran **`C3` (Omnibox Shopping & Devis)** pour accepter soit un lien direct, soit une requête en langage naturel, avec repli automatique sur le formulaire manuel si l'IA est désactivée

## Critères d'acceptation

- [x] Tous les outils MCP de `LAMBANO_MCP_TOOLS` ont `readOnly: true` et des schémas Zod testés dans `packages/shared`
- [ ] Une URL collée en `C3` déclenche `parse_product_url` + `simulate_quote` sans appel LLM inutile
- [ ] Aucun prix affiché dans une `provisional_quote_card` n'est calculé par le LLM : 100 % des montants EUR/FCFA proviennent du `PricingEngine`
- [ ] Si le fournisseur LLM est coupé (feature flag `AI_ASSISTANT_ENABLED=false`), l'écran `C3` fonctionne à 100 % en mode lien + formulaire manuel

## Sources

- [ADR 0002 — Architecture AI-Ready : Omnibox C3, Generative Chat UI et Serveur MCP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/adr/0002-architecture-ia-chat-ui-et-mcp.md)
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §14 rôle exact de l'IA
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §5 écran C3
