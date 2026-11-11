## Context
Better-Auth self-hosted in our API, backed by Neon. One session table shared by web (HTTP-only cookie) and Expo (Bearer token in SecureStore), so a user can switch devices mid-purchase.

## Tasks
- [ ] Sign-up/login by **phone or email** + password; "Mot de passe oublié" flow; acceptance of CGV recorded at sign-up (C1)
- [ ] Roles: `client`, `operator_fr`, `operator_ga`, `admin` (brief has separate France and Gabon operators; one O1 screen with limited rights)
- [ ] NestJS guard enforcing roles **server-side** on every route
- [ ] Rate limiting / brute-force protection on auth endpoints (Upstash)
- [ ] Log login, role changes and password resets to `audit_log`
- [ ] Record the decision in an ADR: SMS OTP vs password (SMS has a per-message cost not in the FinOps budget)

## Acceptance criteria
- [ ] The same account logs in on web and mobile; logging out on one revokes that session only
- [ ] A `client` token gets 403 on an admin route (tested)
- [ ] 10 failed logins in a row are throttled

## Notes
Login method (phone + SMS code vs email) is listed in the brief as "to decide with the developers".

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §1 auth + cross-platform sync
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano%20Connect%20%E2%80%94%20Brief%20wireframes%20%28designer%20UI%20UX%29.pdf) §3 users, §5 C1, §12.3
- [Cahier des charges v1](https://github.com/lambano-connect/lambano-connect/blob/main/docs/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx) §4 roles, §18 security
