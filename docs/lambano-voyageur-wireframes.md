# Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs)

> [!NOTE]
> **Phase ultérieure (marketplace de kilos de voyageurs, Sénégal et ailleurs).** Ne fait pas partie du MVP à 90 jours.
> Original : [originals/Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs).png](<originals/Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs).png>)

_V1 à V10 : espace du voyageur qui vend ses kilos au prix qu'il propose · A11 à A13 : validation, offres et affectation · C5b : choix du mode d'envoi côté client._

---

## Écrans Voyageur (V1 – V10)

### V1 — Devenir voyageur partenaire

- **En-tête :** LAMBANO VOYAGEUR — « Tu voyages ? Vends tes kilos disponibles. »
- **3 étapes :**
  1. **Publie ton voyage :** ville de départ, ville d'arrivée, date, kilos disponibles.
  2. **Fixe ton prix :** Lambano te propose d'acheter tes kilos au prix que tu proposes.
  3. **Tu es payé :** après la remise des colis à l'arrivée.
- **Mention :** Réservé aux personnes de 18 ans et plus, avec un billet valide et une pièce d'identité.
- **Actions :** Bouton principal « Devenir voyageur partenaire », bouton secondaire « J'ai déjà un compte ».

### V2 — Vérification d'identité (« Vérifier mon profil » — Étape 1 sur 3)

- **Pièces à fournir :**
  - Pièce d'identité (recto) (`+ Ajouter une photo`)
  - Pièce d'identité (verso) (`+ Ajouter une photo`)
  - Selfie avec la pièce d'identité (`+ Prendre un selfie`)
- **Champ :** Numéro WhatsApp (`+221 ...`)
- **Mention :** Vérification sous 24 h. Tu pourras publier un voyage après validation.
- **Action :** « Envoyer mes documents ».

### V3 — Publier un voyage

- **Champs :**
  - Départ (ex. `Dakar`) / Arrivée (ex. `Libreville`)
  - Date de départ (`JJ/MM`) / Date d'arrivée (`JJ/MM`)
  - Billet ou réservation (`+ Ajouter le justificatif`)
  - Kilos à vendre (ex. `20 kg`) / Prix par kilo (ex. `8 000`)
  - Devise : `FCFA` / `€`
- **Repère indicatif sur cette route :** 8 000 à 12 000 FCFA/kg. Un prix plus bas est accepté plus vite.
- **Je peux transporter :** `Vêtements`, `Électronique`, `Documents`.
- **Action :** « Proposer mes kilos à Lambano ».

### V4 — Mes voyages

- **Filtres :** `Tous`, `En attente`, `Acceptés`, `Terminés`.
- **Cartes d'exemple :**
  - `Dakar → Libreville` (14 nov.) · `12 kg réservés / 20 kg` · Badge : **Offre reçue**
  - `Paris → Libreville` (02 déc.) · `0 kg / 15 kg` · Badge : **En attente de validation**
  - `Casablanca → Libreville` (28 oct.) · `8 kg / 8 kg` · Badge : **Terminé · payé**
- **Action :** « + Publier un voyage ».

### V5 — Offre de Lambano

- **Voyage :** `Dakar → Libreville · 14 nov.`
- **Carte d'offre :**
  - LAMBANO TE PROPOSE : **`12 kg à 7 500 FCFA/kg`**
  - Ton prix demandé : `8 000 FCFA/kg`
  - Total pour toi : **`90 000 FCFA`**
  - Paiement après la remise des colis à l'arrivée.
- **Échéance :** Réponds avant le 08 nov. à 18:00. Au-delà, l'offre expire.
- **Actions :** « Accepter l'offre », « Contre-proposer un prix », « Refuser ».

### V6 — Détail d'un voyage

- **En-tête :** `Dakar → Libreville` · Badge : **Accepté** · Départ 14 nov. · Arrivée 14 nov.
- **Résumé :** Kilos réservés : `12 kg / 20 kg` · Gains à venir : **`90 000 FCFA`**.
- **Colis à transporter :**
  - `LAM-2026-0060` · 3,2 kg · Vêtements · Badge : **À déposer**
  - `LAM-2026-0061` · 5,0 kg · Chaussures · Badge : **À déposer**
  - `LAM-2026-0062` · 3,8 kg · Accessoires · Badge : **Pris en charge**
- **Consigne de dépôt :** Dépôt des colis avant le 12 nov. à 18:00. Point de dépôt : `[adresse à Dakar]`.
- **Action :** « Écrire à Lambano sur WhatsApp ».

### V7 — Prise en charge d'un colis

- **En-tête :** `LAM-2026-0060` — Poids déclaré : `3,2 kg`, Contenu déclaré : `Vêtements`, Destinataire : `Point relais Libreville`.
- **Liste de contrôle (« Avant de partir avec le colis ») :**
  - [x] Colis ouvert en ma présence
  - [x] Contenu conforme à la déclaration
  - [x] Poids contrôlé à la balance
  - [ ] Photos prises (colis ouvert, colis scellé)
  - [ ] Aucun article interdit
- **Code de remise :** **`4 8 2 1`** (À donner uniquement à la personne qui récupère le colis).
- **Actions :** « Confirmer la prise en charge », « Signaler un problème ».

