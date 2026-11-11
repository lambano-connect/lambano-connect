## Decision needed from
Joseph (PO). Start KYB now: **onboarding takes 2-4 weeks**. The manual Airtel Money / MobiCash fallback (C6 + A5) ships anyway, so this is not blocking Day 1.

## Options
| PSP | Coverage | Fees | Notes |
|---|---|---|---|
| pawaPay | Gabon Airtel + Moov/MobiCash, Senegal Wave/Orange/Free, 18 countries | ~2,2-3,2 % | Direct telco, EUR/USD settlement (removes the BGFIBank prepaid-card workaround), strict KYB |
| CinetPay | CEMAC + UEMOA + cards | ~2,5-3,5 % | Easiest onboarding for African-registered entities, hosted checkout |
| NotchPay | Cameroon, CEMAC/UEMOA | ~2-3 % | Best DX; verify Gabon MobiCash (+241) USSD push in production first |

Client pays a 2 % processing fee (min 500 FCFA) to cover Mobile Money costs; it is not margin.

## Criteria
Where Lambano is legally registered (auto-entreprise, see accountant) and where the bank account is (BGFIBank Gabon today).

## To decide
- [ ] PSP chosen
- [ ] KYB documents submitted (date)

## Outcome
_(fill in when decided)_

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §3.B PSP matrix
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano_Connect_Business_Model_2026.pdf) §7 processing fee, §9 money flow, §15 legal status
