---
name: mcp-builder
description: Design, implement, and validate AI-Ready MCP tools and Generative UI cards in packages/shared and apps/api conforming to ADR 0002 and GDPR compliance.
---

# Lambano MCP & AI-Ready Architecture

**Goal:** Implement and extend MCP tools and Generative UI cards per `docs/adr/0002-architecture-ia-chat-ui-et-mcp.md` and Sprint 1/2 roadmap.

## The 5 Core MCP Tools

All tools are strictly `readOnly: true` in `packages/shared/src/mcp.ts`:

1. `search_catalog`: Search imported products (`Shein`, `Zara`, `Amazon`, `TikTok Shop`) by category, keywords, and max budget in FCFA.
2. `parse_product_url`: Extract normalized metadata from a pasted URL in Omnibox C3.
3. `simulate_quote`: Deterministic price simulation via PricingEngine (A6).
4. `get_order_tracking`: Retrieve current status and timeline for `LAM-YYYY-NNNN`.
5. `audit_order_anomaly`: Operator alert for weight discrepancies during triage (A2/A4).

## Generative UI Card Schemas

- `product_card`: Rendered natively on Web (Radix UI) and Mobile (RN Reusables).
- `provisional_quote_card`: FCFA + EUR breakdown with mandatory disclaimer.
- `order_tracking_card`: 10-step visual progress bar.
- `weight_anomaly_alert_card`: Operator discrepancy notification.

## Omnibox Routing Logic

Always use `classifyOmniboxInput(rawInput)`:

- If input matches `https?://...` -> Route directly to `parse_product_url` (0 LLM tokens).
- If natural language -> Route to `search_catalog` + `simulate_quote`.

## GDPR Safeguards

- Zero PII (no names, phones, delivery addresses) sent in LLM prompts.
- EU Paris endpoints only (Mistral Paris, Vertex AI europe-west9, Bedrock eu-west-3).

## Verification

```bash
pnpm --filter @lambano/shared test
```
