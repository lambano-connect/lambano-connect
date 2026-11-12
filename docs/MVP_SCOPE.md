# MVP scope - Lambano Connect (90 days)

Decision log for what the MVP is. When documents disagree, this file wins.

## Source of truth (most recent first)

1. **This file** (Nov 2026, after the dev sync)
2. [roadmap-90-days-finops.md](roadmap-90-days-finops.md): stack, milestones, vendors, costs
3. [designer-brief.md](designer-brief.md) + [wireframes-mvp.md](wireframes-mvp.md): screens C1-C15, A1-A8, O1, statuses, UX rules
4. [business-model-2026.md](business-model-2026.md): tariffs, commissions, payment flow, business rules
5. [cahier-des-charges-v1.md](cahier-des-charges-v1.md): **legacy, B2B-first**. Scope superseded; still the reference for cross-cutting rules (permissions, documents, data model, security/GDPR, AI principles, dev-team rules §27)

Later phases, not in the MVP: Lambano Business (B2B), [Lambano Voyageur](lambano-voyageur-wireframes.md), Dakar routes, native iOS, multilingual, card payments.

## MVP services

| Service     | What the client does                                                                                                                        | Screens           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **Shop**    | (a) Browses a catalog synced from partner marketplaces, adds to cart, gets a quote; or (b) pastes a product link / describes a product (C3) | E1-E10, C3, C5-C7 |
| **Send**    | Ships a parcel they already have                                                                                                            | C4, C5-C7         |
| **Suivi**   | Tracks orders, pays weight top-ups, reports problems                                                                                        | C8-C10, C12-C14   |
| Admin / Ops | Validates quotes, confirms payments, edits tariffs, handles parcels                                                                         | A1-A8, O1         |

## Decision: marketplace product sync is in the MVP

The designer brief (Oct 2026) only had link paste and moved product suggestions to V2. **That is superseded:** the MVP Shop also includes a browsable catalog fed by products synced from partner marketplaces (Shein, TikTok Shop, Zara, Amazon). Link paste (C3) stays for anything not in the catalog.

How it works:

- **Provider behind an adapter.** Sync goes through the `CatalogProvider` interface (#11). The vendor is a PO decision (#14); SetaLabs / RapidAPI is the engineering recommendation for the MVP.
- **Synced into our DB.** Curated categories are imported into Postgres (Neon) and searched with `tsvector` full-text search. Provider responses are cached in Upstash for 24 h to cut API calls.
- **Merchant price is not the client price.** A synced product shows the merchant price as an indication. The client always gets a full Lambano quote (product + purchase commission + transport + packaging + delivery, valid 48 h) before paying, computed by the pricing engine (A6) from configurable tariffs.
- **Weight is estimated.** Catalog weight comes from the provider or a category default; the real weight is measured in France (O1) and the weight-gap rule applies (top-up C10 above 10 %).
- **A human validates every purchase.** The price and availability are re-checked by an operator before buying. Sync never buys and never sets a final price.
- **Cart is server-side**, keyed by user, shared between web and mobile (E6 -> C5 quote).
- **Jobs fit serverless limits.** Sync runs in small batches (QStash / cron) inside Vercel's function timeout. Outgrowing that is the documented trigger to move the API and workers to Hetzner (roadmap §5).

## Web store screens E1-E10

The roadmap references E1-E10 but no document defines them yet. Known from the roadmap: **E1-E4 = curated category browsing**, **E6 = cart**. The list below is a **proposal to confirm with the designer**:

| ID     | Screen                                                                       | Status                        |
| ------ | ---------------------------------------------------------------------------- | ----------------------------- |
| E1     | Store home: partner stores and featured categories                           | from roadmap (E1-E4 browsing) |
| E2     | Category listing                                                             | from roadmap (E1-E4 browsing) |
| E3     | Search results + filters                                                     | from roadmap (E1-E4 browsing) |
| E4     | Product page (photos, merchant price, size/colour, estimated total to Gabon) | from roadmap (E1-E4 browsing) |
| E5     | _to define_                                                                  |                               |
| E6     | Cart (server-side, multi-device)                                             | from roadmap                  |
| E7-E10 | _to define_                                                                  |                               |

## Open questions for the PO

- Which categories and partners to curate first, and how many products.
- Terms of use: confirm the chosen provider's data use is allowed for resale display (scraper-based APIs carry a takedown risk). Link paste (C3) is the fallback.
- How often prices are refreshed, and what the client sees when a product disappears or its price changes after the quote.
