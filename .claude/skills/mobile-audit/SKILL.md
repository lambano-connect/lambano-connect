---
name: mobile-audit
description: Audit web (Next.js/Tailwind v4) and mobile (Expo/NativeWind) screens for 360px viewport compatibility, touch targets, accessibility, and offline resilience per designer brief.
---

# Mobile-First 360px Audit

**Goal:** Ensure all user interfaces function flawlessly on entry-level Android smartphones (360px width) prevalent in Gabon, conforming to `docs/designer-brief.md`.

## Key Inspection Criteria

1. **Viewport Width**:
   - Design base is strictly **360 px** wide. No horizontal scrollbars allowed.
2. **Touch Targets**:
   - Buttons, inputs, and interactive chips must have a minimum tap area of **44 x 44 px**.
3. **Price Display Hierarchy**:
   - Primary: **FCFA** (bold, prominent, formatted with spaces, e.g. `12 500 FCFA`).
   - Secondary: **EUR** (smaller, muted, e.g. `19,06 €`).
4. **Order Status Badges**:
   - High contrast status badges matching the 10 official canonical states and 4 parallel states (`@lambano/shared/src/statuses.ts`):
     - Amber / Yellow (Awaiting / Verification): `REQUEST_RECEIVED`, `QUOTE_READY`, `PAYMENT_VERIFICATION`
     - Blue / Indigo (Confirmed & Logistics processing): `ORDER_CONFIRMED`, `RECEIVED_IN_FRANCE`, `IN_TRANSIT`
     - Purple / Cyan (Arrival & Relay / Last-mile): `ARRIVED_IN_GABON`, `AVAILABLE`, `OUT_FOR_DELIVERY`
     - Green (Completed): `DELIVERED`
     - Parallel Status Badges:
       - Warning / Amber: `WEIGHT_TOPUP_REQUESTED` ("Complément de paiement demandé")
       - Warning / Orange: `DISPUTE_OPEN` ("Litige ouvert")
       - Destructive / Red: `CANCELLED` ("Annulée")
       - Muted / Neutral: `REFUNDED` ("Remboursée")
5. **Network Resilience**:
   - Provide explicit loading skeletons and offline indicators for intermittent 2G/3G connections.

## Automated Verification

Run Playwright mobile viewport tests:

```bash
pnpm test:e2e
```
