## Context
Mobile is the main client channel: Android, **360 px first**, slow connections in Gabon. Same app serves operators (O1) with limited rights. French only, warm and direct tone (tutoiement).

## Tasks
- [ ] Expo app with EAS preview build (Android APK) produced from CI or on demand
- [ ] Navigation shell: Accueil (C2), Boutique (synced catalog, E1-E4, placeholder for now), Mes commandes (C8), Notifications (C14), Profil (C15); operator role sees the O1 entry instead of client tabs
- [ ] Login screen (C1) wired to Better-Auth, token in SecureStore
- [ ] TanStack Query with refetch on app focus (cross-device sync target < 500 ms)
- [ ] Base states per screen: empty, loading (never a blank screen), error with retry, slow-connection notice that keeps form input
- [ ] Reusable "Parler à Lambano sur WhatsApp" button (deep link)
- [ ] Touch targets >= 44 px

## Acceptance criteria
- [ ] APK installs on a 360 px Android device and logs in against the preview API
- [ ] App remains usable with network throttled to 3G (loading states visible)
- [ ] Logging in as an operator shows only the O1 entry

## Notes
Out of scope: iOS store listing (iOS users get the web PWA), multilingual.

## Sources
- [MVP scope](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) MVP services, catalog sync
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 mobile + sync, §4 line 4 (Expo/EAS)
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 constraints, §5 C1/C2/C8/C14/C15, §6 O1, §8 states, §9 principles
- [Wireframes MVP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/wireframes-mvp.md) reading guide
