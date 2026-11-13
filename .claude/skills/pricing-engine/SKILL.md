---
name: pricing-engine
description: Validate, calculate, and unit-test Lambano Connect quotes, commission tiers, and EUR/FCFA conversions according to Business Model 2026 and ADR 0002 deterministic rules.
---

# Pricing Engine & Quote Simulation

**Goal:** Ensure 100% deterministic calculation of merchandise quotes, order pricing, and currency conversion. Under Business Model 2026 §14, the AI assistant never calculates prices freely or modifies financial tables without human confirmation.

## Key Financial Constants (Source of Truth)

- Fixed Parity Rate: **1 € = 655,957 FCFA** (exact rate, rounded to nearest FCFA integer, stored in cents in EUR).
- Implementation reference: `packages/shared/src/money.ts` and `packages/shared/src/mcp.ts`.

## Tariff & Commission Grid

1. **Merchandise Commission** (calculated on total merchant price in EUR):
   - Tier 1: `< 50 €` -> **15%** (minimum fee: **5,00 €** / 3 280 FCFA).
   - Tier 2: `50 € – 150 €` -> **12%**.
   - Tier 3: `> 150 €` -> **10%**.
2. **Air Freight (France -> Gabon)**:
   - Standard Air: **10 € / kg** (billed on real gross weight, minimum billable weight: 1.0 kg).
   - Express Air: **12 € / kg**.
3. **Handling & Packaging**:
   - Fixed fee: **2,00 € / package** (1 312 FCFA).
4. **Final Mile Delivery**:
   - Relay Point (Libreville, Owendo, Akanda): **Free (0 FCFA)**.
   - Home Delivery (Zone 1): **2 000 FCFA** (~3,05 €).
5. **Payment Processing (Mobile Money Airtel / Moov)**:
   - **2%** of total quote, with a minimum of **500 FCFA**.

## Quote Formula

```text
Total EUR = Merchandise EUR + Commission EUR + Freight EUR + Handling EUR + Delivery EUR
Total FCFA = eurCentsToFcfa(Total EUR Cents)
Processing Fee FCFA = max(500, round(Total FCFA * 0.02))
```

## Verification

Run shared money tests:

```bash
pnpm --filter @lambano/shared test
```
