## Context
The PO has not picked the catalog or PSP vendors yet. Strict adapter interfaces let us build Sprints 2-3 now and plug the vendor in later.

## Tasks
**CatalogProvider** (the MVP Shop syncs products from partner marketplaces into our catalog, and keeps link paste C3)
- [ ] `listCategory(marketplace, category, cursor)` -> page of products, for batch sync into our DB
- [ ] `getProduct(marketplace, externalId)` -> fresh price/availability (re-checked before purchase)
- [ ] `parseUrl(url)` -> product for C3 auto-fill (title, price + currency, images, merchant, optional weight/category hints)
- [ ] Output mapped to the shared `CatalogProduct` schema; provider-specific fields stay inside the adapter
- [ ] Sync job design (doc + interface only this sprint): small batches via QStash/cron inside Vercel's timeout, upsert by (marketplace, externalId), mark missing products unavailable
- [ ] Response cache in Upstash (24 h TTL; target -80 % API calls)
- [ ] `MockCatalogProvider` with fixtures for Shein, Zara, Amazon, TikTok Shop (categories + URLs)

**PaymentGateway** (C6)
- [ ] `initiate({ amountFcfa, method: airtel|mobicash, msisdn, reference })`, `getStatus(id)`, `verifyWebhook(req)`
- [ ] `ManualPaymentGateway` implemented for real: transaction ID + screenshot (R2), status pending until an admin confirms in A5. Behind a feature flag
- [ ] `MockPaymentGateway` with success, failure and timeout scenarios

## Acceptance criteria
- [ ] Provider selected by env var; switching mock <-> real needs no code change outside the adapter
- [ ] Contract tests run against the mocks in CI
- [ ] Manual flow: submit proof -> admin confirms -> order moves to "Commande confirmée"

## Notes
Vendor candidates: catalog SetaLabs/RapidAPI, CJdropshipping, OTCommerce; PSP pawaPay, CinetPay, NotchPay. Synced merchant prices are indicative: the client price always comes from the pricing engine (A6). AI may read links and suggest a quote but never sets a price or buys: a human validates every purchase.

## Sources
- [MVP scope](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) catalog sync decision
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §3 decision matrices and manual fallback
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §5 C3, C6; §6 A5
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §9 payments, §14 AI rules
- [Cahier des charges v1 (legacy)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §12/§16 interchangeable payment service
