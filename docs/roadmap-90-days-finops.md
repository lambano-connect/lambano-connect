# Lambano Connect — 90-Day Execution & FinOps Roadmap

> Original: [originals/LambanoConnect90DayRoadmapFinOpsPlan.pdf](originals/LambanoConnect90DayRoadmapFinOpsPlan.pdf) · French: [originals/Lambano_Connect_Feuille_de_route_90_jours_FinOps_FR.pdf](originals/Lambano_Connect_Feuille_de_route_90_jours_FinOps_FR.pdf)

_Technical Architecture & FinOps Plan — V2.0 (Post Dev-Sync)_
_Unified Mobile + Web Sync Architecture, Service Cost Breakdown (Day 1 to Day 90), PO Decision Matrices & Cloud-to-Hetzner/AWS Migration Triggers_

| PROJECT OWNER (PO)       | ENGINEERING TEAM                       | TARGET HORIZON                        | MONTHLY FINOPS CAP    |
| ------------------------ | -------------------------------------- | ------------------------------------- | --------------------- |
| Joseph (Lambano Connect) | PM/Lead Architect + 2 Devs (Part-Time) | Day 1 to Day 90 (Nov 2026 – Jan 2027) | 100 € – 150 € / month |

---

## 1. Confirmed Post-Sync Architecture & Multi-Client State Sync

Following the Monday developer sync, the legacy B2B sourcing specification has been superseded by the October 2026 B2C Shop, Send & Suivi MVP with external partner marketplace synchronization (Shein, TikTok Shop, Zara, Amazon). To ensure zero vendor lock-in and stay near 0 € during development, the team locked the following stack:

### Frontend & Core API Layer

- **Mobile App (Client & Field Operator):** React Native + Expo (EAS), supporting 360px low-bandwidth Android devices in Gabon and single-hand Operator scanning/weighing (O1).
- **Web App (Marketplace + Admin Back-Office):** Next.js (App Router) deployed on Vercel, serving the public/client web store (E1–E10, C1–C15) and Admin views (A1–A8).
- **API Server:** NestJS Modular Monolith deployed on Vercel Serverless Functions for Day 1–90 (zero-config CI/CD), structured with strict domain boundaries for instant Docker extraction.

### Data, Auth, Storage & Workflow Layer

- **Authentication:** Better-Auth (hosted inside our API/Web layer backed by Neon Postgres) supporting JWT + Bearer tokens for Expo and HTTP-only cookies for Next.js.
- **Database:** Neon Serverless PostgreSQL (branching per GitHub PR, auto-suspend, full-text search via `tsvector`).
- **Cache & Queues:** Upstash Serverless Redis (HTTP/REST compatible with Vercel serverless functions).
- **Object Storage:** Cloudflare R2 (S3-compatible, zero egress fees for payment screenshots & parcel photos).

> [!NOTE]
> **Cross-Platform Real-Time State Synchronization (Web ↔ Mobile App)**
> Users frequently browse partner catalogs on the Next.js Web app and switch to the React Native Expo mobile app to pay via Airtel Money/MobiCash or track parcels—or use only one platform. To guarantee seamless synchronization:
> 1. Cart, Draft Quotes & Selections (E6/C5) are persisted server-side in Neon Postgres + cached in Upstash Redis keyed by `user_id` (not local device storage);
> 2. Better-Auth shares a unified session table across Web cookies and Expo SecureStore tokens;
> 3. TanStack Query on both Next.js and Expo invalidates cache on window/app focus and subscribes to status changes so an action on Web reflects on Mobile in <500 ms.

