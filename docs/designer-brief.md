# Lambano Connect — Brief wireframes pour le designer UI/UX

> [!IMPORTANT]
> **Amendé après la synchro dev (novembre 2026) :** le MVP Shop inclut également un catalogue navigable synchronisé depuis des marketplaces partenaires (Shein, TikTok Shop, Zara, Amazon) — écrans boutique web E1–E10 — en complément du collage de lien / description libre (C3). Là où ce brief indique que les suggestions de produits sont en V2 ou que le catalogue est hors périmètre, [MVP_SCOPE.md](MVP_SCOPE.md) prévaut.
> Original : [originals/Lambano Connect — Brief wireframes (designer UI UX).pdf](<originals/Lambano Connect — Brief wireframes (designer UI UX).pdf>)

_Document à transmettre au designer. Octobre 2026. Version MVP._

---

## 1. Ce qu'on te demande

Concevoir les wireframes basse fidélité du MVP de Lambano Connect : 15 écrans côté client, 8 côté administration et une vue opérateur, puis les maquettes haute fidélité des écrans prioritaires. Les développeurs (deux personnes, à temps partiel) coderont directement à partir de tes fichiers : plus c'est simple et réutilisable, mieux c'est.

### Livrables attendus

1. Wireframes des écrans listés en sections 5 et 6, avec leurs états (vide, chargement, erreur).
2. Les 3 parcours principaux, reliés entre eux (section 4).
3. Un petit kit de composants : boutons, champs, cartes de commande, timeline de statuts, ligne de devis, badges.
4. Maquettes haute fidélité des écrans marqués **P1**, en version mobile puis desktop.
5. Fichier Figma organisé par parcours, avec les composants nommés.

---

## 2. Le produit en trois phrases

Lambano permet à un client en Afrique d'acheter en Europe sans se soucier de la logistique : il envoie un lien, choisit un article du catalogue ou décrit un produit, Lambano calcule un devis complet, achète, réceptionne en France, expédie au Gabon et livre. Le client peut aussi simplement faire envoyer un colis qu'il possède déjà. La promesse de marque est : **« Tu trouves. Lambano s'occupe du reste. »**

Trois services : **Shop** (acheter un produit), **Send** (envoyer un colis), **Suivi** (suivre une commande). Un quatrième, **Business**, viendra plus tard et n'est pas à dessiner maintenant.

---

## 3. Utilisateurs et contexte d'usage

| Utilisateur          | Qui c'est                                                                                                                                | Ce dont il a besoin                                                              | Appareil                                                                               |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Client**           | Particulier au Gabon (puis Sénégal), 18 à 45 ans, à l'aise avec WhatsApp et Instagram, pas forcément avec les sites e-commerce européens | Comprendre le prix total, payer simplement, savoir où est son colis              | Smartphone Android en grande majorité (et iOS via TestFlight), connexion parfois lente |
| **Administrateur**   | La fondatrice de Lambano                                                                                                                 | Valider les devis, confirmer les paiements, suivre la marge, modifier les tarifs | Ordinateur et smartphone                                                               |
| **Opérateur France** | Personne qui réceptionne les produits                                                                                                    | Retrouver un colis, le peser, le photographier, changer son statut               | Smartphone                                                                             |
| **Opérateur Gabon**  | Agent du point relais et livreurs                                                                                                        | Voir les colis arrivés, contacter le client, confirmer la remise                 | Smartphone                                                                             |

### Contraintes issues du terrain

- **Mobile first, sans exception :** concevoir d'abord en **360 px** de large.
- **Connexion lente :** pages légères, peu d'images, états de chargement visibles, aucun écran qui dépend d'une grosse animation.
- **Français uniquement pour la V1**, ton direct et chaleureux, tutoiement.
- **Deux devises affichées :** l'euro et le FCFA, avec le FCFA mis en avant pour le paiement. Format : **`12 500 FCFA`** et **`19,06 €`**.
- **La confiance est le sujet n°1 :** les clients craignent de payer à distance. Le prix détaillé, les preuves de réception, le numéro de commande et les statuts clairs sont des éléments de réassurance, pas de simples informations.
- **WhatsApp reste le canal de relation :** prévoir sur les écrans clés un bouton **« Parler à Lambano sur WhatsApp »**.

