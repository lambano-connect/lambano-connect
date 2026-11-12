# Lambano Connect — Cahier des charges global (Produit & Développement)

_Version 1.0 — Vision produit, architecture fonctionnelle, MVP et roadmap_

> [!WARNING]
> **Document historique (v1.0, orienté B2B).** Pour le périmètre du MVP, il est remplacé par le MVP B2C Shop / Send / Suivi (voir [MVP_SCOPE.md](MVP_SCOPE.md), [designer-brief.md](designer-brief.md), [roadmap-90-days-finops.md](roadmap-90-days-finops.md)). Il reste la référence pour les règles transverses non couvertes ailleurs : rôles et permissions côté serveur (§4), documents (§13), messagerie (§14), modèle de données (§15), architecture technique (§16), sécurité & RGPD (§18), principes IA (§19), principes UX (§20), statuts (§22), décisions à valider (§26) et règles pour l'équipe de développement (§27).
> Original : [originals/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx](originals/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx)

| Attribut     | Valeur                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------- |
| **Produit**  | Lambano Connect                                                                          |
| **Nature**   | Plateforme digitale de commerce, sourcing, intermédiation et logistique Europe ↔ Afrique |
| **Modules**  | Connect / Shop / Business / Logistics / Account / Admin                                  |
| **Publics**  | Particuliers, entreprises, fournisseurs, partenaires logistiques, équipe Lambano         |
| **Priorité** | Construire une architecture modulaire permettant de lancer progressivement les services  |

---

## 1. Vision de Lambano Connect

Lambano Connect est la plateforme digitale qui centralise les services de Lambano autour de l’achat, du sourcing, de l’intermédiation commerciale, du transport et du suivi des opérations entre l’Europe et l’Afrique.

L’objectif n’est pas de créer plusieurs applications indépendantes, mais un seul écosystème avec un compte utilisateur commun, une base de données commune, un système de paiement/documentation commun et des modules spécialisés.

**Principe directeur :** Un utilisateur doit pouvoir passer d’un service à l’autre sans recréer son compte ni ressaisir inutilement ses informations.

### Architecture fonctionnelle cible

| Module                | Rôle                                                                      | Priorité                               |
| --------------------- | ------------------------------------------------------------------------- | -------------------------------------- |
| **Lambano Connect**   | Compte, dashboard, navigation, notifications, centre de documents         | MVP                                    |
| **Lambano Shop**      | Recherche/achat de produits et gestion de commandes                       | V1 _(avancé au MVP après synchro dev)_ |
| **Lambano Business**  | Sourcing B2B, appels d’offres fournisseurs, négociation et intermédiation | V2                                     |
| **Lambano Logistics** | Transport, transit, suivi colis et livraison                              | MVP / V1                               |
| **Lambano Account**   | Profil, adresses, moyens de paiement, factures et préférences             | MVP                                    |
| **Lambano Admin**     | Back-office opérationnel et pilotage global                               | MVP                                    |
| **IA & Automation**   | Assistants, recommandations, automatisation des tâches                    | V2/V3                                  |

---

## 2. Objectifs produit

- Digitaliser les opérations actuellement gérées manuellement par Lambano.
- Centraliser les clients, fournisseurs, commandes, missions, documents, paiements et expéditions.
- Permettre aux entreprises de demander un sourcing et de suivre leur mission de bout en bout.
- Permettre à Lambano de gérer plusieurs fournisseurs et plusieurs dossiers simultanément.
- Donner une visibilité claire sur le statut et les prochaines actions de chaque opération.
- Créer une architecture suffisamment modulaire pour ajouter de nouveaux services sans reconstruire l’application.
- Préparer l’intégration future d’agents IA pour automatiser une partie du sourcing, des comparaisons et du suivi.

---

## 3. Périmètre du produit

| Inclus                              | Non prioritaire au lancement                                      |
| ----------------------------------- | ----------------------------------------------------------------- |
| Comptes utilisateurs et entreprises | Marketplace totalement ouverte à tous les vendeurs                |
| Demandes de sourcing                | IA autonome prenant des décisions commerciales                    |
| Gestion fournisseurs                | Crédit / financement des achats                                   |
| Devis et propositions               | Garantie de qualité ou de livraison                               |
| Commandes et documents              | Gestion comptable complète d’un ERP                               |
| Transport et suivi                  | Déploiement international de tous les transporteurs dès le départ |
| Paiement des frais Lambano          | Portefeuille financier complexe                                   |
| Back-office Lambano                 | Automatisation 100 % sans validation humaine                      |

