## Decision needed from
Joseph (PO). **Needed before the end of Sprint 2 (11 Dec)**: the MVP Shop syncs products from partner marketplaces (Shein, TikTok Shop, Zara, Amazon), so this blocks the catalog (E1-E10), C3 auto-fill and M1.

## Options
| Provider | Sources | Cost | Engineering verdict |
|---|---|---|---|
| SetaLabs / RapidAPI | Shein, TikTok Shop, Zara, Amazon, ASOS | 0-29 €/mo | **Recommended for MVP**, tested at dev sync, clean JSON, cache 24 h |
| OTCommerce | Shein, Taobao, 1688, Amazon, Trendyol | ~140 €/mo min | Phase 2, defer until > 150 orders/mo (eats the whole FinOps budget) |
| CJdropshipping | CJ warehouses, AliExpress/1688 | 0 € | Free complement, no official Shein/Zara URLs |
| DSers / Importify | AliExpress / via extension | 0-35 €/mo + Shopify | Not recommended (needs a Shopify store, no headless API) |

## To decide
- [ ] Provider and plan
- [ ] Monthly cap accepted (budget 100-150 €/mo for all tools)
- [ ] First categories/partners to curate and rough product count (drives API call volume)
- [ ] Terms of use: provider's data may be displayed for resale (scraper-based APIs carry takedown risk; C3 link paste is the fallback)

## Outcome
_(fill in when decided)_

## Sources
- [MVP scope](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) catalog sync, open questions
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §3.A catalog matrix, §4 line 9