---

## 4. Les trois parcours principaux

### Parcours A — Acheter un produit (Shop)

Accueil → Catalogue synchronisé (E1–E10) ou Nouvelle demande d'achat (C3) → Devis (C5) → Paiement (C6) → Attente de confirmation (C7) → Suivi de la commande (C8–C9).

### Parcours B — Envoyer un colis (Send)

Accueil → Nouvelle demande d'envoi (C4) → Devis (C5) → Paiement (C6) → Attente de confirmation (C7) → Suivi du colis (C8–C9).

### Parcours C — Suivre et réagir

Notification → Détail de la commande → _(si besoin : complément de poids C10, litige C12)_ → retrait ou livraison.

---

## 5. Les écrans côté client

_P1 = à maquetter en haute fidélité en premier. P2 = wireframe suffit._

| N°      | Écran                        | Priorité | Contenu principal                                                                                                                                                                                      |
| ------- | ---------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **C1**  | Connexion / inscription      | **P1**   | Téléphone ou e-mail, mot de passe ou code reçu par SMS, acceptation des CGV, lien « Mot de passe oublié »                                                                                              |
| **C2**  | Accueil                      | **P1**   | Salutation, trois grandes actions (Acheter un produit, Envoyer un colis, Suivre un colis), commandes en cours (2 maximum), bouton WhatsApp                                                             |
| **C3**  | Nouvelle demande d'achat     | **P1**   | Champ pour coller un lien, ou description libre du produit ; quantité, taille, couleur, note ; mode de réception ; bouton « Obtenir mon devis »                                                        |
| **C4**  | Nouvelle demande d'envoi     | **P1**   | Catégorie du colis (standard, appareil électrique, encombrant, document), poids estimé, valeur, contenu ; destinataire ; mode de réception                                                             |
| **C5**  | Devis                        | **P1**   | Lignes détaillées (produit, commission Lambano, transport, livraison, emballage), total en FCFA et en euros, validité du devis (48 h), case CGV et « risques et périls », boutons Accepter et Modifier |
| **C6**  | Paiement                     | **P1**   | Choix Airtel Money ou MobiCash, montant exact en FCFA, numéro à créditer, référence à indiquer, champ pour l'identifiant de transaction, ajout d'une capture d'écran, bouton « J'ai payé »             |
| **C7**  | Paiement en attente          | **P1**   | Message de confirmation, délai estimé, numéro de commande, bouton WhatsApp                                                                                                                             |
| **C8**  | Mes commandes                | **P1**   | Liste avec filtres (En attente, En cours, En transit, Livrées), carte par commande : numéro, produit, statut, date                                                                                     |
| **C9**  | Détail d'une commande        | **P1**   | Numéro `LAM-2026-0001`, timeline de statuts, détail du prix, paiement, photos de réception, mode de réception, boutons Contacter et Signaler un problème                                               |
| **C10** | Complément de poids          | **P2**   | Explication de l'écart, ancien et nouveau montant, bouton Payer le complément, bouton Refuser                                                                                                          |
| **C11** | Suggestions de produits (V2) | **P2**   | Jusqu'à 3 options avec photo, prix, marchand, coût total estimé jusqu'au Gabon, mention « Suggestion à vérifier », bouton Choisir                                                                      |
| **C12** | Signaler un problème         | **P2**   | Motif (colis non conforme, retard, casse, autre), description, photos, bouton Envoyer                                                                                                                  |
| **C13** | Suivi public                 | **P2**   | Saisie d'un numéro de commande sans compte, timeline et statut seulement                                                                                                                               |
| **C14** | Notifications et messages    | **P2**   | Liste chronologique, lien vers la commande concernée                                                                                                                                                   |
| **C15** | Profil et adresses           | **P2**   | Nom, téléphone, quartier ou point relais préféré, adresses de livraison                                                                                                                                |