---

## 4. Utilisateurs et rôles

| Rôle                                    | Droits principaux                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------- |
| **Client particulier**                  | Shop, commandes, suivi, documents, profil                                    |
| **Client entreprise**                   | Business, demandes de sourcing, propositions, commandes, documents, factures |
| **Administrateur Lambano**              | Accès complet au back-office                                                 |
| **Opérateur Lambano**                   | Gestion des missions et opérations selon permissions                         |
| **Agent sourcing**                      | Recherche fournisseurs, demandes de devis, collecte d’offres                 |
| **Fournisseur**                         | Profil, demandes reçues, devis, documents, commandes                         |
| **Transitaire / partenaire logistique** | Dossiers transport attribués, documents, statuts, suivi                      |

> [!IMPORTANT]
> Les permissions doivent être gérées côté serveur et non uniquement masquées dans l’interface.

---

## 5. Architecture générale de navigation

| Navigation principale | Contenu                                                 |
| --------------------- | ------------------------------------------------------- |
| **Accueil**           | Résumé des services et accès rapides                    |
| **Shop**              | Produits, panier, commandes                             |
| **Business**          | Nouvelle demande, missions, propositions, fournisseurs  |
| **Logistics**         | Expéditions, suivi, historique                          |
| **Messages**          | Échanges avec Lambano et partenaires autorisés          |
| **Documents**         | Devis, factures, contrats, preuves, documents transport |
| **Notifications**     | Alertes et actions à effectuer                          |
| **Compte**            | Profil, entreprise, adresses, préférences, sécurité     |

---

## 6. Lambano Shop

Lambano Shop constitue la partie orientée achat. Elle doit être pensée comme un module indépendant mais connecté aux comptes, commandes et opérations logistiques.

### Fonctionnalités

- Catalogue / catégories.
- Fiche produit.
- Recherche et filtres.
- Panier.
- Demande de commande.
- Adresse de livraison.
- Récapitulatif avant validation.
- Paiement selon le modèle commercial retenu.
- Confirmation de commande.
- Suivi de commande.
- Historique des commandes.

### Évolution possible

- Recommandations personnalisées.
- Listes favorites.
- Commandes récurrentes.
- Agent IA capable de construire un panier à partir d’un besoin exprimé en langage naturel.

---

## 7. Lambano Business — module B2B

Lambano Business est un service d’intermédiation et de sourcing B2B. Lambano n’est pas le vendeur du produit : la vente commerciale se fait entre l’entreprise cliente et le fournisseur. Lambano facture son service d’intermédiation et peut coordonner les étapes logistiques.

### Parcours métier de référence

1. L’entreprise crée une demande.
2. Lambano qualifie le besoin.
3. Lambano valide le périmètre de la mission et, si nécessaire, le mandat d’intermédiation.
4. Lambano recherche des fournisseurs adaptés.
5. Les fournisseurs sont contactés et invités à proposer une offre.
6. Les offres sont collectées et contrôlées.
7. Lambano compare les offres et négocie si nécessaire.
8. Une proposition comparative est présentée au client.
9. Le client choisit une offre.
10. L’entreprise et le fournisseur concluent la vente / commande.
11. Le client paie le fournisseur directement dans le modèle MVP.
12. Lambano facture séparément ses frais de service/intermédiation.
13. La production et la préparation sont suivies.
14. La logistique et le transit sont organisés.
15. La livraison est suivie.
16. La mission est clôturée et archivée.

### Objet d’une demande Business

| Champ                   | Exemple                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| **Produit**             | Chaussures, mobilier, équipements, packaging…                                              |
| **Quantité**            | 500 unités                                                                                 |
| **Budget cible**        | Montant indicatif                                                                          |
| **Pays d’achat**        | France, Chine, Turquie…                                                                    |
| **Pays de destination** | Gabon, Sénégal…                                                                            |
| **Délai souhaité**      | Date / délai                                                                               |
| **Spécifications**      | Dimensions, matières, couleurs, normes…                                                    |
| **Documents**           | Cahier des charges, photos, références                                                     |
| **Statut**              | Brouillon / Qualification / Sourcing / Offres / Proposition / Commandé / Expédié / Terminé |

