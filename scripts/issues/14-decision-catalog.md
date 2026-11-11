## Decision needed from
Joseph (PO). **Needed before the end of Sprint 2 (11 Dec)**: blocks C3 auto-fill and catalog browsing in M1.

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

## Outcome
_(fill in when decided)_

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §3.A catalog matrix, §4 line 9
