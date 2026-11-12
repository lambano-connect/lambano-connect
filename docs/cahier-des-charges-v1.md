# Lambano Connect — Global Specification: Product & Development

> [!WARNING]
> **Legacy document (v1.0, B2B-first).** For the MVP scope it is superseded by the B2C Shop / Send / Suivi MVP (see [MVP_SCOPE.md](MVP_SCOPE.md), [designer-brief.md](designer-brief.md), [roadmap-90-days-finops.md](roadmap-90-days-finops.md)). It remains the reference for cross-cutting rules not covered elsewhere: roles and server-side permissions (§4), documents (§13), messaging (§14), data model (§15), technical architecture (§16), security & GDPR (§18), AI principles (§19), UX principles (§20), statuses (§22), open decisions (§26) and dev-team rules (§27).
> Original: [originals/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx](originals/Lambano_Connect_Cahier_des_charges_global_Dev_v1.docx)

**Version 1.0 — Product vision, functional architecture, MVP and roadmap**

| Document  |                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------- |
| Product   | Lambano Connect                                                                                 |
| Nature    | Digital platform for commerce, sourcing, intermediation and logistics between Europe and Africa |
| Modules   | Connect / Shop / Business / Logistics / Account / Admin                                         |
| Audiences | Individuals, businesses, suppliers, logistics partners, Lambano team                            |
| Priority  | Build a modular architecture that allows services to be launched progressively                  |

## 1. Lambano Connect vision

Lambano Connect is the digital platform that centralizes Lambano's services around purchasing, sourcing, commercial intermediation, transport and operations tracking between Europe and Africa.

The goal is not to build several independent applications, but a single ecosystem with a shared user account, a shared database, a shared payment/documentation system and specialized modules.

### Guiding principle

A user must be able to move from one service to another without re-creating their account or needlessly re-entering their information.

### Target functional architecture

| Module            | Role                                                           | Priority |
| ----------------- | -------------------------------------------------------------- | -------- |
| Lambano Connect   | Account, dashboard, navigation, notifications, document center | MVP      |
| Lambano Shop      | Product search/purchase and order management                   | V1       |
| Lambano Business  | B2B sourcing, supplier tenders, negotiation and intermediation | V2       |
| Lambano Logistics | Transport, freight forwarding, parcel tracking and delivery    | MVP / V1 |
| Lambano Account   | Profile, addresses, payment methods, invoices and preferences  | MVP      |
| Lambano Admin     | Operational back office and overall management                 | MVP      |
| AI & Automation   | Assistants, recommendations, task automation                   | V2/V3    |

Connect/Account →

## 2. Product objectives

- Digitize the operations Lambano currently handles manually.
- Centralize customers, suppliers, orders, missions, documents, payments and shipments.
- Allow businesses to request sourcing and track their mission end to end.
- Allow Lambano to manage multiple suppliers and multiple cases simultaneously.
- Give clear visibility on the status and next actions of each operation.
- Build an architecture modular enough to add new services without rebuilding the application.
- Prepare for future integration of AI agents to automate part of sourcing, comparisons and tracking.

## 3. Product scope

| Included                  | Not a priority at launch                           |
| ------------------------- | -------------------------------------------------- |
| User and company accounts | Marketplace fully open to all sellers              |
| Sourcing requests         | Autonomous AI making commercial decisions          |
| Supplier management       | Credit / purchase financing                        |
| Quotes and proposals      | Quality or delivery guarantee                      |
| Orders and documents      | Full ERP-grade accounting                          |
| Transport and tracking    | International rollout of all carriers from day one |
| Payment of Lambano fees   | Complex financial wallet                           |
| Lambano back office       | 100% automation without human validation           |

## 4. Users and roles

| Role                                  | Main rights                                                         |
| ------------------------------------- | ------------------------------------------------------------------- |
| Individual customer                   | Shop, orders, tracking, documents, profile                          |
| Business customer                     | Business, sourcing requests, proposals, orders, documents, invoices |
| Lambano administrator                 | Full back-office access                                             |
| Lambano operator                      | Management of missions and operations according to permissions      |
| Sourcing agent                        | Supplier search, quote requests, offer collection                   |
| Supplier                              | Profile, received requests, quotes, documents, orders               |
| Freight forwarder / logistics partner | Assigned transport files, documents, statuses, tracking             |