### Comparateur d’offres

Le client doit pouvoir comparer les offres sur une même interface.

| Élément             | Affichage                        |
| ------------------- | -------------------------------- |
| **Fournisseur**     | Nom + statut vérifié             |
| **Prix produit**    | Montant + devise                 |
| **MOQ**             | Quantité minimale                |
| **Délai**           | Production / disponibilité       |
| **Transport**       | Estimation séparée               |
| **Taxes / droits**  | Estimation séparée si disponible |
| **Frais Lambano**   | Ligne séparée                    |
| **Total estimatif** | Total transparent                |
| **Observations**    | Notes de Lambano                 |

### Règle de facturation

La commission d’intermédiation doit être configurable dans le back-office. Elle ne doit pas être codée en dur. Le calcul peut être basé sur la valeur de la marchandise, avec des paliers ou des frais fixes selon la politique commerciale.

_Exemple de logique :_ frais de dossier + commission configurable sur la valeur marchandise. Les transports, taxes et droits doivent rester identifiables séparément.

---

## 8. Lambano Logistics

Ce module centralise la partie transport et livraison. Il peut être utilisé après une commande Shop ou dans le cadre d’une mission Business.

- Création d’un dossier d’expédition.
- Origine / destination.
- Type de colis ou marchandise.
- Poids / volume.
- Documents transport.
- Transitaire ou partenaire affecté.
- Numéro de suivi.
- Statuts de transport.
- Historique des événements.
- Notifications client.
- Preuve de livraison.

| Statut type        | Description                     |
| ------------------ | ------------------------------- |
| **À préparer**     | Dossier créé                    |
| **En préparation** | Marchandise en préparation      |
| **Expédié**        | Départ confirmé                 |
| **En transit**     | Transport en cours              |
| **Arrivé**         | Arrivée au pays / hub           |
| **En douane**      | Formalités en cours             |
| **En livraison**   | Dernier kilomètre               |
| **Livré**          | Preuve de livraison enregistrée |
| **Incident**       | Problème nécessitant une action |

---

## 9. Lambano Account

- Création de compte par e-mail / téléphone.
- Connexion et récupération de compte.
- Profil personnel.
- Profil entreprise avec raison sociale, coordonnées et informations légales.
- Adresses multiples.
- Documents d’entreprise.
- Historique des commandes et missions.
- Factures.
- Préférences de notifications.
- Sécurité et gestion des sessions.

---

## 10. Lambano Admin — back-office

Le back-office est le centre opérationnel de Lambano.

| Section                   | Fonctions                                          |
| ------------------------- | -------------------------------------------------- |
| **Dashboard**             | CA, missions, commandes, expéditions, alertes, KPI |
| **Clients**               | Fiches, historique, documents, statut              |
| **Entreprises**           | Fiches B2B, demandes, missions, facturation        |
| **Missions Business**     | Pipeline, tâches, offres, négociation, clôture     |
| **Fournisseurs**          | Base fournisseurs, vérification, historique        |
| **Shop**                  | Produits, commandes, clients                       |
| **Logistics**             | Expéditions, partenaires, incidents                |
| **Facturation**           | Frais Lambano, factures, statuts de paiement       |
| **Documents**             | Contrats, devis, justificatifs, archives           |
| **Messages**              | Conversations et suivi                             |
| **Utilisateurs & droits** | Rôles, permissions, accès                          |
| **Paramètres**            | Commissions, statuts, notifications, catégories    |

### Pipeline Business (Vue Kanban recommandée)

| Colonne                | Action principale             |
| ---------------------- | ----------------------------- |
| **Nouvelles demandes** | Qualifier                     |
| **Qualification**      | Valider le besoin             |
| **Mandat à signer**    | Faire accepter les conditions |
| **Sourcing**           | Rechercher / contacter        |
| **Offres reçues**      | Comparer / vérifier           |
| **Négociation**        | Optimiser les conditions      |
| **Proposition client** | Envoyer les options           |
| **Commande**           | Suivre la vente               |
| **Logistique**         | Suivre transport              |
| **Terminé**            | Archiver                      |
| **Litige**             | Traiter un problème           |
| **Annulé**             | Clôturer avec motif           |

