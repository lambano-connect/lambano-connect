# ADR 0003 — Stratégie d'authentification FinOps : mot de passe + e-mail/téléphone vs SMS OTP

- **Statut :** Accepté
- **Date :** 2026-12-02
- **Décideurs :** Équipe technique Lambano Connect (ticket `#6`, brief §12.3)

## Contexte

Le MVP de **Lambano Connect** cible principalement des clients au Gabon (Libreville, Owendo, Akanda) habitués au numéro de téléphone (Mobile Money, WhatsApp), sur des connexions 3G/4G mobiles parfois intermittentes.
Nous devons permettre l'inscription et la connexion **par e-mail ou par numéro de téléphone** tout en respectant strictement l'enveloppe **FinOps (100 à 150 €/mois tout compris)** et la portabilité vers un déploiement Hetzner/Docker.

Or, l'envoi de codes **SMS OTP internationaux vers le Gabon** (via Twilio, Vonage, Africa's Talking ou équivalent) coûte typiquement **0,06 € à 0,15 € par SMS** (soit 60 à 150 € pour seulement 1 000 inscriptions/connexions ou tentatives répétées), sans compter la fraude au pompage SMS (SMS pumping) sur des routes internationales. Par ailleurs, le plugin natif `phoneNumber` de Better-Auth impose par défaut une vérification OTP avant de permettre l'enregistrement du numéro (`PHONE_NUMBER_CANNOT_BE_SET`).

## Décision retenue

1. **Authentification par identifiant (téléphone E.164 ou e-mail) + mot de passe haché** dans `apps/api` (`Better-Auth` auto-hébergé + plugin interne `lambanoPhoneAuth`).
   - Les comptes peuvent s'inscrire via `POST /api/auth/sign-up/email` (avec téléphone optionnel) ou `POST /api/auth/sign-up/phone` (avec e-mail optionnel ; si omis, un alias technique non routable `@phone.lambano.internal` est généré pour satisfaire la contrainte `user.email NOT NULL UNIQUE`).
   - La connexion accepte l'e-mail (`/api/auth/sign-in/email`), le téléphone (`/api/auth/sign-in/phone`) ou un identifiant unifié (`/api/auth/sign-in/identifier`).
   - L'acceptation explicite des CGV (`cgvAccepted: true`) est obligatoire à l'inscription et horodatée dans `user.cgv_accepted_at`.
2. **Réinitialisation de mot de passe par e-mail (Resend)** via `POST /api/auth/request-password-reset` et `POST /api/auth/reset-password` (coût nul dans le palier gratuit / très faible coût FinOps par rapport au SMS).
3. **Protection contre la force brute** côté serveur : blocage temporaire HTTP `429` (`Retry-After`) après **10 échecs consécutifs de connexion** (`LoginRateLimiterService`, adossé à Upstash Redis REST / Redis TCP, avec repli mémoire en développement/test) et journalisation dans `audit_log`.
4. **Table de sessions unifiée multi-appareils (`session`)** : cookies HTTP-only pour `apps/web` (Next.js) et jetons Bearer (`bearer()`) pour `apps/mobile` (Expo `SecureStore`). La révocation d'une session (`sign-out`) ne détruit que la session courante.

## Alternatives considérées

| Option                                                | Avantages                                                                                                              | Inconvénients / Risques                                                                                                                                        | Coût estimé                                         |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Mot de passe + téléphone/e-mail (retenue)**         | Coût marginal quasi nul (0 €/MAU) ; fonctionne hors couverture SMS ; résiste au SMS pumping ; support natif Web + Expo | Nécessite de saisir un mot de passe ; les comptes inscrits sans e-mail réel doivent ajouter un e-mail dans `C15` ou passer par le support pour le reset e-mail | **~0 €/mois** (Resend gratuit ≤ 3 000 e-mails/mois) |
| **SMS OTP systématique à chaque connexion**           | Pas de mot de passe à retenir                                                                                          | Coût par SMS élevé vers le Gabon (0,06–0,15 €/SMS), risque de dérive FinOps et d'abus SMS pumping, latence opérateur                                           | **60–300+ €/mois** selon volume et attaques         |
| **SMS OTP uniquement à l'inscription + mot de passe** | Vérifie le numéro dès l'inscription                                                                                    | Ajoute une dépendance fournisseur SMS dès le J1 et reste vulnérable aux coûts sur tentatives d'inscription répétées                                            | **30–100 €/mois** + intégration fournisseur         |
| **Fournisseur Auth managé (Clerk / Auth0)**           | Clé en main                                                                                                            | Facturation MAU au-delà du palier gratuit et dépendance cloud contraire à la réversibilité Hetzner                                                             | **25–100+ €/mois** à la croissance                  |

## Conséquences

- **Positif :**
  - Maîtrise complète du budget FinOps : 0 € de coût SMS au lancement et 0 €/MAU.
  - Les clients gabonais peuvent créer un compte et se connecter avec leur numéro de téléphone sans attendre un SMS international parfois retardé.
  - Toutes les actions sensibles (`auth.login`, `auth.login_blocked`, `auth.password_reset_*`, `user.role_updated`) sont tracées dans `audit_log`.
- **Points de vigilance / Risques :**
  - Les utilisateurs inscrits uniquement par téléphone (adresse synthétique `@phone.lambano.internal`) ne peuvent pas recevoir le lien de réinitialisation par e-mail tant qu'ils n'ont pas renseigné une adresse e-mail valide dans leur profil (`C15`) ; en attendant, le support administrateur ou un futur canal WhatsApp Business API (hors MVP coûteux) prend le relais.
  - Le mot de passe exige une protection stricte contre la force brute côté API (`10` échecs consécutifs -> blocage temporaire `429`), complétée à terme si besoin par un OTP WhatsApp optionnel sur actions critiques.
