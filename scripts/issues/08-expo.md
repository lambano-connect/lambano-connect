## Contexte

Le mobile est le canal principal des clients et des opérateurs terrain : Android (**360 px d'abord**) via APK de preview EAS / Google Play, et iOS via **TestFlight** (`eas build --platform ios --profile testflight` + `eas submit`). Connexions parfois lentes au Gabon. La même application sert aux opérateurs (O1) avec des droits limités. Français uniquement, ton chaleureux et direct (tutoiement).

## Tâches

- [ ] Application Expo avec configuration EAS (`apps/mobile/eas.json`) : profils `preview` (APK Android interne) et `testflight` (build iOS + soumission automatique vers TestFlight via App Store Connect)
- [ ] Coquille de navigation : Accueil (C2), Boutique (catalogue synchronisé E1–E4, écran d'attente au Sprint 1), Mes commandes (C8), Notifications (C14), Profil (C15) ; un rôle opérateur voit l'entrée O1 à la place des onglets client
- [ ] Écran de connexion (C1) branché sur Better-Auth, jeton stocké dans SecureStore
- [ ] TanStack Query avec rafraîchissement au retour au premier plan de l'application (cible de synchro inter-appareils < 500 ms)
- [ ] États de base pour chaque écran : vide, chargement (jamais d'écran blanc), erreur avec bouton réessayer, bandeau discret de connexion lente conservant la saisie en cours
- [ ] Composant réutilisable « Parler à Lambano sur WhatsApp » (lien profond)
- [ ] Zones de toucher >= 44 px (composants RN Reusables + NativeWind)

## Critères d'acceptation

- [ ] L'APK Android s'installe sur un appareil en 360 px et le build iOS est distribué sur **TestFlight** (`pnpm --filter @lambano/mobile eas:testflight`)
- [ ] L'application reste utilisable avec un réseau bridé en 3G (états de chargement visibles)
- [ ] La connexion avec un compte opérateur affiche uniquement la vue O1

## Notes

`ITSAppUsesNonExemptEncryption: false` est préconfiguré dans `apps/mobile/app.json` pour éviter le blocage de conformité d'exportation lors de chaque envoi sur TestFlight.

## Sources

- [Périmètre du MVP (MVP_SCOPE)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) services du MVP, synchro catalogue
- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 mobile + synchro, §4 ligne 4 (Expo/EAS)
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 contraintes, §5 C1/C2/C8/C14/C15, §6 O1, §8 états, §9 principes
- [Wireframes MVP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/wireframes-mvp.md) guide de lecture
