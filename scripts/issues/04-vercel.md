## Context
`apps/web` (Next.js) and `apps/api` (NestJS as serverless functions) deploy to Vercel with zero-config CI/CD and one preview per PR.

## Tasks
- [ ] Two Vercel projects with root directories `apps/web` and `apps/api`; skip builds when the app is unaffected (`turbo-ignore`)
- [ ] Three environments: development, preview/staging, production; env vars documented in `.env.example`
- [ ] Preview deployments point at the PR's Neon branch
- [ ] Web previews call the matching API preview (not production)

## Acceptance criteria
- [ ] Opening a PR posts web + API preview URLs
- [ ] `/health` on the API preview returns OK and reports the DB branch in use
- [ ] Production deploys only from `main`

## Notes
Hobby tier is fine during scaffolding, but **Hobby is non-commercial**: plan Vercel Pro (~18,50 €/mo) before the pilot (Month 3). Watch function timeouts (10-60 s).

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §1 stack, §4 line 3 (Vercel), §5 migration triggers
- [Cahier des charges v1](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx) §16 distinct dev/staging/prod environments