Permissions must be enforced server-side, not merely hidden in the interface.

## 5. Overall navigation architecture

| Main navigation | Content                                                  |
| --------------- | -------------------------------------------------------- |
| Home            | Summary of services and quick access                     |
| Shop            | Products, cart, orders                                   |
| Business        | New request, missions, proposals, suppliers              |
| Logistics       | Shipments, tracking, history                             |
| Messages        | Conversations with Lambano and authorized partners       |
| Documents       | Quotes, invoices, contracts, proofs, transport documents |
| Notifications   | Alerts and actions to take                               |
| Account         | Profile, company, addresses, preferences, security       |

## 6. Lambano Shop

Lambano Shop is the purchasing-oriented part. It must be designed as an independent module, yet connected to accounts, orders and logistics operations.

### Features

- Catalog / categories.
- Product page.
- Search and filters.
- Cart.
- Order request.
- Delivery address.
- Summary before confirmation.
- Payment according to the chosen business model.
- Order confirmation.
- Order tracking.
- Order history.

### Possible evolutions

- Personalized recommendations.
- Favorite lists.
- Recurring orders.
- AI agent able to build a cart from a need expressed in natural language.

## 7. Lambano Business — B2B module

Lambano Business is a B2B intermediation and sourcing service. Lambano is not the seller of the product: the commercial sale takes place between the client company and the supplier. Lambano invoices its intermediation service and may coordinate the logistics steps.

### Reference business flow

1. The company creates a request.
2. Lambano qualifies the need.
3. Lambano validates the mission scope and, if needed, the intermediation mandate.
4. Lambano searches for suitable suppliers.
5. Suppliers are contacted and invited to submit an offer.
6. Offers are collected and checked.
7. Lambano compares the offers and negotiates if needed.
8. A comparative proposal is presented to the client.
9. The client chooses an offer.
10. The company and the supplier conclude the sale / order.
11. The client pays the supplier directly in the MVP model.
12. Lambano invoices its service/intermediation fees separately.
13. Production and preparation are tracked.
14. Logistics and freight forwarding are organized.
15. Delivery is tracked.
16. The mission is closed and archived.

### Business request fields

| Field               | Example                                                                                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product             | Shoes, furniture, equipment, packaging…                                                                                                                                           |
| Quantity            | 500 units                                                                                                                                                                         |
| Target budget       | Indicative amount                                                                                                                                                                 |
| Purchase country    | France, China, Turkey…                                                                                                                                                            |
| Destination country | Gabon, Senegal…                                                                                                                                                                   |
| Desired lead time   | Date / lead time                                                                                                                                                                  |
| Specifications      | Dimensions, materials, colors, standards…                                                                                                                                         |
| Documents           | Specification document, photos, references                                                                                                                                        |
| Status              | Draft (Brouillon) / Qualification (Qualification) / Sourcing (Sourcing) / Offers (Offres) / Proposal (Proposition) / Ordered (Commandé) / Shipped (Expédié) / Completed (Terminé) |

### Offer comparator

The client must be able to compare offers in a single interface.

| Element         | Display                        |
| --------------- | ------------------------------ |
| Supplier        | Name + verified status         |
| Product price   | Amount + currency              |
| MOQ             | Minimum quantity               |
| Lead time       | Production / availability      |
| Transport       | Separate estimate              |
| Taxes / duties  | Separate estimate if available |
| Lambano fees    | Separate line                  |
| Estimated total | Transparent total              |
| Remarks         | Lambano notes                  |

### Invoicing rule

The intermediation commission must be configurable in the back office. It must not be hard-coded. The calculation may be based on the value of the goods, with tiers or fixed fees depending on the commercial policy.

Example logic: file-handling fee + configurable commission on the value of the goods. Transport, taxes and duties must remain separately identifiable.

## 8. Lambano Logistics

This module centralizes transport and delivery. It can be used after a Shop order or as part of a Business mission.

- Creation of a shipment file.
- Origin / destination.
- Type of parcel or goods.
- Weight / volume.
- Transport documents.
- Assigned freight forwarder or partner.
- Tracking number.
- Transport statuses.
- Event history.
- Customer notifications.
- Proof of delivery.

