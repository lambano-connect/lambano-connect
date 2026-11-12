# Lambano Connect — Brief Wireframes for the UI/UX Designer

> [!IMPORTANT]
> **Amended after the dev sync (Nov 2026):** the MVP Shop also includes a browsable catalog synced from partner marketplaces (Shein, TikTok Shop, Zara, Amazon) — web store screens E1-E10 — in addition to link paste / free description (C3). Where this brief says product suggestions are V2 or catalog is out of scope, [MVP_SCOPE.md](MVP_SCOPE.md) takes precedence.
> Original: [originals/Lambano Connect — Brief wireframes (designer UI UX).pdf](<originals/Lambano Connect — Brief wireframes (designer UI UX).pdf>)

_Document to be forwarded to the designer. October 2026. MVP Version._

---

## 1. What We Are Asking From You

Design the low-fidelity wireframes for the Lambano Connect MVP: 15 client-side screens, 8 admin-side screens, and 1 operator view, followed by high-fidelity mockups of the priority screens. The developers (two people, working part-time) will code directly from your files: the simpler and more reusable it is, the better.

### Expected Deliverables

1. Wireframes for the screens listed in Sections 5 and 6, including their states (empty, loading, error).
2. The 3 main user journeys linked together (Section 4).
3. A small component kit: buttons, inputs, order cards, status timeline, quote line item, badges.
4. High-fidelity mockups of the screens marked **P1**, in mobile first and then desktop versions.
5. Figma file organized by user journey, with named components.

---

## 2. The Product in Three Sentences