```mermaid
flowchart LR
  subgraph Clients["Clients & Webhooks"]
    Mobile["Mobile App (Expo) - Client + Operator View (O1)"]
    Web["Web App (Next.js) - Marketplace + Admin (A1-A8)"]
    Ext["External Webhooks / APIs (Catalog Sync, PSP, WhatsApp / Resend / Expo)"]
  end

  subgraph API["NestJS Modular Monolith (Vercel)"]
    Auth["Better-Auth Guard (JWT + Session Sync)"]
    Cat["Catalog & Cart (Sync + URL Parser)"]
    Quote["Pricing & Quotes (EUR/FCFA + 48h TTL)"]
    Pay["Payment Adapter (PSP + Manual Proof)"]
    Ord["Order & Logistics (10-State Machine)"]
    Notif["Notification & Sync Bus (Expo Push, Resend Email, WhatsApp Deep-Link)"]
  end

  subgraph Data["Data & Storage Layer"]
    Neon["Neon Serverless Postgres (Users, Orders, Tariffs, FTS)"]
    Upstash["Upstash Serverless Redis (Cross-Device Cart, Catalog Cache, Rate Limiting & BullMQ/QStash)"]
    R2["Cloudflare R2 Storage (Payment Proofs & Parcel Photos via Presigned URLs)"]
  end

  Mobile --> API
  Web --> API
  Ext --> API
  API --> Neon
  API --> Upstash
  API --> R2
```

---

## 2. 90-Day Execution Roadmap Diagram (GitHub Projects Structure)

