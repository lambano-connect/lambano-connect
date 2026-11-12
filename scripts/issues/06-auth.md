## Contexte

Better-Auth auto-hébergé dans notre API et adossé à Neon. Une table de sessions unique est partagée entre le web (cookie HTTP-only) et Expo (jeton Bearer dans SecureStore), afin qu'un utilisateur puisse changer d'appareil en cours d'achat.

## Tâches

- [ ] Inscription/connexion par **téléphone ou e-mail** + mot de passe ; parcours « Mot de passe oublié » ; acceptation des CGV enregistrée à l'inscription (C1)
- [ ] Rôles : `client`, `operator_fr`, `operator_ga`, `admin` (le brief distingue l'opérateur France et l'opérateur Gabon ; une seule vue O1 avec droits limités)
- [ ] Garde NestJS vérifiant les rôles **côté serveur** sur chaque route
- [ ] Limitation de débit (rate limiting) / protection force brute sur les routes d'authentification (Upstash)
- [ ] Journaliser les connexions, changements de rôle et réinitialisations de mot de passe dans `audit_log`
- [ ] Documenter la décision dans un ADR : code SMS OTP vs mot de passe (le SMS a un coût par message non prévu au budget FinOps)

## Critères d'acceptation

- [ ] Le même compte se connecte sur le web et sur mobile ; la déconnexion sur l'un ne révoque que cette session
- [ ] Un jeton `client` reçoit une erreur 403 sur une route admin (testé automatiquement)
- [ ] 10 échecs de connexion consécutifs sont bloqués temporairement

## Notes

Le mode de connexion (téléphone + code SMS vs e-mail) fait partie des points à trancher avec les développeurs dans le brief (§12.3).

## Sources

- [Feuille de route 90 jours & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 auth + synchro multi-plateformes
- [Brief designer UI/UX](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §3 utilisateurs, §5 C1, §12.3
- [Cahier des charges v1 (historique)](https://github.com/lambano-connect/lambano-connect/blob/main/docs/cahier-des-charges-v1.md) §4 rôles, §18 sécurité
