## Contexte

Le mobile est le canal principal des clients : Android, **360 px d'abord**, connexions parfois lentes au Gabon. La même application sert aux opérateurs (O1) avec des droits limités. Français uniquement, ton chaleureux et direct (tutoiement).

## Tâches

- [ ] Application Expo avec build de prévisualisation EAS (APK Android) généré en CI ou à la demande
- [ ] Coquille de navigation : Accueil (C2), Boutique (catalogue synchronisé E1–E4, écran d'attente au Sprint 1), Mes commandes (C8), Notifications (C14), Profil (C15) ; un rôle opérateur voit l'entrée O1 à la place des onglets client
- [ ] Écran de connexion (C1) branché sur Better-Auth, jeton stocké dans SecureStore
- [ ] TanStack Query avec rafraîchissement au retour au premier plan de l'application (cible de synchro inter-appareils < 500 ms)
- [ ] États de base pour chaque écran : vide, chargement (jamais d'écran blanc), erreur avec bouton réessayer, bandeau discret de connexion lente conservant la saisie en cours
- [ ] Composant réutilisable « Parler à Lambano sur WhatsApp » (lien profond)
- [ ] Zones de toucher >= 44 px

## Critères d'acceptation

- [ ] L'APK s'installe sur un appareil Android en 360 px et se connecte à l'API de preview
- [ ] L'application reste utilisable avec un réseau bridé en 3G (états de chargement visibles)
- [ ] La connexion avec un compte opérateur affiche uniquement la vue O1

## Notes

Hors périmètre MVP : fiche App Store iOS (les utilisateurs iOS passent par la PWA web), multilingue.

## Sources

- [Périmètre du MVP (MVP_SCOPE)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) services du MVP, synchro catalogue
- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 mobile + synchro, §4 ligne 4 (Expo/EAS)
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 contraintes, §5 C1/C2/C8/C14/C15, §6 O1, §8 états, §9 principes
- [Wireframes MVP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/wireframes-mvp.md) guide de lecture