---

## 11. Espace fournisseur

- Création ou invitation d’un fournisseur.
- Fiche fournisseur : identité, pays, catégories, coordonnées.
- Statut de vérification.
- Demandes de sourcing reçues.
- Réponse à une demande.
- Prix, MOQ, délais et conditions.
- Ajout de documents et photos.
- Messages.
- Historique des commandes / collaborations.

_Le fournisseur ne doit voir que les demandes, documents et échanges qui lui sont attribués._

---

## 12. Paiements et facturation

Pour le MVP Business, Lambano agit comme intermédiaire et ne doit pas avancer le montant de la marchandise ni devenir propriétaire du stock.

| Flux                         | MVP                                                 |
| ---------------------------- | --------------------------------------------------- |
| **Entreprise → Fournisseur** | Paiement direct entre les parties                   |
| **Entreprise → Lambano**     | Paiement des frais d’intermédiation / service       |
| **Transport / transit**      | Facturation selon le partenaire et le modèle retenu |
| **Lambano → fournisseur**    | Pas de paiement de marchandise dans le modèle MVP   |

Les moyens de paiement doivent être conçus comme un service interchangeable afin de pouvoir intégrer ultérieurement un PSP adapté.

---

## 13. Documents et contrats

- Mandat d’intermédiation.
- Devis / proposition commerciale.
- Bon de commande / documents fournisseur.
- Facture Lambano.
- Preuves de paiement si fournies.
- Documents de transport.
- Documents douaniers si disponibles.
- Preuve de livraison.
- Pièces d’identité ou documents entreprise selon besoin.

_Chaque document doit être rattaché à un utilisateur, une entreprise, une mission, une commande ou une expédition._

---

## 14. Messagerie et notifications

- Conversation client ↔ Lambano.
- Conversation Lambano ↔ fournisseur.
- Conversation Lambano ↔ partenaire logistique.
- Pièces jointes.
- Notifications push / e-mail selon configuration.
- Notifications d’actions requises.
- Journal des événements importants.

_Un client ne doit pas automatiquement accéder aux coordonnées directes d’un fournisseur avant l’étape prévue par le processus d’intermédiation._

---

## 15. Modèle de données — première base

| Entité              | Relations principales                                |
| ------------------- | ---------------------------------------------------- |
| **User**            | Entreprise, rôles, sessions, notifications           |
| **Company**         | Users, missions, commandes, factures, documents      |
| **Product**         | Catégorie, fournisseur, commandes                    |
| **Order**           | Client, produits, paiement, expédition               |
| **BusinessRequest** | Company, mission, documents                          |
| **BusinessMission** | Request, fournisseurs, offres, proposition, commande |
| **Supplier**        | Offres, missions, documents, messages                |
| **SupplierOffer**   | Mission, fournisseur, prix, délais, conditions       |
| **Proposal**        | Mission, offres sélectionnées, frais Lambano         |
| **Shipment**        | Order/Mission, transitaire, événements               |
| **Invoice**         | Company/User, mission/order, lignes, paiement        |
| **Document**        | User/Company/Mission/Order/Shipment                  |
| **Message**         | Conversation, utilisateurs, pièces jointes           |
| **Notification**    | User, événement, statut lu/non lu                    |
| **AuditLog**        | Utilisateur, action, objet, date                     |

---

## 16. API et architecture technique

Les développeurs doivent privilégier une architecture modulaire et API-first.

- Frontend web responsive ; application mobile possible selon stratégie de lancement.
- Backend séparé du frontend.
- API REST ou GraphQL selon choix technique de l’équipe.
- Authentification sécurisée avec gestion des rôles.
- Base de données relationnelle recommandée pour les opérations transactionnelles.
- Stockage objet pour les documents et médias.
- Service de notifications découplé.
- Service de paiement interchangeable.
- Service de tracking logistique interchangeable.
- Journalisation des actions sensibles.
- Environnements distincts : développement, staging, production.

---

## 17. API métier indicative

