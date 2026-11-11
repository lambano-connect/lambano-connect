## Context
The PO has not picked the catalog or PSP vendors yet. Strict adapter interfaces let us build Sprints 2-3 now and plug the vendor in later.

## Tasks
**CatalogProvider** (feeds C3 auto-fill and web catalog browsing)
- [ ] `parseUrl(url)` -> title, price + currency, images, merchant, optional weight/category hints, source URL
- [ ] `search(query, filters)` and `getProduct(id)` for curated categories
- [ ] Response cache in Upstash (24 h TTL; target -80 % API calls)
- [ ] `MockCatalogProvider` with fixtures for Shein, Zara, Amazon, TikTok Shop URLs

**PaymentGateway** (C6)
- [ ] `initiate({ amountFcfa, method: airtel|mobicash, msisdn, reference })`, `getStatus(id)`, `verifyWebhook(req)`
- [ ] `ManualPaymentGateway` implemented for real: transaction ID + screenshot (R2), status pending until an admin confirms in A5. Behind a feature flag
- [ ] `MockPaymentGateway` with success, failure and timeout scenarios

## Acceptance criteria
- [ ] Provider selected by env var; switching mock <-> real needs no code change outside the adapter
- [ ] Contract tests run against the mocks in CI
- [ ] Manual flow: submit proof -> admin confirms -> order moves to "Commande confirmée"

## Notes
Vendor candidates: catalog SetaLabs/RapidAPI, CJdropshipping, OTCommerce; PSP pawaPay, CinetPay, NotchPay. AI may read links and suggest a quote but never sets a price or buys: a human validates every purchase.

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §3 decision matrices and manual fallback
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano%20Connect%20%E2%80%94%20Brief%20wireframes%20%28designer%20UI%20UX%29.pdf) §5 C3, C6; §6 A5
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano_Connect_Business_Model_2026.pdf) §9 payments, §14 AI rules
- [Cahier des charges v1](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx) §12/§16 interchangeable payment service