### Points d'attention sur le devis (C5), l'écran le plus important

- Le client doit comprendre en cinq secondes combien il paie et pourquoi. Un total en gros, les détails repliables dessous.
- La ligne **« Valeur de l'article (10 %) »** apparaît seulement pour un article à plus de 200 € et se lit comme un frais de transport, pas comme une commission.
- La règle **« Le transport est aux risques et périls du client »** se présente avant le bouton d'acceptation, en phrase courte, avec un lien vers les CGV.
- Un compte à rebours ou une date visible indique que le devis expire sous **48 h**.
- Prévoir le cas d'un devis « en attente de validation » : certains devis seront contrôlés par un administrateur avant d'être envoyés.

### Choix de réception (dans C3, C4 et C5)

Trois options à présenter simplement :

- **Point relais :** gratuit ;
- **Rendez-vous avec un livreur dans un quartier de Libreville :** 2 000 FCFA ;
- **Livraison à l'adresse du client :** 2 000 FCFA à Libreville, 3 000 FCFA à Owendo et Akanda.

---

## 6. Les écrans côté administration et opérateurs

_Usage d'abord sur ordinateur, avec une version smartphone correcte._

| N°     | Écran                             | Priorité | Contenu principal                                                                                                                                    |
| ------ | --------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A1** | Tableau de bord                   | **P1**   | Chiffre d'affaires du mois, marge, nombre de commandes, colis en transit, paiements à confirmer, litiges ouverts                                     |
| **A2** | Commandes                         | **P1**   | Tableau filtrable par statut, date, client, route ; recherche par numéro                                                                             |
| **A3** | Détail d'une commande (admin)     | **P1**   | Toutes les infos du client, changement de statut, poids réel, coût réel du transitaire, marge nette calculée, notes internes, historique des actions |
| **A4** | Devis à valider                   | **P1**   | File des devis non standard avec bouton Valider, Modifier ou Refuser                                                                                 |
| **A5** | Paiements à confirmer             | **P1**   | Liste avec identifiant de transaction et capture, bouton Confirmer ou Refuser                                                                        |
| **A6** | Tarifs                            | **P1**   | Tableau des tarifs par route et catégorie (coût, prix client, minimum), historique de chaque modification (qui, quand, ancienne et nouvelle valeur)  |
| **A7** | Litiges                           | **P2**   | Liste, détail, photos, qualification (erreur Lambano, marchand, transport, demande client), décision                                                 |
| **A8** | Clients                           | **P2**   | Liste, historique des commandes, total dépensé, notes                                                                                                |
| **O1** | Liste des colis (France et Gabon) | **P1**   | Recherche par numéro ou nom, filtre par statut, carte de colis avec bouton de changement de statut, saisie du poids, ajout de photo                  |

**Vue opérateur (O1) :** une liste verticale, de gros boutons, utilisable à une main. Ce n'est pas une application à part : la même base, avec des droits limités.

---

## 7. Les statuts de commande

Le client voit une timeline simplifiée, l'administration voit la liste complète. Prévoir un badge de couleur et un libellé clair pour chacun.

| Statut côté client                    | Étape interne correspondante                       |
| ------------------------------------- | -------------------------------------------------- |
| **Demande reçue**                     | Demande reçue                                      |
| **Devis prêt**                        | Devis envoyé                                       |
| **Paiement en cours de vérification** | Devis accepté, paiement en attente de confirmation |
| **Commande confirmée**                | Payée, achat effectué                              |
| **Reçue en France**                   | Réceptionnée en France, poids contrôlé             |
| **En transit**                        | Expédiée                                           |
| **Arrivée au Gabon**                  | Arrivée au Gabon                                   |
| **Disponible**                        | Disponible au point relais ou en rendez-vous       |
| **Livraison en cours**                | Livraison en cours                                 |
| **Livrée**                            | Livrée                                             |