| Domaine           | Endpoints indicatifs                                           |
| ----------------- | -------------------------------------------------------------- |
| **Auth**          | `/auth/register`, `/auth/login`, `/auth/refresh`               |
| **Users**         | `/users`, `/users/me`                                          |
| **Companies**     | `/companies`, `/companies/:id`                                 |
| **Shop**          | `/products`, `/cart`, `/orders`                                |
| **Business**      | `/business/requests`, `/business/missions`, `/business/offers` |
| **Suppliers**     | `/suppliers`, `/suppliers/:id`                                 |
| **Logistics**     | `/shipments`, `/shipments/:id/events`                          |
| **Documents**     | `/documents`                                                   |
| **Messages**      | `/conversations`, `/messages`                                  |
| **Payments**      | `/payments`, `/invoices`                                       |
| **Notifications** | `/notifications`                                               |

---

## 18. Sécurité et conformité

- HTTPS partout.
- Mots de passe hashés et jamais stockés en clair.
- Contrôle d’accès côté backend.
- Validation des fichiers uploadés.
- Limitation de taille et de type des pièces jointes.
- Protection contre brute force et abus d’API.
- Logs des actions sensibles.
- Sauvegardes régulières.
- Politique de conservation des données à définir.
- Prévoir les exigences RGPD applicables aux utilisateurs européens.
- Séparer clairement les responsabilités contractuelles entre Lambano, client, fournisseur et transporteur.

---

## 19. IA et automatisations — roadmap

L’IA ne doit pas être une dépendance critique du MVP. Elle doit être ajoutée progressivement.

- Assistant de création de demande Business à partir d’un texte libre.
- Extraction automatique des spécifications d’un cahier des charges.
- Recherche et présélection de fournisseurs.
- Comparaison automatique des devis.
- Détection des incohérences de prix, MOQ ou délais.
- Génération d’une synthèse comparative pour le client.
- Assistant de suivi des missions.
- Agent capable de préparer un panier Shop.
- Notifications intelligentes et relances automatiques.

_Toute décision commerciale importante doit rester validée par un humain tant que le système n’est pas suffisamment contrôlé._

---

## 20. Principes UX/UI

- Interface premium, simple et rassurante.
- Une hiérarchie claire entre achat, Business et Logistics.
- Statut toujours visible sur une commande ou mission.
- Actions principales accessibles en 1 à 2 clics depuis le dashboard.
- Timeline pour les opérations longues.
- Comparateurs lisibles pour les offres fournisseurs.
- Documents accessibles sans chercher dans plusieurs écrans.
- Responsive desktop / tablette / mobile.
- Système de design centralisé pour permettre l’évolution rapide du produit.
- Direction visuelle de référence : identité Lambano Connect existante, avec dominante noir/blanc et accents magenta/pink, à formaliser dans un design system Figma.

---

## 21. Notifications

| Événement                      | Client | Lambano | Fournisseur  |
| ------------------------------ | ------ | ------- | ------------ |
| **Nouvelle demande**           | ✓      | ✓       | —            |
| **Nouvelle offre fournisseur** | —      | ✓       | —            |
| **Proposition prête**          | ✓      | ✓       | —            |
| **Action client requise**      | ✓      | ✓       | —            |
| **Commande confirmée**         | ✓      | ✓       | ✓            |
| **Expédition**                 | ✓      | ✓       | —            |
| **Incident logistique**        | ✓      | ✓       | Selon besoin |
| **Mission terminée**           | ✓      | ✓       | —            |

---

## 22. États et transitions

Les statuts doivent être gérés comme des valeurs métier centralisées afin d’éviter les incohérences entre frontend, backend et notifications.

- `Brouillon` → `Soumise` → `Qualification` → `En cours`.
- `En cours` → `En attente client` / `En attente fournisseur`.
- `Offres reçues` → `Proposition` → `Acceptée` / `Refusée`.
- `Acceptée` → `Commandée` → `Expédiée` → `Livrée` → `Terminée`.
- À tout moment : `Annulée` ou `Litige` lorsque les règles métier le permettent.

---

## 23. MVP recommandé (Cahier des charges initial v1)

