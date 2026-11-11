## Context
Free tiers: Sentry 5k errors/month, PostHog 1M events/month. Needed to measure the pilot (target: 30 paid orders in 6 weeks, disputes < 5 %).

## Tasks
- [ ] Sentry in api, web and mobile with release + environment tags and source maps
- [ ] PostHog in web and mobile; funnel events: `quote_requested`, `quote_viewed`, `quote_accepted`, `payment_submitted`, `payment_confirmed`
- [ ] No PII in events or error payloads (GDPR): user ID only, no phone/email
- [ ] Disabled in local dev by default

## Acceptance criteria
- [ ] A test error from each app appears in Sentry with the right environment
- [ ] The quote funnel is visible in PostHog from a preview build

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §4 line 11 (PostHog + Sentry)
- [Business model 2026](https://github.com/lambano-connect/lambano-connect/blob/main/docs/business-model-2026.md) §15 data protection, §16 phase 1 exit criteria
- [Cahier des charges v1 (legacy)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §18 GDPR
