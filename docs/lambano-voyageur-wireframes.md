# Lambano Voyageur — Buying Travelers' Kilos (Senegal and Beyond)

> [!NOTE]
> **Later phase (traveler kilos marketplace, Senegal and beyond).** Not part of the 90-day MVP.
> Original: [originals/Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs).png](<originals/Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs).png>)

_V1 to V10: traveler space for selling available baggage allowance at a proposed price · A11 to A13: admin validation, offers, and parcel assignment · C5b: shipping mode choice on the client side._

---

## Traveler Screens (V1 – V10)

### V1 — Become a Partner Traveler (« Devenir voyageur partenaire »)

- **Header:** LAMBANO VOYAGEUR — “Are you traveling? Sell your available kilos.” (« Tu voyages ? Vends tes kilos disponibles. »)
- **3 Steps:**
  1. **Publish your trip** (« Publie ton voyage »): departure city, arrival city, date, available kilos.
  2. **Set your price** (« Fixe ton prix »): Lambano offers to buy your kilos at the price you propose.
  3. **Get paid** (« Tu es payé »): after handing over the parcels upon arrival.
- **Notice:** Reserved for people aged 18 and over, with a valid ticket and ID document.
- **Actions:** Primary button “Become a partner traveler” (« Devenir voyageur partenaire »), secondary button “I already have an account” (« J'ai déjà un compte »).

### V2 — Identity Verification (« Vérifier mon profil » — Step 1 of 3)

- **Uploads:**
  - ID document front (« Pièce d'identité (recto) » — `+ Ajouter une photo`)
  - ID document back (« Pièce d'identité (verso) » — `+ Ajouter une photo`)
  - Selfie holding the ID document (« Selfie avec la pièce d'identité » — `+ Prendre un selfie`)
- **Input:** WhatsApp number (`+221 ...`)
- **Notice:** Verification within 24 h. You will be able to publish a trip after validation.
- **Action:** “Send my documents” (« Envoyer mes documents »).

### V3 — Publish a Trip (« Publier un voyage »)

- **Fields:**
  - Departure (« Départ », e.g., `Dakar`) / Arrival (« Arrivée », e.g., `Libreville`)
  - Departure date (« Date de départ », `JJ/MM`) / Arrival date (« Date d'arrivée », `JJ/MM`)
  - Ticket or booking proof (« Billet ou réservation » — `+ Ajouter le justificatif`)
  - Kilos for sale (« Kilos à vendre », e.g., `20 kg`) / Asking price per kilo (« Prix par kilo », e.g., `8 000`)
  - Currency toggle: `FCFA` / `€`
- **Guidance note:** Indicative benchmark on this route: 8 000 to 12 000 FCFA/kg. A lower price is accepted faster.
- **Allowed item types (“I can carry” / « Je peux transporter »):** Clothing (« Vêtements »), Electronics (« Électronique »), Documents (« Documents »).
- **Action:** “Offer my kilos to Lambano” (« Proposer mes kilos à Lambano »).

### V4 — My Trips (« Mes voyages »)

- **Filters:** All (« Tous »), Pending (« En attente »), Accepted (« Acceptés »), Completed (« Terminés »).
- **Sample Cards:**
  - `Dakar → Libreville` (14 Nov) · `12 kg reserved / 20 kg` · Badge: **Offer received (« Offre reçue »)**
  - `Paris → Libreville` (02 Dec) · `0 kg / 15 kg` · Badge: **Pending validation (« En attente de validation »)**
  - `Casablanca → Libreville` (28 Oct) · `8 kg / 8 kg` · Badge: **Completed · paid (« Terminé · payé »)**
- **Action:** “+ Publish a trip” (« + Publier un voyage »).

### V5 — Lambano's Offer (« Offre de Lambano »)

- **Trip:** `Dakar → Libreville · 14 nov.`
- **Offer Card:**
  - LAMBANO OFFERS YOU (« LAMBANO TE PROPOSE »): **`12 kg à 7 500 FCFA/kg`**
  - Your asking price (« Ton prix demandé »): `8 000 FCFA/kg`
  - Total for you (« Total pour toi »): **`90 000 FCFA`**
  - Payment after handing over the parcels upon arrival.
- **Deadline:** Reply before Nov 08 at 18:00. After that, the offer expires.
- **Actions:** “Accept the offer” (« Accepter l'offre »), “Counter-propose a price” (« Contre-proposer un prix »), “Refuse” (« Refuser »).

### V6 — Trip Detail (« Détail d'un voyage »)

- **Header:** `Dakar → Libreville` · Badge: **Accepted (« Accepté »)** · Departure 14 Nov · Arrival 14 Nov.
- **Summary:** Reserved kilos: `12 kg / 20 kg` · Upcoming earnings (« Gains à venir »): **`90 000 FCFA`**.
- **Parcels to carry (« Colis à transporter »):**
  - `LAM-2026-0060` · 3.2 kg · Clothing · Badge: **To drop off (« À déposer »)**
  - `LAM-2026-0061` · 5.0 kg · Shoes · Badge: **To drop off (« À déposer »)**
  - `LAM-2026-0062` · 3.8 kg · Accessories · Badge: **Picked up (« Pris en charge »)**
- **Drop-off info:** Parcel drop-off before Nov 12 at 18:00. Drop-off point: `[address in Dakar]`.
- **Action:** “Write to Lambano on WhatsApp” (« Écrire à Lambano sur WhatsApp »).

### V7 — Parcel Pickup Check (« Prise en charge d'un colis »)

- **Header:** `LAM-2026-0060` — Declared weight: `3,2 kg`, Declared contents: `Vêtements`, Recipient: `Point relais Libreville`.
- **Checklist before leaving with the parcel (« Avant de partir avec le colis »):**
  - [x] Parcel opened in my presence (« Colis ouvert en ma présence »)
  - [x] Contents match the declaration (« Contenu conforme à la déclaration »)
  - [x] Weight checked on the scale (« Poids contrôlé à la balance »)
  - [ ] Photos taken (open parcel, sealed parcel) (« Photos prises (colis ouvert, colis scellé) »)
  - [ ] No prohibited items (« Aucun article interdit »)
- **Handover Code (« Code de remise »):** **`4 8 2 1`** (To be given only to the person collecting the parcel).
- **Actions:** “Confirm pickup” (« Confirmer la prise en charge »), “Report a problem” (« Signaler un problème »).

### V8 — Rules and Prohibited Items (« Règles à respecter »)

- **Never transport (« Tu ne dois jamais transporter »):**
  - Narcotics, undeclared medication
  - Weapons and dangerous objects
  - Cash, undeclared valuables
  - Flammable products, loose batteries, liquids, aerosols
  - Counterfeits, items prohibited by airlines
  - Any parcel you could not inspect yourself
- **Responsibility notice (« Ta responsabilité »):** You carry the parcel under your responsibility until handover. The full list and liability rules must be accepted in the Lambano CGV.
- **Consent:** Checkbox “I have read and accept these rules” (« J'ai lu et j'accepte ces règles »).
- **Action:** “Continue” (« Continuer »).

### V9 — Handover Upon Arrival (« Remise à l'arrivée »)

- **Context:** `Dakar → Libreville · 3 colis` · Handover to: `Point relais Lambano · [adresse à Libreville]`.
- **Verification:**
  - Recipient handover code (« Code de remise du destinataire »): 4-digit input (`4` `4` `_` `_`)
  - `+ Handover proof photo` (« + Photo de preuve de remise »)
- **Notice:** Your payment is triggered after handover confirmation.
- **Actions:** “Confirm handover” (« Confirmer la remise »), “Problem during handover?” (« Un problème à la remise ? »).

### V10 — My Earnings (« Mes gains »)

- **Balance:** AVAILABLE (« DISPONIBLE »): **`45 000 FCFA`** (`+ 90 000 FCFA` pending from Nov 14 trip).
- **History (« Historique »):**
  - `Casablanca → Libreville` (28 Oct): `+ 45 000 FCFA`
  - `Retrait Wave` (15 Oct): `- 20 000 FCFA`
- **Withdraw to (« Retirer vers »):** Radio selection for `Wave`, `Orange Money`, or `Airtel Money`.
- **Action:** “Withdraw my earnings” (« Retirer mes gains »).

---

## Client Choice Screen (C5b)

### C5b — Shipping Mode Choice (« Choix du mode d'envoi (client) »)

- **Prompt:** “Choose how your parcel travels” (« Choisis comment ton colis voyage »):
  - **Express · forwarder (« Express · transitaire »)** _(selected)_: Estimated delivery 5 to 7 days · `18 €/kg`
  - **Economy · traveler (« Économique · voyageur »)**: Next departure Nov 14 · arrival around Nov 16 · `14 €/kg`
- **Warning banner:** Dates depend on available trips and are not guaranteed. Lambano inspects every parcel before handing it over to the traveler.
- **Quote summary:** Transport (2 kg × 18 €) = `36,00 €` · Lambano commission = `5,00 €` · **Estimated total = `41,00 €`**.
- **Action:** “Continue” (« Continuer »).

---

## Admin Screens for Traveler Management (A11 – A13)

### A11 — Partner Travelers (« Voyageurs partenaires »)

- **Table columns:** Name, Country, Identity status, Trips count, Rating, Status (`À valider`, `Actif`, `Bloqué`).
- **Detail side-panel (`A. Diop · Sénégal`):** Previews of ID Document and Selfie, WhatsApp number (`+221 ...`), Ticket (`Dakar → Libreville`).
- **Actions:** “Validate” (« Valider »), “Refuse” (« Refuser »), “Request a document” (« Demander un document »).

### A12 — Traveler Kilo Offers (« Offres de kilos des voyageurs »)

- **Tabs:** New (`Nouvelles (3)`), Accepted (`Acceptées`), Refused (`Refusées`).
- **Comparison Table:**
  - Columns: Traveler, Route, Departure, Kilos, Asking Price (« Prix demandé »), Forwarder Cost (« Coût transitaire »), Spread (« Écart »), Action (`Accepter · Contre-offre`).
  - Sample rows:
    - `F. Sow` · `Dakar → Libreville` · 14 Nov · 20 kg · Ask: `8 000 FCFA/kg` vs Forwarder: `5 000 FCFA/kg` (`+ 3 000`)
    - `M. Benali` · `Casablanca → Libreville` · 20 Nov · 15 kg · Ask: `9 000 FCFA/kg` vs Forwarder: `8 500 FCFA/kg` (`+ 500`)
    - `L. Martin` · `Paris → Libreville` · 02 Dec · 23 kg · Ask: `11 €/kg` vs Forwarder: `15 €/kg` (`- 4 €`)
- **Rule callout:** A price lower than the forwarder cost is advantageous for Lambano. Compare asking price to forwarder cost on the same route, then factor in risk: new traveler, high-value parcel, non-guaranteed deadline.

### A13 — Assigning Parcels to Travelers (« Affectation des colis aux voyageurs »)

- **Left column — Waiting parcels (`Colis en attente · France ou Dakar → Libreville`):**
  - `LAM-2026-0060` (3.2 kg · Clothing), `LAM-2026-0061` (5.0 kg · Shoes), `LAM-2026-0063` (1.1 kg · Electronics, value 180 €) — each with an “Assign” (« Affecter ») button.
- **Right column — Compatible trips (`Voyages compatibles`):**
  - `F. Sow · Dakar → Libreville · 14 nov.` (8 kg free · rating 4.8)
  - `M. Benali · Casablanca → Libreville · 20 nov.` (7 kg free · rating 4.5)
- **Assignment rules (« Règles d'affectation »):** No high-value parcels with a traveler who has no history. Content check and photos required before handover. Mandatory handover code upon arrival.

---

![Lambano Voyageur Wireframes](originals/Lambano Voyageur — Acheter les kilos de voyageurs (Sénégal et ailleurs).png)
