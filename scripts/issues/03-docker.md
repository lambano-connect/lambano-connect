## Context
The API runs on Vercel for Day 1-90, but we promise a ~2-hour migration to a Hetzner CX32 (Coolify/Docker, ~7,50 €/mo) when a trigger is hit: jobs exceed Vercel's 10-60 s timeout, we need WebSockets/cron workers, or the Vercel bill nears 40 €/mo.

## Tasks
- [ ] Multi-stage `Dockerfile` for `apps/api` (production deps only, non-root user)
- [ ] `docker-compose.prod.yml` at repo root: `api` + `redis:7`
- [ ] Config only via env vars: standard Postgres connection string, Redis URL (ioredis / Upstash adapter), S3 endpoint for R2
- [ ] Short `docs/deploy-hetzner.md`: `docker compose up -d` + switch the `api.<domain>` DNS record in Cloudflare

## Acceptance criteria
- [ ] `docker compose -f docker-compose.prod.yml up` serves `/health` locally against a Neon branch
- [ ] No Vercel-specific runtime APIs in `apps/api` code

## Notes
Keep media on Cloudflare R2 even after migration (zero egress, faster for Gabon 3G).

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §5 cloud evolution strategy and 2-hour migration