| Standard status                 | Description                 |
| ------------------------------- | --------------------------- |
| To prepare (À préparer)         | File created                |
| In preparation (En préparation) | Goods being prepared        |
| Shipped (Expédié)               | Departure confirmed         |
| In transit (En transit)         | Transport in progress       |
| Arrived (Arrivé)                | Arrival in country / at hub |
| In customs (En douane)          | Formalities in progress     |
| Out for delivery (En livraison) | Last mile                   |
| Delivered (Livré)               | Proof of delivery recorded  |
| Incident (Incident)             | Issue requiring action      |

## 9. Lambano Account

- Account creation by email / phone.
- Login and account recovery.
- Personal profile.
- Company profile with legal name, contact details and legal information.
- Multiple addresses.
- Company documents.
- Order and mission history.
- Invoices.
- Notification preferences.
- Security and session management.

## 10. Lambano Admin — back office

The back office is Lambano's operational hub.

| Section           | Functions                                          |
| ----------------- | -------------------------------------------------- |
| Dashboard         | Revenue, missions, orders, shipments, alerts, KPIs |
| Customers         | Records, history, documents, status                |
| Companies         | B2B records, requests, missions, invoicing         |
| Business missions | Pipeline, tasks, offers, negotiation, closure      |
| Suppliers         | Supplier database, verification, history           |
| Shop              | Products, orders, customers                        |
| Logistics         | Shipments, partners, incidents                     |
| Invoicing         | Lambano fees, invoices, payment statuses           |
| Documents         | Contracts, quotes, supporting documents, archives  |
| Messages          | Conversations and follow-up                        |
| Users & rights    | Roles, permissions, access                         |
| Settings          | Commissions, statuses, notifications, categories   |

### Business pipeline

Recommended Kanban view:

| Column                               | Main action            |
| ------------------------------------ | ---------------------- |
| New requests (Nouvelles demandes)    | Qualify                |
| Qualification (Qualification)        | Validate the need      |
| Mandate to sign (Mandat à signer)    | Get the terms accepted |
| Sourcing (Sourcing)                  | Search / contact       |
| Offers received (Offres reçues)      | Compare / verify       |
| Negotiation (Négociation)            | Optimize terms         |
| Client proposal (Proposition client) | Send the options       |
| Order (Commande)                     | Track the sale         |
| Logistics (Logistique)               | Track transport        |
| Completed (Terminé)                  | Archive                |
| Dispute (Litige)                     | Handle an issue        |
| Cancelled (Annulé)                   | Close with reason      |

## 11. Supplier portal

- Supplier creation or invitation.
- Supplier record: identity, country, categories, contact details.
- Verification status.
- Received sourcing requests.
- Response to a request.
- Price, MOQ, lead times and terms.
- Upload of documents and photos.
- Messages.
- Order / collaboration history.

A supplier must only see the requests, documents and conversations assigned to them.

## 12. Payments and invoicing

For the Business MVP, Lambano acts as an intermediary and must neither advance the cost of the goods nor take ownership of the stock.

| Flow                           | MVP                                                    |
| ------------------------------ | ------------------------------------------------------ |
| Company → Supplier             | Direct payment between the parties                     |
| Company → Lambano              | Payment of intermediation / service fees               |
| Transport / freight forwarding | Invoiced according to the partner and the chosen model |
| Lambano → Supplier             | No payment for goods in the MVP model                  |

Payment methods must be designed as an interchangeable service so that a suitable PSP can be integrated later.

## 13. Documents and contracts

- Intermediation mandate.
- Quote / commercial proposal.
- Purchase order / supplier documents.
- Lambano invoice.
- Proofs of payment, if provided.
- Transport documents.
- Customs documents, if available.
- Proof of delivery.
- ID documents or company documents as needed.

Each document must be linked to a user, a company, a mission, an order or a shipment.

## 14. Messaging and notifications

- Customer ↔ Lambano conversation.
- Lambano ↔ supplier conversation.
- Lambano ↔ logistics partner conversation.
- Attachments.
- Push / email notifications depending on configuration.
- Required-action notifications.
- Log of important events.

A customer must not automatically gain access to a supplier's direct contact details before the step defined by the intermediation process.

## 15. Data model — initial baseline