| Fonction                               | Priorité |
| -------------------------------------- | -------- |
| Authentification + comptes             | P0       |
| Dashboard                              | P0       |
| Lambano Business — demandes            | P0       |
| Lambano Business — missions / pipeline | P0       |
| Fournisseurs + offres                  | P0       |
| Propositions comparatives              | P0       |
| Frais Lambano + facturation            | P0       |
| Documents                              | P0       |
| Messagerie                             | P0       |
| Notifications                          | P0       |
| Logistics — suivi manuel / événements  | P0       |
| Shop catalogue + panier + commande     | P1       |
| Paiement intégré avancé                | P1       |
| Tracking transporteur automatique      | P1       |
| Application mobile native              | P2       |
| IA sourcing                            | P2       |

---

## 24. Roadmap produit

| Phase             | Objectif                                                                                |
| ----------------- | --------------------------------------------------------------------------------------- |
| **Phase 0**       | UX, architecture, base de données, design system, règles métier                         |
| **Phase 1 — MVP** | Compte + Business + fournisseurs + documents + facturation + logistique de base + admin |
| **Phase 2**       | Shop + paiement + tracking transporteurs + amélioration messagerie                      |
| **Phase 3**       | Automatisations + IA + recommandations + expérience mobile                              |
| **Phase 4**       | Marketplace / partenaires / expansion géographique selon validation business            |

---

## 25. Critères d’acceptation MVP

- Un utilisateur peut créer son compte et compléter son profil.
- Une entreprise peut créer une demande Business complète.
- L’équipe Lambano peut transformer une demande en mission.
- Lambano peut ajouter plusieurs fournisseurs à une mission.
- Chaque fournisseur peut recevoir une demande et soumettre une offre.
- Lambano peut comparer les offres.
- Lambano peut générer une proposition client.
- Le client peut accepter ou refuser la proposition.
- Lambano peut générer sa facture de service.
- Une commande / opération peut être reliée à une expédition.
- Le client peut suivre les statuts de son opération.
- Les documents sont accessibles selon les permissions.
- Les notifications sont déclenchées par les événements importants.
- Toutes les actions critiques sont journalisées.
- L’administrateur peut gérer utilisateurs, fournisseurs, missions, commandes, documents et paramètres.

---

## 26. Décisions à valider avant développement

- Technologie frontend / backend / base de données.
- Choix du prestataire de paiement.
- Choix des solutions de tracking logistique.
- Politique définitive de commissions et frais de dossier.
- Règles contractuelles d’intermédiation et de non-contournement.
- Process de vérification des fournisseurs.
- Pays et corridors logistiques du lancement.
- Politique de gestion des litiges.
- Niveau de KYC/KYB nécessaire pour les entreprises et fournisseurs.
- Canaux de notification : e-mail, SMS, push, WhatsApp selon faisabilité.
- Stratégie mobile : PWA, responsive web ou application native.

---

## 27. Règles importantes pour l’équipe de développement

- Ne pas coder les règles commerciales critiques en dur : commissions, statuts, catégories et paramètres doivent être configurables.
- Ne pas créer Business, Shop et Logistics comme trois bases indépendantes.
- Toute opération doit pouvoir être reliée à un utilisateur et, lorsque pertinent, à une entreprise.
- Les permissions doivent être vérifiées côté serveur.
- Les changements de statut doivent être historisés.
- Les documents doivent être sécurisés et contrôlés.
- Prévoir des identifiants uniques et stables pour les objets métier.
- Prévoir l’internationalisation des devises, langues et pays dès l’architecture.
- Prévoir la possibilité d’ajouter de nouveaux partenaires logistiques et moyens de paiement.
- Construire le produit de façon à pouvoir ajouter des agents IA sans réécrire le cœur métier.

---

## 28. Résumé pour les développeurs

Lambano Connect doit être développé comme une plateforme modulaire. Le cœur technique commun regroupe l’identité, les entreprises, les documents, les notifications, les messages, les paiements et les permissions. Les modules métier — Shop, Business et Logistics — consomment ce socle commun.

Lambano Business est particulièrement important dans ce document initial : il digitalise le sourcing B2B et l’intermédiation. Lambano recherche et met en relation ; le client et le fournisseur réalisent la vente ; Lambano facture son service. La logistique peut ensuite être rattachée à la mission.

La priorité est donc de construire un socle solide, traçable et extensible plutôt qu’une simple application de commande.