All work is tracked in a unified GitHub Projects board using a 2-week Sprint cadence across our Turborepo monorepo (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared`). Each milestone delivers a testable vertical slice:

| Workstream               | MONTH 1 (Days 1–30 • Nov)                     | MONTH 2 (Days 31–60 • Dec)                                        | MONTH 3 (Days 61–90 • Jan)                 |
| ------------------------ | --------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| **1. Foundation & Auth** | Domain, GitHub, Neon, R2, Better-Auth         | —                                                                 | —                                          |
| **2. Catalog & Quotes**  | Pricing Engine (A6), SetaLabs/Catalog + C3-C5 | —                                                                 | —                                          |
| **3. Payments (PSP)**    | —                                             | PSP Adapter (C6) + Manual Fallback (A5)                           | —                                          |
| **4. Logistics & O1**    | —                                             | 10-State Tracker (C8-C9), Operator O1, C10                        | —                                          |
| **5. Web & Expo Sync**   | —                                             | Shared Cart/Quote State (Upstash), Expo Mobile P1 + Next.js Admin | —                                          |
| **6. Pilot & Telemetry** | —                                             | —                                                                 | Notifs (WA/Push), 3G Audit, 20-Order Pilot |
| **Milestone**            | **M1: Quote & Catalog Live**                  | **M2: Payment & Tracking E2E**                                    | **M3: Production Pilot**                   |

---

## 3. Pending PO Decisions: Catalog Sync & PSP Comparison Matrices

During today's dev sync, we tested SetaLabs for catalog synchronization and evaluated payment aggregators. Because our NestJS architecture uses strict `CatalogProvider` and `PaymentGateway` adapter interfaces, the engineering team can build the core modules now while Joseph (PO) selects the commercial vendor based on pricing and coverage:

### A. Marketplace Catalog Integration Options (For E1–E10 & C3 Auto-Fill)

_Architectural Note:_ DSers, Importify, and CJdropshipping are primarily designed as Shopify/WooCommerce dropshipping plugins (focusing on AliExpress/1688 fulfillment), whereas Lambano needs European fast-fashion/retail data (Shein, TikTok Shop, Zara, Amazon) extracted into a custom database.

| Provider                                             | Supported Sources                                                             | Pricing Model                                                          | Engineering Verdict & Trade-offs for PO                                                                                                                                                                            |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **1. SetaLabs / RapidAPI Scrapers** _(Tested Today)_ | Shein, TikTok Shop, Zara, Amazon, ASOS (real-time product & search endpoints) | 0 € – 29 € / mo (Freemium tier for dev; ~15–29 €/mo for 10k–50k calls) | **Best for MVP (Day 1–90).** Clean JSON APIs for real-time link parsing (C3) and curated category browsing (E1–E4). Zero upfront commitment; caching responses in Upstash Redis for 24h cuts API calls by 80%.     |
| **2. OpenTrade Commerce (OTCommerce)**               | Shein, Taobao, 1688, Tmall, Alibaba, Amazon, Trendyol                         | ~140 € / mo ($150/mo minimum deposit, $0.006/call per marketplace key) | **Best for Phase 2 Heavy Catalog Sync.** Enterprise-grade normalized catalog & search, but costs ~$150/mo minimum per marketplace—which eats 100% of our 150 € FinOps budget on Day 1. Defer until >150 orders/mo. |
| **3. CJdropshipping API**                            | CJ Global Warehouses, AliExpress/1688, TikTok US/EU                           | 0 € / mo (Free REST API; pay only per wholesale item ordered)          | **Good Supplementary Free Catalog.** Has an official, documented REST API at 0 €/mo, great for unbranded fashion/electronics, but does not fetch official Shein or Zara URLs.                                      |
| **4. DSers / Importify**                             | AliExpress (DSers) / 30+ sites via Chrome Extension (Importify)               | 0 € – 35 € / mo (Requires Shopify/WooCommerce host store)              | **Not Recommended for Custom Stack.** Both lack standalone headless REST APIs for custom Next.js/Expo apps and require a paid Shopify store ($32/mo) as a middleware bridge.                                       |

### B. Payment Service Provider (PSP) Options (Gabon Mobile Money + Expansion)

Joseph's business model charges the client a 2% processing fee (min 500 FCFA) to cover Mobile Money fees. The PO should choose based on where Lambano holds its legal registration and bank account:

| PSP Candidate   | Gabon & Corridor Coverage                                                                                      | Transaction Fees                                                   | PO Decision Criteria (Settlement & Onboarding)                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. pawaPay**  | Direct Telco API in Gabon (Airtel Money + Moov/MobiCash) + Senegal (Wave, Orange, Free) + 18 African countries | ~2.2% – 3.2% (1% pawaPay fee + ~1.2–2.2% MNO fee; 0 € monthly fee) | **Strongest Direct Infrastructure & EUR Settlement.** Settles cross-border in EUR/USD (eliminating the fragile BGFIBank prepaid card workaround), but requires rigorous KYB corporate onboarding (2–4 weeks). |
| **2. CinetPay** | CEMAC (Gabon Airtel & MobiCash) + UEMOA (Senegal Wave/Orange) + Visa/Mastercard                                | ~2.5% – 3.5% (0 € setup/monthly fee)                               | **Fastest CEMAC + UEMOA All-in-One.** Easier onboarding for African-registered entities than pawaPay; includes hosted checkout + direct USSD push + card support out of the box.                              |
| **3. NotchPay** | Strong in Cameroon & CEMAC/UEMOA corridors, developer-friendly modern REST API & webhooks                      | ~2.0% – 3.0% (0 € monthly fee)                                     | **Best Developer DX (Stripe-like).** Verify active production uptime specifically for Gabon MobiCash (+241) direct USSD push on your merchant account tier before locking as sole provider.                   |

> [!TIP]
> **Risk Mitigation Built-In:** Regardless of which PSP Joseph selects, Screen C6 includes a feature-flagged Manual Transaction ID + Screenshot Upload fallback (verified in Admin A5) so Lambano can accept Airtel Money & MobiCash on Day 1 while PSP KYB compliance completes.

---

## 4. Complete Service Inventory & 90-Day Monthly Cost Forecast

Below is every infrastructure, development, and third-party service required from Day 1 to Day 90, mapped against our 100 € – 150 € / month target budget:

| Service & Role                                                                             | Selected Provider                          | Month 1 (Days 1–30) Dev & Internal QA                                      | Month 2 (Days 31–60) Staging & Beta                                  | Month 3 (Days 61–90) Pilot (40–100 Orders)                                    | Tier                       |
| ------------------------------------------------------------------------------------------ | ------------------------------------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------- |
| **1. Domain Name & DNS**                                                                   | Cloudflare Registrar / Namecheap           | 12,00 € (One-off annual purchase, e.g. lambanoconnect.com)                 | 0,00 € (Included in annual)                                          | 0,00 € (Included in annual)                                                   | Paid 1x                    |
| **2. Source Control & Roadmap**                                                            | GitHub Organization + GitHub Projects      | 0,00 € (Free Plan: unlimited private repos, Projects board, 2,000 CI mins) | 0,00 €                                                               | 0,00 €                                                                        | Free                       |
| **3. Web (Next.js) + API (NestJS) Hosting**                                                | Vercel (Serverless Functions + Edge CDN)   | 0,00 € (Hobby/Preview tier during scaffolding)                             | 0,00 € (or 18,50 € if Pro team seat enabled early)                   | 18,50 € ($20 Vercel Pro for commercial prod + longer timeouts)                | Free → Pro                 |
| **4. Mobile App Build & Push**                                                             | Expo (EAS Free Tier) + Google Play Console | 0,00 € (Local/EAS free Android APK preview builds)                         | 23,00 € ($25 one-time Google Play Developer account fee)             | 0,00 € (Expo Push Notifications & OTA updates are 100% free)                  | Free + 1x                  |
| **5. Primary Database**                                                                    | Neon Serverless PostgreSQL                 | 0,00 € (Free Tier: 0.5 GB storage, 190 compute hrs, dev/staging branches)  | 0,00 € (Free Tier)                                                   | 0,00 € – 17,50 € (Free tier easily holds 5,000+ orders; $19 Launch if needed) | Free                       |
| **6. Auth & Session Sync**                                                                 | Better-Auth (Self-hosted in API + Neon DB) | 0,00 € (Open-source, 0 €/MAU, unlimited users & roles)                     | 0,00 €                                                               | 0,00 € (Avoids $25/mo clerk/supabase auth fees)                               | Free                       |
| **7. Redis Cache & Rate Limit**                                                            | Upstash Serverless Redis                   | 0,00 € (Free Tier: 500,000 commands/mo, 256 MB)                            | 0,00 € (Free Tier)                                                   | 0,00 € – 2,00 € (Pay-as-you-go: $0.20 per 100k commands above free)           | Free                       |
| **8. Object Storage (S3)**                                                                 | Cloudflare R2                              | 0,00 € (Free Tier: 10 GB/mo storage, 0 € egress bandwidth)                 | 0,00 € (Client-side <200KB WebP compression keeps usage <1 GB)       | 0,00 € (10 GB = ~50,000 compressed parcel/payment photos)                     | Free                       |
| **9. Catalog Sync API**                                                                    | SetaLabs / RapidAPI (PO Choice)            | 0,00 € (Free sandbox / developer quota during integration)                 | 15,00 € (Basic plan for staging & curated category sync)             | 15,00 € – 28,00 € (Cached in Upstash Redis to minimize API calls)             | PO Choice                  |
| **10. Notifications (Email, Push, WhatsApp)**                                              | Resend (Email) + Expo Push + Meta WA Cloud | 0,00 € (Resend: 3,000 free emails/mo; Expo Push: free)                     | 0,00 € (WhatsApp deep-links free; Meta utility templates ~0.01€/msg) | 3,00 € (~300 automated WhatsApp status messages in pilot)                     | Free/Usage                 |
| **11. Product Analytics & Error Monitoring**                                               | PostHog Cloud + Sentry                     | 0,00 € (PostHog: 1M free events/mo; Sentry: 5k free errors/mo)             | 0,00 €                                                               | 0,00 €                                                                        | Free                       |
| **12. Payment Gateway (PSP)**                                                              | pawaPay / CinetPay / NotchPay              | 0,00 € (Sandbox API integration)                                           | 0,00 € (0 € fixed monthly fee)                                       | 0,00 € Fixed (2.2–3.2% per tx covered by client's 2% processing fee)          | Pass-thru                  |
| **TOTAL PROJECTED INFRASTRUCTURE COST PER MONTH** _(Target Budget: 100 € – 150 € / month)_ | —                                          | **12,00 €** _(Domain purchase only)_                                       | **38,00 €** _(15 € recurring + 23 € 1x Play Store)_                  | **36,50 € – 69,00 €** _(55% below PO's 150 € ceiling)_                        | **97 € – 119 € Total 90d** |

_Note on Apple App Store (Optional):_ In Gabon, over 88% of target customers use Android smartphones (covered by the 23 € one-time Google Play fee or direct APK download) and the iOS users can use the Next.js Mobile Web PWA at 0 €. If Joseph wants a native iOS App Store listing later, Apple charges 99 €/year.

---

## 5. Cloud Evolution Strategy: When to Swap from Serverless to Hetzner vs. AWS

Starting on managed Serverless (Vercel + Neon + Upstash + R2) gives our 2 part-time developers zero DevOps maintenance during the critical 90-day build. However, serverless platforms become expensive or restrictive once traffic and background jobs scale. Below are the exact telemetry triggers for migrating components:

| Component                           | Phase 1: Serverless Cloud (Day 1 – Day 90+ MVP)                               | Phase 2: Move to Hetzner Cloud (Sweet Spot: Months 4–12 / Traction)                                                                                                                                                                                                          | Phase 3: Move to AWS (Enterprise Scale / Series A)                                                                                                                                                     |
| ----------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **NestJS API & Background Workers** | **Vercel Serverless:** Great for fast Git PR previews and low request volume. | **SWAP FIRST (Trigger):** Catalog sync / scraping jobs exceed Vercel's 10s–60s function timeout, OR we need persistent WebSockets / cron workers, OR Vercel bill approaches >40 €/mo. **Target:** Hetzner CX32 VPS (8 GB RAM, 4 vCPU) running Coolify/Docker for ~7,50 €/mo. | **Trigger:** Multi-region high availability required across Europe & Africa, OR strict institutional compliance (PCI-DSS / ISO 27001) mandated by banking partners. **Target:** AWS ECS Fargate / EKS. |
| **PostgreSQL Database**             | **Neon Serverless PG:** 0 € to 17,50 €/mo; instant branching for dev/staging. | **Trigger:** Compute hours stay active 24/7 and storage exceeds 10 GB, pushing Neon bill >35 €/mo. **Target:** Dedicated Hetzner Cloud instance with automated pgBackRest backups to Cloudflare R2 (~12 €/mo).                                                               | **Trigger:** Volume exceeds 2,500+ orders/month across 4+ countries requiring automated Multi-AZ failover & read replicas. **Target:** AWS RDS PostgreSQL / Aurora.                                    |
| **Redis Cache & Job Queue**         | **Upstash Redis:** 0 € while under 500k commands/month.                       | **SWAP WITH NESTJS (Trigger):** The moment NestJS moves to Hetzner, spin up a local Redis 7 Docker container on the same Hetzner VPC. **Cost:** 0,00 € (unlimited commands, sub-millisecond latency for BullMQ catalog sync queues).                                         | **Trigger:** Multiple auto-scaling API nodes require managed clustered Redis failover. **Target:** AWS ElastiCache.                                                                                    |
| **Object Storage (Photos & Docs)**  | **Cloudflare R2:** 0 € up to 10 GB, $0.015/GB after, 0 € egress bandwidth.    | **KEEP ON CLOUDFLARE R2!** Do not move media storage to Hetzner disks. R2's global CDN edge in Africa + zero egress fees is cheaper and faster for Gabon 3G users than self-hosted MinIO.                                                                                    | Keep on R2 or AWS S3 + CloudFront only if deeply coupled with AWS Textract/Rekognition for automated invoice OCR.                                                                                      |
| **Next.js Web Frontend**            | **Vercel:** Global Edge network + automatic image optimization.               | **Optional Swap:** Can either stay on Vercel or run as a Docker container alongside NestJS on Hetzner behind Cloudflare CDN proxy for 0 € extra.                                                                                                                             | AWS CloudFront + ECS / Amplify if consolidating all billing under AWS Activate credits.                                                                                                                |

### How We Guarantee a 2-Hour Migration from Vercel/Neon/Upstash to Hetzner

- **No Proprietary Cloud Runtime Lock-in:** Although NestJS runs on Vercel initially, all endpoints use standard NestJS controllers, standard PostgreSQL connection strings (via Drizzle/Prisma), standard `ioredis`/Upstash adapters, and standard `@aws-sdk/client-s3` presigned URLs.
- **Docker-Ready from Day 1:** We keep a production `Dockerfile` and `docker-compose.prod.yml` in the repository root. When we hit the Phase 2 trigger (e.g., heavy SetaLabs/OTCommerce background catalog sync jobs), moving the API and Redis from Vercel/Upstash to a 7,50 €/month Hetzner VPS requires only running `docker compose up -d` and switching the DNS record of `api.lambanoconnect.com` in Cloudflare.