Lambano allows a customer in Africa to buy from Europe without worrying about logistics: they send a link or describe a product, Lambano calculates a complete quote, purchases the item, receives it in France, ships it to Gabon, and delivers it. The customer can also simply ship a parcel they already own. The brand promise is: **“You find it. Lambano takes care of the rest.” (« Tu trouves. Lambano s'occupe du reste. »)**

Three services: **Shop** (buy a product), **Send** (ship a parcel), **Suivi** (track an order). A fourth service, **Business**, will come later and is not to be designed now.

---

## 3. Users and Usage Context

| User                | Who it is                                                                                                                                                | What they need                                                     | Device                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| **Client**          | Individual in Gabon (then Senegal), 18 to 45 years old, comfortable with WhatsApp and Instagram, not necessarily familiar with European e-commerce sites | Understand the total price, pay easily, know where their parcel is | Android smartphone in the vast majority, sometimes slow connection |
| **Administrator**   | The founder of Lambano                                                                                                                                   | Validate quotes, confirm payments, track margin, edit tariffs      | Computer and smartphone                                            |
| **Operator France** | Person who receives the products                                                                                                                         | Find a parcel, weigh it, photograph it, change its status          | Smartphone                                                         |
| **Operator Gabon**  | Relay point agent and delivery couriers                                                                                                                  | See arrived parcels, contact the customer, confirm handover        | Smartphone                                                         |

### Field Constraints

- **Mobile first, without exception:** design in **360 px** width first.
- **Slow connection:** lightweight pages, few images, visible loading states, no screen that depends on a heavy animation.
- **French only for V1:** direct and warm tone, using the informal “tu” (_tutoiement_).
- **Two currencies displayed:** Euro and FCFA, with FCFA highlighted for payment. Format: **`12 500 FCFA`** and **`19,06 €`**.
- **Trust is issue #1:** customers are afraid to pay remotely. Detailed pricing, reception proofs, order number, and clear statuses are reassurance elements, not just information.
- **WhatsApp remains the relationship channel:** provide a **“Talk to Lambano on WhatsApp” (« Parler à Lambano sur WhatsApp »)** button on key screens.

---

## 4. The Three Main Journeys

### Journey A — Buy a Product (Shop)

Home → New purchase request → _(V2: product suggestions — note: amended in MVP to include E1–E10 browsable catalog)_ → Quote → Payment → Waiting for confirmation → Order tracking.

### Journey B — Ship a Parcel (Send)

Home → New shipping request → Quote → Payment → Waiting for confirmation → Parcel tracking.

### Journey C — Track and React

Notification → Order detail → _(if needed: weight top-up, dispute)_ → pickup or delivery.

---

## 5. Client-Side Screens

_P1 = to be mocked up in high fidelity first. P2 = wireframe is sufficient._

| No.     | Screen                                                   | Priority | Main Content                                                                                                                                                                                                                                               |
| ------- | -------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **C1**  | Login / Sign-up _(Connexion / inscription)_              | **P1**   | Phone or email, password or SMS code, acceptance of Terms & Conditions (CGV), “Forgot password” (« Mot de passe oublié ») link                                                                                                                             |
| **C2**  | Home _(Accueil)_                                         | **P1**   | Greeting, three main actions: Buy a product (« Acheter un produit »), Ship a parcel (« Envoyer un colis »), Track a parcel (« Suivre un colis »), active orders (2 max), WhatsApp button                                                                   |
| **C3**  | New purchase request _(Nouvelle demande d'achat)_        | **P1**   | Field to paste a link, or free product description; quantity, size, color, note; reception mode; “Get my quote” (« Obtenir mon devis ») button                                                                                                             |
| **C4**  | New shipping request _(Nouvelle demande d'envoi)_        | **P1**   | Parcel category (standard, electrical appliance, bulky, document), estimated weight, value, contents; recipient; reception mode                                                                                                                            |
| **C5**  | Quote _(Devis)_                                          | **P1**   | Detailed lines (product, Lambano commission, transport, delivery, packaging), total in FCFA and Euros, quote validity (48 h), CGV and “at the customer's own risk” (« risques et périls ») checkbox, Accept (« Accepter ») and Edit (« Modifier ») buttons |
| **C6**  | Payment _(Paiement)_                                     | **P1**   | Choice of Airtel Money or MobiCash, exact amount in FCFA, number to credit, reference to include, transaction ID input field, screenshot upload, “I have paid” (« J'ai payé ») button                                                                      |
| **C7**  | Payment pending _(Paiement en attente)_                  | **P1**   | Confirmation message, estimated delay, order number, WhatsApp button                                                                                                                                                                                       |
| **C8**  | My orders _(Mes commandes)_                              | **P1**   | List with filters: Pending (« En attente »), Active (« En cours »), In transit (« En transit »), Delivered (« Livrées »); card per order: number, product, status, date                                                                                    |
| **C9**  | Order detail _(Détail d'une commande)_                   | **P1**   | Number `LAM-2026-0001`, status timeline, price breakdown, payment, reception photos, reception mode, Contact (« Contacter ») and Report a problem (« Signaler un problème ») buttons                                                                       |
| **C10** | Weight top-up _(Complément de poids)_                    | **P2**   | Explanation of the difference, old and new amount, Pay top-up (« Payer le complément ») button, Refuse (« Refuser ») button                                                                                                                                |
| **C11** | Product suggestions (V2) _(Suggestions de produits)_     | **P2**   | Up to 3 options with photo, price, merchant, estimated total cost to Gabon, “Suggestion to verify” (« Suggestion à vérifier ») notice, Choose (« Choisir ») button                                                                                         |
| **C12** | Report a problem _(Signaler un problème)_                | **P2**   | Reason (non-compliant parcel, delay, damage, other), description, photos, Send (« Envoyer ») button                                                                                                                                                        |
| **C13** | Public tracking _(Suivi public)_                         | **P2**   | Enter an order number without an account, timeline and status only                                                                                                                                                                                         |
| **C14** | Notifications and messages _(Notifications et messages)_ | **P2**   | Chronological list, link to the relevant order                                                                                                                                                                                                             |
| **C15** | Profile and addresses _(Profil et adresses)_             | **P2**   | Name, phone, preferred neighborhood or relay point, delivery addresses                                                                                                                                                                                     |

### Key Points for the Quote (C5), the Most Important Screen

- The customer must understand in five seconds how much they are paying and why. A large total at the top, with collapsible details below.
- The line **“Item value (10 %)” (« Valeur de l'article (10 %) »)** appears only for an item over 200 € and reads as a transport surcharge, not as a commission.
- The rule **“Transport is at the customer's own risk” (« Le transport est aux risques et périls du client »)** is presented before the acceptance button, as a short sentence with a link to the CGV.
- A visible countdown or date indicates that the quote expires in **48 hours**.
- Provide for a quote “pending validation” (« en attente de validation »): some non-standard quotes will be checked by an administrator before being sent.

### Reception Choices (in C3, C4, and C5)

Three options to present simply:

- **Relay point (« Point relais »):** free;
- **Meeting with a courier in a Libreville neighborhood (« Rendez-vous avec un livreur dans un quartier de Libreville »):** 2 000 FCFA;
- **Delivery to the customer's address (« Livraison à l'adresse du client »):** 2 000 FCFA in Libreville, 3 000 FCFA in Owendo and Akanda.

---

## 6. Administration and Operator Screens

_Used primarily on desktop, with a clean smartphone version._

| No.    | Screen                                             | Priority | Main Content                                                                                                                         |
| ------ | -------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **A1** | Dashboard _(Tableau de bord)_                      | **P1**   | Monthly revenue, margin, number of orders, parcels in transit, payments to confirm, open disputes                                    |
| **A2** | Orders _(Commandes)_                               | **P1**   | Table filterable by status, date, customer, route; search by order number                                                            |
| **A3** | Order detail (admin) _(Détail d'une commande)_     | **P1**   | All customer info, status change, actual weight, actual forwarder cost, calculated net margin, internal notes, action history        |
| **A4** | Quotes to validate _(Devis à valider)_             | **P1**   | Queue of non-standard quotes with Validate (« Valider »), Edit (« Modifier »), or Refuse (« Refuser ») buttons                       |
| **A5** | Payments to confirm _(Paiements à confirmer)_      | **P1**   | List with transaction ID and screenshot, Confirm (« Confirmer ») or Refuse (« Refuser ») button                                      |
| **A6** | Tariffs _(Tarifs)_                                 | **P1**   | Table of tariffs by route and category (cost, customer price, minimum), history of every modification (who, when, old and new value) |
| **A7** | Disputes _(Litiges)_                               | **P2**   | List, detail, photos, qualification (Lambano error, merchant, transport, customer request), decision                                 |
| **A8** | Customers _(Clients)_                              | **P2**   | List, order history, total spent, notes                                                                                              |
| **O1** | Parcel list (France and Gabon) _(Liste des colis)_ | **P1**   | Search by number or name, filter by status, parcel card with status change button, weight entry, photo upload                        |

**Operator view (O1):** a vertical list, large buttons, usable with one hand. It is not a separate application: it uses the same codebase, with limited permissions.

---

## 7. Order Statuses

The customer sees a simplified timeline; the administration sees the complete list. Provide a color badge and a clear label for each.

| Client-Side Status (EN / FR)                                       | Corresponding Internal Step (EN / FR)                                                                  |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| **Request received** (« Demande reçue »)                           | Request received (« Demande reçue »)                                                                   |
| **Quote ready** (« Devis prêt »)                                   | Quote sent (« Devis envoyé »)                                                                          |
| **Payment being verified** (« Paiement en cours de vérification ») | Quote accepted, payment awaiting confirmation (« Devis accepté, paiement en attente de confirmation ») |
| **Order confirmed** (« Commande confirmée »)                       | Paid, purchase completed (« Payée, achat effectué »)                                                   |
| **Received in France** (« Reçue en France »)                       | Received in France, weight checked (« Réceptionnée en France, poids contrôlé »)                        |
| **In transit** (« En transit »)                                    | Shipped (« Expédiée »)                                                                                 |
| **Arrived in Gabon** (« Arrivée au Gabon »)                        | Arrived in Gabon (« Arrivée au Gabon »)                                                                |
| **Available** (« Disponible »)                                     | Available at relay point or meeting point (« Disponible au point relais ou en rendez-vous »)           |
| **Out for delivery** (« Livraison en cours »)                      | Out for delivery (« Livraison en cours »)                                                              |
| **Delivered** (« Livrée »)                                         | Delivered (« Livrée »)                                                                                 |

**Parallel statuses:** Payment top-up requested (« Complément de paiement demandé » — weight difference), Dispute open (« Litige ouvert »), Cancelled (« Annulée »), Refunded (« Remboursée »).

---

## 8. States to Design for Every Screen

- **Empty:** first visit, no orders, with a clear call to action to get started.
- **Loading:** visible indicator, never a blank white screen.
- **Error:** invalid link, product not found, payment refused, connection lost, with an action to retry or contact Lambano.
- **Success:** short, reassuring confirmation after every important action (quote accepted, payment submitted).
- **Slow connection:** discreet message and preservation of current form input.
- **Expired quote:** clear message, button to request an updated quote.

---

## 9. Design Principles

1. **Simplicity:** one primary action per screen, few fields, everyday vocabulary (no logistics jargon).
2. **Price transparency:** no hidden fees, every line is easy to understand.
3. **Reassurance:** visible order number, timeline, reception proofs, WhatsApp button.
4. **Lightweight:** work properly on a weak connection and an entry-level smartphone.
5. **Modularity:** tariffs, routes, and statuses are configurable by the administration; never hard-code a price in a screen. Anticipate adding a future route (Dakar → Gabon) without redesigning the interface.
6. **Accessibility:** sufficient contrast, touch targets of at least **44 px**, text readable in direct sunlight.

---

## 10. Brand Identity

- **Name:** Lambano Connect: in the logo, “CONNECT” replaces “SERVICE” below the word “LAMBANO”, using the same typography. Tagline: **“You find it. Lambano takes care of the rest.” (« Tu trouves. Lambano s'occupe du reste. »)**. Possible subtitle: **“Purchase · Transport · Consolidation · Delivery” (« Achat · Transport · Regroupement · Livraison »)**.
- **Central idea:** a bridge between Europe and Africa.
- **Tone:** warm, direct, reassuring, never bureaucratic.
- **Logo and colors:** the existing Lambano Service logo serves as the base. Palette:
  - Magenta pink: approx. **`#F2186E`**
  - Dark raspberry gradient: approx. **`#A00F48`**
  - Black and white (exact values to be sampled from the logo file).
  - Wordmark “LAMBANO” in elegant serif capitals, subtitle in thin spaced sans-serif. Keep this palette as a starting point and add the necessary UI colors (success, warning, error, grays), checking contrasts—especially white text on pink. The detailed airplane does not read well at small sizes: propose a simplified symbol (the pink circle) for the app icon and favicon.
- Country flags and symbols can help read a route (France, Gabon), to be used sparingly.

---

## 11. Out of Scope for This First Version

Full Dakar spaces, QR codes, _(native mobile app — superseded by Expo app in Post-Sync Roadmap)_, Lambano Business, referral program, writing reviews, multilingual support, online bank card payment. Do not design them, but do not block their future addition.

---

## 12. Information to Confirm with Lambano

1. Exact fonts of the current logo, to be inspected in the source file (the name “Lambano Connect” is decided).
2. Name of the relay point and exact address (displayed in the application).
3. Login by phone with SMS code or by email: decision to be made with the developers.
4. Start date, desired deadline, and feedback format (Figma recommended).
5. Number of revision rounds included in the assignment.
