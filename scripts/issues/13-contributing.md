## Context
Two part-time devs plus the PM: conventions must be short and written down.

## Tasks
- [ ] `CONTRIBUTING.md`: branch naming (`feat/C6-psp-adapter`, `fix/...`, `chore/...`), squash merge, "Closes #N", PR template, Definition of Done
- [ ] Team rules from the spec: no hard-coded business rules (tariffs, commissions, statuses, categories are configurable), permissions checked server-side, status changes stored in history, sensitive actions in `audit_log`
- [ ] Language: code and commits in English; UI copy in French with tutoiement
- [ ] `docs/adr/` with template + index (first ADRs: ORM, auth method)
- [ ] `.env.example` for every app, no real secrets
- [ ] Link to `docs/PROJECT_SETUP.md` for sprints and board usage

## Acceptance criteria
- [ ] A new dev can go from clone to running all three apps by following the docs only

## Sources
- [PROJECT_SETUP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/PROJECT_SETUP.md) §5 conventions
- [Cahier des charges v1](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx) §27 rules for the dev team
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano%20Connect%20%E2%80%94%20Brief%20wireframes%20%28designer%20UI%20UX%29.pdf) §3 language and tone
