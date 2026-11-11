## Context
Neon Serverless Postgres (free tier: 0.5 GB, 190 compute h) with a branch per GitHub PR. The synced marketplace catalog will use `tsvector` full-text search (Sprint 2), so keep the Postgres extensions and ORM compatible with it.

## Tasks
- [ ] Neon project with `main` (prod) and `staging` branches; GitHub integration creating/deleting a branch per PR
- [ ] Pick Drizzle or Prisma and record the choice in `docs/adr/0001-orm.md` (criteria: serverless cold starts, migrations in CI, Better-Auth adapter support)
- [ ] First migration: Better-Auth tables + `audit_log` (actor, action, entity type/id, before/after, timestamp)
- [ ] Conventions written in the ADR: stable unique IDs for business objects, money as integer minor units + currency code, UTC timestamps, status changes stored in history tables

## Acceptance criteria
- [ ] `migrate` runs in CI against the PR branch and is idempotent
- [ ] A PR gets its own DB branch and it is deleted when the PR closes
- [ ] ADR merged

## Notes
Domain tables (tariffs, quotes, orders) come with their stories, not in this ticket.

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 data layer, §4 line 5 (Neon)
- [Cahier des charges v1 (legacy)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §15 data model, §27 rules (stable IDs, status history, audit)