| Entity          | Main relations                                   |
| --------------- | ------------------------------------------------ |
| User            | Company, roles, sessions, notifications          |
| Company         | Users, missions, orders, invoices, documents     |
| Product         | Category, supplier, orders                       |
| Order           | Customer, products, payment, shipment            |
| BusinessRequest | Company, mission, documents                      |
| BusinessMission | Request, suppliers, offers, proposal, order      |
| Supplier        | Offers, missions, documents, messages            |
| SupplierOffer   | Mission, supplier, price, lead times, terms      |
| Proposal        | Mission, selected offers, Lambano fees           |
| Shipment        | Order/Mission, freight forwarder, events         |
| Invoice         | Company/User, mission/order, line items, payment |
| Document        | User/Company/Mission/Order/Shipment              |
| Message         | Conversation, users, attachments                 |
| Notification    | User, event, read/unread status                  |
| AuditLog        | User, action, object, date                       |

## 16. API and technical architecture

Developers should favor a modular, API-first architecture.

- Responsive web frontend; mobile app possible depending on the launch strategy.
- Backend separate from the frontend.
- REST or GraphQL API, at the team's technical discretion.
- Secure authentication with role management.
- Relational database recommended for transactional operations.
- Object storage for documents and media.
- Decoupled notification service.
- Interchangeable payment service.
- Interchangeable logistics tracking service.
- Logging of sensitive actions.
- Separate environments: development, staging, production.

## 17. Indicative business API

| Domain        | Indicative endpoints                                           |
| ------------- | -------------------------------------------------------------- |
| Auth          | `/auth/register`, `/auth/login`, `/auth/refresh`               |
| Users         | `/users`, `/users/me`                                          |
| Companies     | `/companies`, `/companies/:id`                                 |
| Shop          | `/products`, `/cart`, `/orders`                                |
| Business      | `/business/requests`, `/business/missions`, `/business/offers` |
| Suppliers     | `/suppliers`, `/suppliers/:id`                                 |
| Logistics     | `/shipments`, `/shipments/:id/events`                          |
| Documents     | `/documents`                                                   |
| Messages      | `/conversations`, `/messages`                                  |
| Payments      | `/payments`, `/invoices`                                       |
| Notifications | `/notifications`                                               |

## 18. Security and compliance

- HTTPS everywhere.
- Passwords hashed and never stored in plain text.
- Backend-side access control.
- Validation of uploaded files.
- Size and type limits on attachments.
- Protection against brute force and API abuse.
- Logs of sensitive actions.
- Regular backups.
- Data retention policy to be defined.
- Plan for the GDPR requirements applicable to European users.
- Clearly separate contractual responsibilities between Lambano, customer, supplier and carrier.

## 19. AI and automation — roadmap

AI must not be a critical dependency of the MVP. It should be added progressively.

- Assistant for creating a Business request from free text.
- Automatic extraction of specifications from a specification document.
- Supplier search and shortlisting.
- Automatic quote comparison.
- Detection of inconsistencies in price, MOQ or lead times.
- Generation of a comparative summary for the client.
- Mission tracking assistant.
- Agent able to prepare a Shop cart.
- Smart notifications and automatic reminders.

Any significant commercial decision must remain human-validated until the system is sufficiently controlled.

## 20. UX/UI principles

- Premium, simple and reassuring interface.
- Clear hierarchy between purchasing, Business and Logistics.
- Status always visible on an order or mission.
- Main actions reachable in 1 to 2 clicks from the dashboard.
- Timeline for long-running operations.
- Readable comparators for supplier offers.
- Documents accessible without searching through several screens.
- Responsive desktop / tablet / mobile.
- Centralized design system to allow rapid product evolution.

Reference visual direction: existing Lambano Connect identity, predominantly black/white with magenta/pink accents, to be formalized in a Figma design system.

## 21. Notifications

| Event                    | Customer | Lambano | Supplier  |
| ------------------------ | -------- | ------- | --------- |
| New request              | ✓        | ✓       | —         |
| New supplier offer       | —        | ✓       | —         |
| Proposal ready           | ✓        | ✓       | —         |
| Customer action required | ✓        | ✓       | —         |
| Order confirmed          | ✓        | ✓       | ✓         |
| Shipment                 | ✓        | ✓       | —         |
| Logistics incident       | ✓        | ✓       | As needed |
| Mission completed        | ✓        | ✓       | —         |