### V8 — Règles et articles interdits (« Règles à respecter »)

- **Tu ne dois jamais transporter :**
  - Stupéfiants, médicaments non déclarés
  - Armes et objets dangereux
  - Argent liquide, bijoux de valeur non déclarés
  - Produits inflammables, batteries seules, liquides, aérosols
  - Contrefaçons, produits interdits par les compagnies aériennes
  - Tout colis que tu n'as pas pu contrôler toi-même
- **Ta responsabilité :** Tu transportes le colis sous ta responsabilité jusqu'à la remise. La liste exacte et les règles de responsabilité sont à valider avec les CGV Lambano.
- **Consentement :** Case à cocher « J'ai lu et j'accepte ces règles ».
- **Action :** « Continuer ».

### V9 — Remise à l'arrivée (« Remise des colis »)

- **Contexte :** `Dakar → Libreville · 3 colis` · Remise à : `Point relais Lambano · [adresse à Libreville]`.
- **Vérification :**
  - Code de remise du destinataire : saisie à 4 chiffres (`4` `4` `_` `_`)
  - `+ Photo de preuve de remise`
- **Mention :** Ton paiement est décliché après la confirmation de la remise.
- **Actions :** « Confirmer la remise », « Un problème à la remise ? ».

### V10 — Mes gains

- **Solde :** DISPONIBLE : **`45 000 FCFA`** (`+ 90 000 FCFA` en attente — voyage du 14 nov.).
- **Historique :**
  - `Casablanca → Libreville` (28 oct.) : `+ 45 000 FCFA`
  - `Retrait Wave` (15 oct.) : `- 20 000 FCFA`
- **Retirer vers :** Choix `Wave`, `Orange Money`, ou `Airtel Money`.
- **Action :** « Retirer mes gains ».

---

## Écran Client (C5b)

### C5b — Choix du mode d'envoi (client)

- **Invitation :** « Choisis comment ton colis voyage » :
  - **Express · transitaire** _(sélectionné)_ : Livraison estimée 5 à 7 jours · `18 €/kg`
  - **Économique · voyageur** : Prochain départ le 14 nov. · arrivée vers le 16 nov. · `14 €/kg`
- **Avertissement :** Les dates dépendent des voyages disponibles et ne sont pas garanties. Lambano contrôle chaque colis avant remise au voyageur.
- **Récapitulatif :** Transport (2 kg × 18 €) = `36,00 €` · Commission Lambano = `5,00 €` · **Total estimé = `41,00 €`**.
- **Action :** « Continuer ».

---

## Écrans Admin (A11 – A13)

### A11 — Voyageurs partenaires

- **Colonnes du tableau :** Nom, Pays, Identité, Voyages, Note, Statut (`À valider`, `Actif`, `Bloqué`).
- **Panneau de détail (`A. Diop · Sénégal`) :** Aperçus Pièce d'identité et Selfie, WhatsApp (`+221 ...`), Billet (`Dakar → Libreville`).
- **Actions :** « Valider », « Refuser », « Demander un document ».

### A12 — Offres de kilos des voyageurs

- **Onglets :** `Nouvelles (3)`, `Acceptées`, `Refusées`.
- **Tableau comparatif :**
  - Colonnes : Voyageur, Route, Départ, Kilos, Prix demandé, Coût transitaire, Écart, Action (`Accepter · Contre-offre`).
  - Exemples :
    - `F. Sow` · `Dakar → Libreville` · 14 nov. · 20 kg · Demandé : `8 000 FCFA/kg` vs Transitaire : `5 000 FCFA/kg` (`+ 3 000`)
    - `M. Benali` · `Casablanca → Libreville` · 20 nov. · 15 kg · Demandé : `9 000 FCFA/kg` vs Transitaire : `8 500 FCFA/kg` (`+ 500`)
    - `L. Martin` · `Paris → Libreville` · 02 déc. · 23 kg · Demandé : `11 €/kg` vs Transitaire : `15 €/kg` (`- 4 €`)
- **Règle de lecture :** un prix inférieur au coût transitaire est avantageux pour Lambano. Compare le prix demandé au coût du transitaire sur la même route, puis ajoute le risque : voyageur nouveau, colis de valeur, délai non garanti.

### A13 — Affectation des colis aux voyageurs

- **Colonne gauche — Colis en attente (`France ou Dakar → Libreville`) :**
  - `LAM-2026-0060` (3,2 kg · Vêtements), `LAM-2026-0061` (5,0 kg · Chaussures), `LAM-2026-0063` (1,1 kg · Électronique, valeur 180 €) — chacun avec un bouton « Affecter ».
- **Colonne droite — Voyages compatibles :**
  - `F. Sow · Dakar → Libreville · 14 nov.` (8 kg libres · note 4,8)
  - `M. Benali · Casablanca → Libreville · 20 nov.` (7 kg libres · note 4,5)
- **Règles d'affectation :** Pas de colis de valeur élevée avec un voyageur sans historique. Contrôle du contenu et photos avant remise. Code de remise obligatoire à l'arrivée.

---

![Lambano Voyageur Wireframes](originals/Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs).png)