**Statuts parallèles :** Complément de paiement demandé (écart de poids), Litige ouvert, Annulée, Remboursée.

---

## 8. États à dessiner pour chaque écran

- **Vide :** première visite, aucune commande, avec une action claire pour démarrer.
- **Chargement :** indicateur visible, jamais un écran blanc.
- **Erreur :** lien invalide, produit introuvable, paiement refusé, perte de connexion, avec une action pour réessayer ou contacter Lambano.
- **Succès :** confirmation courte et rassurante après chaque action importante (devis accepté, paiement envoyé).
- **Connexion lente :** message discret et conservation de la saisie en cours.
- **Devis expiré :** message clair, bouton pour redemander un devis à jour.

---

## 9. Principes de design

1. **Simplicité :** une action principale par écran, peu de champs, vocabulaire de tous les jours (pas de jargon logistique).
2. **Transparence du prix :** aucun frais caché, chaque ligne se comprend.
3. **Réassurance :** numéro de commande visible, timeline, preuves de réception, bouton WhatsApp.
4. **Légèreté :** fonctionner correctement avec une connexion faible et un téléphone d'entrée de gamme.
5. **Modularité :** les tarifs, routes et statuts sont configurables par l'administration ; ne pas coder en dur un prix dans un écran. Prévoir l'ajout futur d'une route (Dakar → Gabon) sans refaire l'interface.
6. **Accessibilité :** contrastes suffisants, zones de toucher d'au moins **44 px**, textes lisibles en plein soleil.

---

## 10. Identité de marque

- **Nom :** Lambano Connect : dans le logo, « CONNECT » remplace « SERVICE » sous le mot « LAMBANO », avec la même typographie. Phrase d'accroche : **« Tu trouves. Lambano s'occupe du reste. »**. Sous-titre possible : **« Achat · Transport · Regroupement · Livraison »**.
- **Idée centrale :** un pont entre l'Europe et l'Afrique.
- **Ton :** chaleureux, direct, rassurant, jamais administratif.
- **Logo et couleurs :** le logo Lambano Service existant sert de base. Palette :
  - Rose magenta : environ **`#F2186E`**
  - Framboise foncé en dégradé : environ **`#A00F48`**
  - Noir et blanc, à relever exactement dans le fichier.
  - Mot-symbole « LAMBANO » en capitales serif élégantes, sous-titre en sans-serif fine et espacée. Garde cette palette comme point de départ et ajoute les couleurs d'interface nécessaires (succès, avertissement, erreur, gris), en vérifiant les contrastes, notamment le texte blanc sur le rose. L'avion détaillé ne se lit pas en petit format : propose un symbole simplifié (le cercle rose) pour l'icône d'application et la favicon.
- Le drapeau et les symboles de pays peuvent aider à lire une route (France, Gabon), à utiliser avec mesure.

---

## 11. Ce qui est hors périmètre pour cette première version

Espaces Dakar complets, QR codes, _(application mobile remplacée par l'app Expo Android + TestFlight iOS dans la feuille de route post-synchro)_, Lambano Business, programme de parrainage, écriture d'avis, multilingue, paiement par carte bancaire en ligne. Ne pas les dessiner, mais ne pas bloquer leur ajout futur.

---

## 12. Informations à confirmer avec Lambano

1. Polices exactes du logo actuel, à relever dans le fichier (le nom « Lambano Connect » est décidé).
2. Nom du point relais et adresse exacte (affichés dans l'application).
3. Connexion par téléphone avec code SMS ou par e-mail : décision à prendre avec les développeurs.
4. Date de début, délai souhaité et format des retours (Figma conseillé).
5. Nombre de tours de retours inclus dans la mission.