## 22. States and transitions

Statuses must be managed as centralized business values to avoid inconsistencies between frontend, backend and notifications.

- Draft (Brouillon) → Submitted (Soumise) → Qualification (Qualification) → In progress (En cours).
- In progress → Awaiting customer (En attente client) / Awaiting supplier (En attente fournisseur).
- Offers received (Offres reçues) → Proposal (Proposition) → Accepted (Acceptée) / Rejected (Refusée).
- Accepted → Ordered (Commandée) → Shipped (Expédiée) → Delivered (Livrée) → Completed (Terminée).
- At any time: Cancelled (Annulée) or Dispute (Litige), when business rules allow.

## 23. Recommended MVP

| Feature                                | Priority |
| -------------------------------------- | -------- |
| Authentication + accounts              | P0       |
| Dashboard                              | P0       |
| Lambano Business — requests            | P0       |
| Lambano Business — missions / pipeline | P0       |
| Suppliers + offers                     | P0       |
| Comparative proposals                  | P0       |
| Lambano fees + invoicing               | P0       |
| Documents                              | P0       |
| Messaging                              | P0       |
| Notifications                          | P0       |
| Logistics — manual tracking / events   | P0       |
| Shop catalog + cart + order            | P1       |
| Advanced integrated payment            | P1       |
| Automatic carrier tracking             | P1       |
| Native mobile app                      | P2       |
| AI sourcing                            | P2       |

## 24. Product roadmap

| Phase         | Objective                                                                        |
| ------------- | -------------------------------------------------------------------------------- |
| Phase 0       | UX, architecture, database, design system, business rules                        |
| Phase 1 — MVP | Account + Business + suppliers + documents + invoicing + basic logistics + admin |
| Phase 2       | Shop + payment + carrier tracking + messaging improvements                       |
| Phase 3       | Automation + AI + recommendations + mobile experience                            |
| Phase 4       | Marketplace / partners / geographic expansion, subject to business validation    |

## 25. MVP acceptance criteria

1. A user can create an account and complete their profile.
2. A company can create a complete Business request.
3. The Lambano team can turn a request into a mission.
4. Lambano can add multiple suppliers to a mission.
5. Each supplier can receive a request and submit an offer.
6. Lambano can compare offers.
7. Lambano can generate a client proposal.
8. The client can accept or reject the proposal.
9. Lambano can generate its service invoice.
10. An order / operation can be linked to a shipment.
11. The client can track the statuses of their operation.
12. Documents are accessible according to permissions.
13. Notifications are triggered by important events.
14. All critical actions are logged.
15. The administrator can manage users, suppliers, missions, orders, documents and settings.

## 26. Decisions to validate before development

- Frontend / backend / database technology.
- Choice of payment provider.
- Choice of logistics tracking solutions.
- Final policy on commissions and file-handling fees.
- Contractual rules for intermediation and non-circumvention.
- Supplier verification process.
- Launch countries and logistics corridors.
- Dispute management policy.
- Level of KYC/KYB required for companies and suppliers.
- Notification channels: email, SMS, push, WhatsApp, depending on feasibility.
- Mobile strategy: PWA, responsive web or native app.

## 27. Key rules for the development team

- Do not hard-code critical business rules: commissions, statuses, categories and settings must be configurable.
- Do not build Business, Shop and Logistics as three independent databases.
- Every operation must be linkable to a user and, where relevant, to a company.
- Permissions must be checked server-side.
- Status changes must be recorded in a history.
- Documents must be secured and access-controlled.
- Provide unique, stable identifiers for business objects.
- Design for internationalization of currencies, languages and countries from the architecture stage.
- Allow new logistics partners and payment methods to be added.
- Build the product so that AI agents can be added without rewriting the business core.

## 28. Summary for developers

Lambano Connect must be developed as a modular platform. The shared technical core covers identity, companies, documents, notifications, messages, payments and permissions. The business modules — Shop, Business and Logistics — consume this shared foundation.

Lambano Business is especially important in the MVP: it digitizes B2B sourcing and intermediation. Lambano searches and connects; the client and the supplier carry out the sale; Lambano invoices its service. Logistics can then be attached to the mission.

The priority is therefore to build a solid, traceable and extensible foundation rather than a simple ordering application.
