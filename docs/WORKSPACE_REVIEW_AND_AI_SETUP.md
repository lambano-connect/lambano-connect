# Lambano Connect — Workspace Architecture Review & Claude Code AI Setup

## 1. Executive Summary & Monorepo Topology

Lambano Connect is a specialized cross-border e-commerce and logistics platform engineered to bridge European consumer marketplaces (such as Shein, Zara, Amazon, ASOS, and TikTok Shop) with consumers located in Central Africa, starting with Gabon (Libreville, Owendo, Akanda) and expanding to Senegal. The core business promise—_"Tu trouves. Lambano s'occupe du reste"_—addresses systemic barriers that have traditionally excluded African shoppers from international digital commerce: lack of international payment cards, high and unpredictable air freight tariffs, fragmented customs brokerage, and absence of last-mile package tracking.

To deliver this mission reliably and at scale, the Lambano Connect codebase is architected as a high-performance TypeScript monorepo orchestrated via **pnpm workspaces** and **Turborepo**. The monorepo consolidates four distinct packages and applications:

```text
lambano-connect/
├── apps/
│   ├── api/          # Backend modular monolith (NestJS v12.5, NodeAdapter, Drizzle ORM)
│   ├── web/          # Customer web app & admin portal (Next.js 16.5 App Router, Tailwind v4)
│   └── mobile/       # Cross-platform mobile app (Expo SDK 58, React Native 0.88, NativeWind v4)
├── packages/
│   └── shared/       # Core domain contracts, money math, Zod schemas, 10-state machine, MCP contracts
├── docs/             # Technical specifications, ADRs, database schemas, and designer briefs
└── .claude/          # Developer AI configuration, custom Claude Code skills, and MCP definitions
```

### Monorepo Infrastructure & Build Pipeline

1. **Workspace Management (`pnpm-workspace.yaml` & `package.json`)**:
   The workspace is managed with `pnpm@10.33.0` under strict Node.js runtime constraints (`>=22.0.0`). In `package.json`, unified runtime dependencies are enforced across web and native boundaries using dependency overrides:

   ```json
   "overrides": {
     "react": "19.3.1",
     "react-dom": "19.3.1",
     "@types/react": "^19.1.0",
     "@types/react-dom": "^19.1.0"
   }
   ```

   This strict pinning prevents React version drift between Next.js 16.5 and Expo SDK 58 / React Native 0.88.

2. **Turborepo Pipeline Configuration (`turbo.json`)**:
   Turborepo orchestrates build, lint, typecheck, and test tasks across all workspaces with optimal caching and topological dependency resolution:
   - **`build`**: Declares `dependsOn: ["^build"]`, ensuring that foundational shared packages—specifically `@lambano/shared`—are compiled before dependent applications (`@lambano/api`, `@lambano/web`, and `@lambano/mobile`) commence compilation. Output artifacts are cached (`dist/**`, `.next/**`, excluding `.next/cache/**`).
   - **`@lambano/mobile#build`**: Configured with `dependsOn: ["^build"]` and empty outputs `[]`, executing Expo typecheck and asset bundling verification.
   - **`lint`, `typecheck`, `test`**: All declare `dependsOn: ["^build"]` to guarantee accurate TypeScript declarations from `@lambano/shared`.
   - **`globalPassThroughEnv`**: Securely forwards critical environment variables through Turborepo's cache boundary, including `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `PORT`, `CORS_ORIGIN`, `NEXT_PUBLIC_API_URL`, `EXPO_PUBLIC_API_URL`, `REDIS_URL`, `R2_*`, `CATALOG_PROVIDER`, and `PAYMENT_GATEWAY`.

3. **Code Quality, Formatting & Type Checking**:
   - **Biome v2.6.7 (`biome.json`)**: Serves as the single, lightning-fast formatter and linter across the entire monorepo, replacing the traditional ESLint and Prettier toolchain. Configured with 2-space indentation, 100-character line width, double quotes, and VCS ignore file integration (`vcs.useIgnoreFile: true`). Unsafe parameter decorators are explicitly enabled (`javascript.parser.unsafeParameterDecoratorsEnabled: true`) to support NestJS dependency injection decorators. Markdown frontmatter parsing is natively supported (`markdown.parser.frontmatter: true`).
   - **TypeScript Strict Base (`tsconfig.base.json`)**: Establishes a zero-compromise type environment targeting `ES2023` with `module: "ESNext"` and `moduleResolution: "Bundler"`. Strict flags are fully active: `strict: true`, `noImplicitAny: true`, `strictNullChecks: true`, and `noUncheckedIndexedAccess: true`.
   - **E2E & Mobile Testing (`playwright.config.ts`)**: Automates browser verification across Desktop Chromium and mobile device viewports, specifically targeting the Android Galaxy S9+ profile (360x740 px) to reflect entry-level smartphone constraints in Gabon.

---

## 2. Detailed Application & Package Architecture

### 2.1 Backend API (`apps/api`)

The backend service `@lambano/api` is built on **NestJS v12.5.0**. Rather than relying on legacy Express or Fastify abstraction layers, Lambano Connect configures NestJS on top of `@nestjs/platform-node` using the native `NodeAdapter`:

```typescript
// apps/api/src/main.ts
import { NestFactory } from "@nestjs/core";
import { type NestNodeApplication, NodeAdapter } from "@nestjs/platform-node";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(AppModule, new NodeAdapter());
  // ...
  await app.listen(port);
}
```

This architectural decision yields significant benefits:

- **Direct `node:http` Execution**: Eliminates Express framework middleware overhead and legacy callback wrappers, delivering minimal request latency and native HTTP streaming capabilities.
- **Serverless & Edge Ready**: Allows seamless deployment on modern compute platforms (e.g., Neon serverless Postgres proxies, containerized nodes, or serverless functions) with sub-second cold starts.
- **Streaming & SSE Support**: Enables low-overhead Server-Sent Events (SSE) and Model Context Protocol (MCP) tool invocation streaming directly to web and mobile clients.

#### Modular Monolith Structure

The backend application is partitioned into 8 cohesive domain modules orchestrated in `apps/api/src/app.module.ts`:

1. **`AuthModule`**: Manages authentication, session lifecycle, and RBAC guards via Better-Auth.
2. **`CatalogModule`**: Handles partner catalog ingestion, external URL scraping, and marketplace metadata parsing.
3. **`PricingModule`**: Executes the deterministic pricing engine, applying tariff grids, commission tiers, and freight rates.
4. **`OrdersModule`**: Drives the 10-state order machine, quotes generation, weight verification, and dispute workflows.
5. **`PaymentsModule`**: Orchestrates Gabonese Mobile Money payment verification (Airtel Money, Moov Money) and transaction audits.
6. **`LogisticsModule`**: Coordinates warehouse operations in France (reception O1, parcel inspection, air freight manifests) and delivery relay points in Gabon.
7. **`NotificationsModule`**: Dispatches transactional alerts via SMS, push notifications, and WhatsApp (Phase 2).
8. **`AdminModule`**: Exposes back-office management endpoints for administrative dashboards (A1–A8) and audit logging.

#### Database Architecture & Drizzle ORM

The persistence tier relies on **PostgreSQL** (version 16 / Neon Serverless / Hetzner Cloud) accessed via **Drizzle ORM v0.45.4** and the high-performance **`postgres.js` v3.4.5** client driver. Drizzle was selected over Prisma because it incurs zero Rust binary compilation overhead, features negligible cold-start latency, and operates via type-safe TypeScript expressions directly reflecting SQL semantics.

To support connection pooling through PgBouncer on serverless platforms, database connections are configured with `prepare: false`.

The relational schema defined in `apps/api/src/db/schema.ts` implements **22 relational tables** (expanding the 19 core MVP tables from `docs/database-schema.md` with Better-Auth verification and synchronized partner catalog caching):

| Table Name             | Primary Responsibility                 | Key Columns & Indexes                                                                                |
| :--------------------- | :------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| `user`                 | Core user identity & role              | `id`, `name`, `email`, `role` (`client`, `operator_fr`, `operator_ga`, `admin`), `phone`             |
| `session`              | Active authentication sessions         | `id`, `user_id`, `token`, `expires_at`                                                               |
| `account`              | Social & federated auth providers      | `id`, `user_id`, `account_id`, `provider_id`                                                         |
| `verification`         | Email & SMS OTP verification tokens    | `id`, `identifier`, `value`, `expires_at`                                                            |
| `user_address`         | Customer delivery addresses            | `id`, `user_id`, `city`, `district`, `landmark_description`, `is_default`                            |
| `catalog_product`      | Synchronized partner marketplace items | `id`, `marketplace`, `external_id`, `source_url`, `title`, `merchant_price_eur_cents`                |
| `cart`                 | Customer shopping cart sessions        | `id`, `user_id`, `status` (`active`, `converted`, `abandoned`)                                       |
| `cart_item`            | Items within active carts              | `id`, `cart_id`, `product_url`, `merchant_name`, `quantity`, `unit_price_eur_cents`                  |
| `tariff_route`         | Logistics corridors                    | `id`, `origin_country` (`FR`), `destination_country` (`GA`), `active`                                |
| `tariff_rule`          | Air freight & handling rate tables     | `id`, `route_id`, `category`, `rate_per_kg_eur_cents`, `handling_fee_eur_cents`                      |
| `commission_tier`      | Merchandise commission brackets        | `id`, `min_eur_cents`, `max_eur_cents`, `commission_rate_bps`, `min_fee_eur_cents`                   |
| `tariff_history`       | Audit log of pricing tariff changes    | `id`, `rule_id`, `changed_by_user_id`, `old_rate_cents`, `new_rate_cents`                            |
| `order`                | Core order entity & state tracking     | `id`, `order_number` (`LAM-YYYY-NNNN`), `user_id`, `status`, `parallel_status`, `total_fcfa`         |
| `order_item`           | Line items for confirmed orders        | `id`, `order_id`, `title`, `merchant_url`, `quantity`, `price_eur_cents`                             |
| `quote`                | Formal & provisional customer quotes   | `id`, `order_id`, `merchandise_eur_cents`, `commission_eur_cents`, `freight_eur_cents`, `total_fcfa` |
| `order_status_history` | Immutable log of status transitions    | `id`, `order_id`, `from_status`, `to_status`, `changed_by_user_id`, `comment`                        |
| `payment`              | Mobile Money & card transactions       | `id`, `order_id`, `provider` (`AIRTEL_MONEY`, `MOOV_MONEY`), `amount_fcfa`, `reference`              |
| `shipment`             | Air cargo batches & waybills           | `id`, `manifest_number`, `flight_number`, `status`, `total_weight_grams`                             |
| `media_file`           | Receipt, parcel, and proof images      | `id`, `order_id`, `storage_key` (Cloudflare R2), `mime_type`, `file_size_bytes`                      |
| `dispute`              | Damaged goods or weight discrepancies  | `id`, `order_id`, `reason`, `status` (`OPEN`, `RESOLVED`, `REJECTED`), `resolution_notes`            |
| `notification`         | User notification queue & history      | `id`, `user_id`, `channel` (`SMS`, `PUSH`, `EMAIL`), `title`, `body`, `sent_at`                      |
| `audit_log`            | System-wide administrative action log  | `id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `payload_json`                          |

#### Integer Monetary Discipline

A strict architectural invariant of Lambano Connect is that **floating-point types are strictly forbidden for monetary storage and calculation**. Every financial column in Drizzle is defined either as `integer("..._eur_cents")` (storing Euro values in cents) or `integer("..._fcfa")` (storing Francs CFA as whole integers). This eliminates IEEE 754 rounding artifacts and ensures penny-accurate financial accounting across cross-border currency conversions.

#### Authentication via Better-Auth

Authentication is implemented via **Better-Auth v1.7.22** coupled with the Drizzle PostgreSQL adapter (`drizzleAdapter`). Better-Auth resolves the dual-client authentication challenge:

- **Web Clients (`apps/web`)**: Authenticate using secure, HTTP-only, SameSite cookies managed automatically by Next.js middleware.
- **Mobile Clients (`apps/mobile`)**: Utilize the official `bearer()` plugin (`better-auth/plugins`). Mobile devices authenticate via REST endpoints, receive a cryptographic bearer token, and store it securely in the device's hardware-backed `SecureStore`. The mobile HTTP client transmits this token via the standard `Authorization: Bearer <token>` header.
- Custom user schema extensions attach `role` (default: `"client"`) and `phone` attributes directly to the authenticated user session.

---

### 2.2 Web Application (`apps/web`)

The web client `@lambano/web` is developed with **Next.js 16.5.0** utilizing the modern App Router architecture on **React 19.3.1**.

1. **Styling & Primitive System**:
   - Built on **Tailwind CSS v4** (`@tailwindcss/postcss`), delivering lightning-fast CSS builds without legacy PostCSS overhead.
   - Leverages **Radix UI** primitives (`radix-ui ^1.8.1`) for accessible, unstyled UI foundations, complemented by **Lucide Icons** (`lucide-react ^0.511.0`), `class-variance-authority` for robust component variants, and `tailwind-merge` for deterministic utility merging.

2. **Low-Bandwidth 3G Optimization**:
   Internet connectivity in Central Africa frequently experiences latency spikes and packet loss over 3G cellular connections. Next.js App Router addresses this through:
   - **Server-Side Rendering (SSR)** and **Streaming with Suspense**: Generates initial HTML on the edge/server, delivering instant First Contentful Paint (FCP) without requiring massive client-side JavaScript hydration.
   - **Aggressive Asset Caching & Optimization**: Dynamic image resizing and WebP conversion for merchant catalog images.

3. **Key Routes & User Journeys**:
   - `/`: Landing page articulating the value proposition, live FCFA calculator, and fast-launch access (C2/E1).
   - `/boutique`: Curated marketplace catalog (E1–E10) with server-filtered categories, instant search, and live currency badges.
   - `/panier`: Server-synchronized shopping cart supporting mixed-merchant orders.
   - `/connexion`: Customer authentication portal (C1) utilizing `better-auth/react`.
   - `/admin`: Comprehensive back-office dashboard (A1–A8) for warehouse operators and administrators, facilitating parcel weigh-in, shipment batching, and payment reconciliation.

4. **Generative UI Architecture**:
   The web frontend is designed to consume typed JSON payloads generated by Model Context Protocol (MCP) tool executions and render them as interactive, native React components (`product_card`, `provisional_quote_card`, `order_tracking_card`, `weight_anomaly_alert_card`).

---

### 2.3 Mobile Application (`apps/mobile`)

The mobile application `@lambano/mobile` is engineered with **Expo SDK 58** (`expo ~58.0.24`, `expo-router ~58.0.31`) running **React Native 0.88.1** on **React 19.3.1**.

1. **Component Primitives & Styling**:
   - Styled with **NativeWind v4** (`nativewind ^4.2.7`) coupled with the Tailwind CSS v3 compiler (`tailwindcss ^3.4.17`).
   - Utilizes **RN Reusables** (`@rn-primitives/slot ^1.5.2`), providing accessible, headless component primitives that mirror Radix UI patterns in a native iOS and Android environment.

2. **Gabonese Market Constraints (The 360px Rule)**:
   The dominant mobile devices in Gabon are budget and entry-level Android smartphones (Transsion Holdings brands: Tecno, Infinix, Itel; plus entry-level Samsung Galaxy A-series). These devices present a physical screen width of **360 pixels**. The mobile UI is strictly engineered around three non-negotiable rules:
   - **Strict 360px Baseline**: Layouts are designed and tested at a 360px width. Horizontal scrolling on screens is strictly prohibited.
   - **44x44px Minimum Touch Targets**: All buttons, inputs, tabs, and interactive chips maintain a physical tap area of at least 44x44 pixels to ensure ease of use on low-cost touch digitizers.
   - **Monetary Visual Hierarchy**: The Franc CFA price is always rendered as the **primary, prominent, bold metric** (`text-xl font-bold text-foreground`), with the Euro price displayed as a secondary, muted reference (`text-xs text-muted-foreground`).

3. **EAS Build & Release Profiles (`eas.json`)**:
   - `development`: Builds internal development clients for rapid debugging and iOS simulator testing.
   - `preview`: Produces standalone Android APK packages (`buildType: apk`) for direct distribution, beta testing, and sideloading by Gabonese pilot users without requiring Google Play Store staging.
   - `testflight`: Store distribution profile configured with `m-medium` iOS resource classes, configured to auto-submit builds to Apple TestFlight.
   - `production`: Fully optimized release profile with automatic version code incrementing (`autoIncrement: true`).

---

### 2.4 Shared Domain Core (`packages/shared`)

The `@lambano/shared` package serves as the immutable single source of truth across all applications and toolchains.

#### 1. Currency Parity & Fixed Math (`src/money.ts`)

Under the treaty governing the Franc CFA (XAF/CEMAC), the exchange rate against the Euro is legally fixed:

$$\mathbf{1\ \text{EUR} = 655{,}957\ \text{FCFA}}$$

In `@lambano/shared/src/money.ts`, this parity is codified as an exact constant and supported by deterministic arithmetic functions:

```typescript
export const EUR_TO_FCFA_RATE = 655.957;

/** Converts Euro cents (integer) to whole FCFA (integer) with proper commercial rounding */
export function eurCentsToFcfa(eurCents: number): number {
  return Math.round((eurCents / 100) * EUR_TO_FCFA_RATE);
}

/** Converts whole FCFA (integer) to Euro cents (integer) */
export function fcfaToEurCents(fcfa: number): number {
  return Math.round((fcfa / EUR_TO_FCFA_RATE) * 100);
}

/** Formats an integer FCFA amount with non-breaking spaces (e.g. "12 500 FCFA") */
export function formatFcfa(fcfa: number): string {
  const rounded = Math.round(fcfa);
  const grouped = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${grouped} FCFA`;
}

/** Formats Euro cents as a localized decimal string (e.g. "19,06 €") */
export function formatEurCents(eurCents: number): string {
  const euros = (eurCents / 100).toFixed(2).replace(".", ",");
  const [intPart = "0", decPart = "00"] = euros.split(",");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${groupedInt},${decPart} €`;
}

/** Calculates Gabonese Mobile Money processing fees (2% with a 500 FCFA floor) */
export function calculateProcessingFeeFcfa(amountFcfa: number): number {
  if (amountFcfa <= 0) return 0;
  return Math.max(500, Math.round(amountFcfa * 0.02));
}
```

#### 2. Order Lifecycle Finite State Machine (`src/statuses.ts`)

The Lambano Connect order lifecycle is governed by an explicit Finite State Machine (FSM) comprising **10 canonical sequential states** and **4 parallel/exception states**:

```text
[1. REQUEST_RECEIVED] ──► [2. QUOTE_READY] ──► [3. PAYMENT_VERIFICATION] ──► [4. ORDER_CONFIRMED]
                                                                                       │
┌──────────────────────────────────────────────────────────────────────────────────────┘
▼
[5. RECEIVED_IN_FRANCE] ──► [6. IN_TRANSIT] ──► [7. ARRIVED_IN_GABON] ──► [8. AVAILABLE]
                                                                                  │
┌─────────────────────────────────────────────────────────────────────────────────┘
▼
[9. OUT_FOR_DELIVERY] ──► [10. DELIVERED]

── Parallel / Branching States ────────────────────────────────────────────────────────
• WEIGHT_TOPUP_REQUESTED (Weight discrepancy > 10% requires supplementary payment)
• DISPUTE_OPEN (Damaged, missing, or non-compliant item under investigation)
• CANCELLED (Customer or operator cancellation prior to France shipment)
• REFUNDED (Full or partial reimbursement processed)
```

Role-based state transitions are strictly governed by `canTransitionOrderStatus(from, to, role)` across four authenticated roles: `client`, `operator_fr` (France logistics), `operator_ga` (Gabon relay), and `admin`.

#### 3. Zod Schema Contracts (`src/schemas.ts`)

All external data, API payloads, and form submissions are validated using **Zod**:

- `ORDER_NUMBER_REGEX`: Enforces the canonical order format `^LAM-\d{4}-\d{4,}$` (e.g., `LAM-2026-0042`).
- `MarketplaceSourceSchema`: Validates supported merchant origins (`SHEIN`, `ZARA`, `AMAZON`, `TIKTOK_SHOP`, `ASOS`, `OTHER`).
- `ParcelCategorySchema`: Classifies parcel types (`STANDARD`, `ELECTRICAL`, `BULKY`, `DOCUMENT`) reflecting Solvia air freight categories in `docs/business-model-2026.md`.

---

## 3. ADR 0002 AI Architecture: Omnibox C3, MCP & Generative UI

The architectural blueprint for artificial intelligence in Lambano Connect is formalized in **ADR 0002** (`docs/adr/0002-architecture-ia-chat-ui-et-mcp.md`). The system departs from conventional open-ended chatbots by enforcing deterministic, read-only AI integration bound to structured UI cards.

### The Golden Rule of Lambano AI

> **Golden Rule (Business Model 2026 §14):**
> The AI assistant is strictly read-only. It calculates no prices freely, creates no orders unilaterally, and executes no financial transactions or payments. All pricing must derive deterministically from the database tariff tables, and all state mutations require explicit human confirmation.

### Dual-Layer AI Topology

To prevent confusion between development tooling and user-facing application features, Lambano Connect establishes a clear structural separation:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                       LAMBANO CONNECT AI ARCHITECTURE                       │
├──────────────────────────────────────┬──────────────────────────────────────┤
│ 1. DEVELOPER AI ENVIRONMENT          │ 2. PRODUCTION APPLICATION AI LAYER   │
│    (Workstation / Claude Code CLI)   │    (ADR 0002 Runtime Architecture)   │
├──────────────────────────────────────┼──────────────────────────────────────┤
│ • Root Config: .mcp.json             │ • Contracts: packages/shared/src/    │
│ • Custom Skills: .claude/skills/     │ • Server: apps/api (@nestjs/mcp)     │
│ • Audience: Software Engineers       │ • Audience: Gabonese E-Commerce Users│
│ • 4 Developer MCP Servers:           │ • 5 Domain Read-Only MCP Tools:      │
│   - postgres (live DB inspection)    │   - search_catalog                   │
│   - github (issues, PRs, milestones) │   - parse_product_url                │
│   - fetch (HTML/API spec extraction) │   - simulate_quote                   │
│   - puppeteer (dynamic SPA scraping) │   - get_order_tracking               │
│ • 6 Tailored Developer Skills:       │   - audit_order_anomaly              │
│   - monorepo-quality                 │ • 4 Generative UI Cards:             │
│   - pricing-engine                   │   - product_card                     │
│   - drizzle-schema                   │   - provisional_quote_card           │
│   - mobile-audit                     │   - order_tracking_card              │
│   - mcp-builder                      │   - weight_anomaly_alert_card        │
│   - sprint-task                      │ • Privacy: Zero PII, EU Paris LLMs   │
└──────────────────────────────────────┴──────────────────────────────────────┘
```

### Omnibox C3 URL Routing & Chat Classifier

The primary user interaction interface in `apps/web` and `apps/mobile` is the **Omnibox C3**. Instead of forcing the user to navigate separate search bars and quote calculators, Omnibox C3 acts as a unified input bar evaluated by `classifyOmniboxInput(rawInput)` (`packages/shared/src/mcp.ts`):

1. **Direct URL Detection (`https?://...`)**:
   When a user pastes a product link from Zara, Shein, or Amazon, the regex classifier bypasses the LLM entirely:
   - **Token Cost**: 0 tokens burned.
   - **Latency**: Instant routing (< 10ms) directly to the `parse_product_url` tool.
   - **Output**: Generates a typed `product_card` and prompts for quote generation.

2. **Natural Language Queries**:
   When the user inputs conversational text (e.g., _"Je cherche des baskets blanches taille 42 sous 30 000 FCFA"_), the input is classified as an intent query and routed to the AI orchestrator, invoking `search_catalog` and `simulate_quote`.

### The 5 Deterministic Read-Only Domain MCP Tools

The production backend implements 5 read-only MCP domain tools conforming to `@lambano/shared/src/mcp.ts`:

1. **`search_catalog`**: Queries partner merchant catalogs by keyword, category, and maximum budget in FCFA. Returns validated catalog products.
2. **`parse_product_url`**: Extracts structured metadata (title, price in EUR, product images, package dimensions, weight) from external marketplace URLs.
3. **`simulate_quote`**: Computes an authoritative provisional quote in Euro cents and FCFA based on real-time database tariffs (`tariff_rule`, `commission_tier`). Always attaches the mandatory disclaimer: _"Estimation provisoire soumise à la pesée réelle en France et validation opérateur."_
4. **`get_order_tracking`**: Retrieves the verified status (from the 10-state progression), logistics milestone timeline, and relay collection details for order identifier `LAM-YYYY-NNNN`.
5. **`audit_order_anomaly`**: An operator-facing tool (back-office A2/A4) that analyzes received parcels in France, flagging weight discrepancies exceeding 10% or category misdeclarations.

### Generative UI Cards (`AiUiCardPayloadSchema`)

Rather than streaming unstructured text responses, the LLM outputs structured JSON adhering to the `AiUiCardPayloadSchema` discriminated union (`cardType`):

- **`product_card`**: Renders merchant product preview with localized FCFA pricing.
- **`provisional_quote_card`**: Displays itemized financial breakdown (merchandise, commission, freight, handling, delivery fee, Mobile Money processing fee) with an explicit "Demander la validation" action button.
- **`order_tracking_card`**: Visualizes the 10-step progress bar, current location, and relay collection QR code.
- **`weight_anomaly_alert_card`**: Highlights weight variance between estimated and measured parcel weight, showing the required top-up fee.

### GDPR Compliance, Privacy by Design & Zero PII

Cross-border e-commerce involves sensitive personal and financial data. Lambano Connect enforces rigorous privacy safeguards:

- **Zero PII in LLM Prompts**: Customer full names, telephone numbers, residential street addresses, GPS coordinates, and Mobile Money payment transaction screenshots are **strictly stripped** before prompts are transmitted to the inference model. Prompts only receive pseudonymized order numbers (`LAM-YYYY-NNNN`), product URLs, parcel categories, and integer weights.
- **EU Paris Model Endpoints Only**: All inference requests are constrained to the approved Paris endpoints with Zero Data Retention (ZDR) agreements:
  - **Mistral AI**: Approved API endpoint.
  - **Google Cloud Vertex AI**: Region `europe-west9` (Paris).
  - **AWS Bedrock**: Disabled until a model supports inference strictly within Paris; the current EU geographic profile can route requests to other EU regions.
- No customer data is ever retained or utilized for model training.

---

## 4. Developer MCP Configuration & Selection Rationale

To empower software engineers developing Lambano Connect with Claude Code CLI, the root configuration `.mcp.json` registers 6 specialized Model Context Protocol (MCP) servers:

```json
{
  "mcpServers": {
    "postgres": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-postgres",
        "postgresql://postgres:postgres@localhost:5432/lambano"
      ]
    },
    "github": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_PERSONAL_ACCESS_TOKEN:-}"
      }
    },
    "fetch": {
      "type": "stdio",
      "command": "uvx",
      "args": ["mcp-server-fetch"]
    },
    "puppeteer": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-puppeteer"]
    },
    "next-devtools": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "next-devtools-mcp@latest"]
    },
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--headless"]
    }
  }
}
```

### Detailed Server Rationale & Engineering Justifications

#### 1. `postgres` MCP Server (`@modelcontextprotocol/server-postgres`)

- **Transport & Command**: Stdio via `npx -y @modelcontextprotocol/server-postgres`.
- **Target Database**: `postgresql://postgres:postgres@localhost:5432/lambano`.
- **Engineering Necessity**:
  - The Lambano Connect backend relies on a sophisticated 19-table schema featuring complex relational foreign keys, JSONB payloads, and audit tables.
  - The `postgres` MCP server allows Claude Code to introspect actual database catalogs, verify existing indexes, inspect column types, and test Drizzle SQL queries against local Docker or staging databases without manual developer intervention.
  - Enables direct verification of Better-Auth session tokens and validation of integer money columns (`*_eur_cents`, `*_fcfa`) during database debugging.
- **Anti-Hallucination Advantage**:
  - Eliminates SQL syntax guessing and hallucinated column names. Claude Code inspects live schemas directly before drafting Drizzle schema definitions or database migrations.

#### 2. `github` MCP Server (`@modelcontextprotocol/server-github`)

- **Transport & Command**: Stdio via `npx -y @modelcontextprotocol/server-github`.
- **Authentication**: `GITHUB_PERSONAL_ACCESS_TOKEN: "${GITHUB_PERSONAL_ACCESS_TOKEN:-}"` (configured with bash fallback so unauthenticated runs do not fail schema validation).
- **Engineering Necessity**:
  - Lambano Connect follows a strict 90-day FinOps development roadmap spanning 6 sprints and 3 major milestones (`M1 - Quote & Catalog live`, `M2 - Payment & Tracking E2E`, `M3 - Production pilot`).
  - The `github` MCP server enables Claude Code to query GitHub Issues (#01 through #17+), verify task acceptance criteria, inspect pull requests, and enforce project labeling conventions (`area/api`, `area/mobile`, `type/story`, `p1-high`).
- **Anti-Hallucination Advantage**:
  - Prevents the assistant from fabricating issue numbers or misinterpreting user stories. Pull request descriptions are grounded directly in authoritative GitHub issue requirements.

#### 3. `fetch` MCP Server (`mcp-server-fetch`)

- **Transport & Command**: Stdio via `uvx mcp-server-fetch` (Python UV package runner).
- **Engineering Necessity**:
  - Fast-fashion catalog synchronization (E1–E10) requires continuous inspection of European merchant websites (Shein, Zara, Amazon, ASOS).
  - The `fetch` MCP server rapidly retrieves web pages, converting HTML, JSON-LD microdata, OpenGraph tags, and sitemaps into clean markdown without browser execution overhead.
  - Allows instant retrieval of external library documentation (NestJS v12 release notes, Better-Auth API docs, Expo SDK 58 guides, Drizzle ORM documentation) directly into Claude Code context.
- **Anti-Hallucination Advantage**:
  - Ensures web scraping selectors and API integrations are constructed from current, authentic HTML structures rather than outdated training data.

#### 4. `puppeteer` MCP Server (`@modelcontextprotocol/server-puppeteer`)

- **Transport & Command**: Stdio via `npx -y @modelcontextprotocol/server-puppeteer` (headless Chromium).
- **Engineering Necessity**:
  - Modern e-commerce platforms (notably Shein and TikTok Shop) rely heavily on client-side React hydration, anti-scraping challenges, dynamic image carousels, and client-rendered variant pricing.
  - While `fetch` retrieves static HTML, `puppeteer` executes a complete headless browser session, running client JavaScript, waiting for DOM elements to render, and extracting dynamic pricing.
  - Facilitates headless visual verification by taking screenshots of Next.js and Expo Web pages at the mandatory **360px mobile viewport width**, verifying responsive layouts and touch targets.
- **Anti-Hallucination Advantage**:
  - Validates that CSS selectors and scraping logic work reliably against fully hydrated client-side web applications.

#### 5. `next-devtools` MCP Server (`next-devtools-mcp`)

- **Transport & Command**: Stdio via `npx -y next-devtools-mcp@latest`.
- **Engineering Necessity**:
  - Connects the coding agent to the running Next.js development server for route inspection, runtime diagnostics, and framework-specific tooling.
  - Requires the local Next.js development server to be running before its tools can inspect the application.

#### 6. `playwright` MCP Server (`@playwright/mcp`)

- **Transport & Command**: Stdio via `npx -y @playwright/mcp@latest --headless`.
- **Engineering Necessity**:
  - Provides browser automation for checking local pages and user flows in a headless browser.
  - Runs without sharing personal browser state or credentials.

### Comparison Matrix: Developer MCP Servers

| MCP Server          | Binary & Protocol | Primary Scope                              | Upstream Dependencies              | Key Engineering Advantage                                                  |
| :------------------ | :---------------- | :----------------------------------------- | :--------------------------------- | :------------------------------------------------------------------------- |
| **`postgres`**      | `npx` (stdio)     | Relational DB inspection & query testing   | PostgreSQL 16 / Neon               | Direct schema grounding; eliminates SQL & migration hallucinations.        |
| **`github`**        | `npx` (stdio)     | Issue tracking, sprint management & PRs    | GitHub REST / GraphQL API          | Synchronizes development with the 90-day FinOps sprint roadmap.            |
| **`fetch`**         | `uvx` (stdio)     | Fast static HTML & API documentation       | Python / `uv` runner               | Ultra-fast HTML-to-markdown conversion for merchant microdata & docs.      |
| **`puppeteer`**     | `npx` (stdio)     | Dynamic SPA scraping & 360px visual audits | Node.js / Headless Chromium        | Renders client-hydrated SPAs (Shein/TikTok) & captures mobile screenshots. |
| **`next-devtools`** | `npx` (stdio)     | Next.js routes and runtime diagnostics     | Running Next.js development server | Inspects framework-specific routes and diagnostics during development.     |
| **`playwright`**    | `npx` (stdio)     | Headless browser automation                | Node.js / Headless Chromium        | Verifies local browser flows without personal browser state.               |

---

## 5. Claude Code Skills Suite & Selection Rationale

Complementing the developer MCP servers, six custom Claude Code skills are installed in `.claude/skills/*/SKILL.md`. Each skill codifies domain invariants, prevents common AI hallucinations, and automates repetitive verification workflows.

```text
.claude/skills/
├── monorepo-quality/SKILL.md  # Turborepo, Biome, Vitest, Playwright, typecheck
├── pricing-engine/SKILL.md    # Fixed parity 655.957, integer math, commission grid
├── drizzle-schema/SKILL.md    # 19-table schema, integer money, 10-state machine
├── mobile-audit/SKILL.md      # 360px viewport, 44px touch targets, FCFA hierarchy
├── mcp-builder/SKILL.md       # ADR 0002 contracts, Omnibox routing, Generative UI, zero PII
└── sprint-task/SKILL.md       # 90-day FinOps roadmap, 6 sprints, PR template checklist
```

### Detailed Skill Justifications

#### 1. `monorepo-quality`

- **Location**: `.claude/skills/monorepo-quality/SKILL.md`
- **Domain Invariants Codified**:
  - Turborepo workspace topology across `@lambano/shared`, `@lambano/api`, `@lambano/web`, and `@lambano/mobile`.
  - Topological compilation order: `@lambano/shared` must be compiled (`pnpm --filter @lambano/shared build`) before dependent packages are evaluated.
  - Biome v2.6.7 as the sole linter and formatter, prohibiting legacy `eslint` or `prettier` invocations.
- **Enforced Quality Gates**:
  - `pnpm lint` / `pnpm lint:fix` / `pnpm format`
  - `pnpm typecheck` across all packages
  - `pnpm test` (isolated Vitest test execution)
  - `pnpm build` (full Turborepo build)
  - `pnpm test:e2e` (Playwright test runner)
- **Hallucination Prevention**:
  - Prevents the assistant from generating legacy ESLint configurations or running outdated build commands that ignore monorepo topological dependencies.

#### 2. `pricing-engine`

- **Location**: `.claude/skills/pricing-engine/SKILL.md`
- **Domain Invariants Codified**:
  - Business Model 2026 §14 Golden Rule: Read-only pricing; the assistant never computes quotes freely.
  - Exact legal currency parity: **1 € = 655,957 FCFA** (`EUR_TO_FCFA_RATE = 655.957`).
  - Integer-only monetary representation: Euro cents and whole FCFA. Zero floating-point math.
  - 3-tier merchandise commission grid:
    - Tier 1: `< 50 €` $\rightarrow$ **15%** (minimum fee: **5,00 €** / 3 280 FCFA)
    - Tier 2: `50 € – 150 €` $\rightarrow$ **12%**
    - Tier 3: `> 150 €` $\rightarrow$ **10%**
  - Standard Air freight (**10 € / kg**, 1.0 kg minimum billable) and Express Air (**12 € / kg**).
  - Handling and packaging fee (**2,00 € / package** / 1 312 FCFA).
  - Relay point delivery (**0 FCFA**) vs. Libreville Zone 1 home delivery (**2 000 FCFA**).
  - Airtel & Moov Mobile Money processing fee (**2%** with a **500 FCFA** minimum floor).
  - Mandatory provisional quote disclaimer.
- **Enforced Quality Gates**:
  - Verified via `pnpm --filter @lambano/shared test` against `packages/shared/src/money.ts`.
- **Hallucination Prevention**:
  - Blocks LLM arithmetic hallucinations. All financial figures are produced deterministically through code algorithms.

#### 3. `drizzle-schema`

- **Location**: `.claude/skills/drizzle-schema/SKILL.md`
- **Domain Invariants Codified**:
  - 19-table relational database structure defined in `apps/api/src/db/schema.ts` matching `docs/database-schema.md`.
  - Column naming conventions: `integer("..._eur_cents")` and `integer("..._fcfa")`.
  - Canonical 10-state progression column (`status`) and 4 parallel statuses (`parallel_status`).
  - Order number regex enforcement: `LAM-YYYY-NNNN`.
  - Timezone-aware timestamp conventions: `timestamp("...", { withTimezone: true }).notNull().defaultNow()`.
- **Enforced Quality Gates**:
  - `pnpm db:generate` (Drizzle Kit migration generator)
  - `pnpm db:migrate` (Drizzle migration runner)
  - Live inspection via `postgres` MCP server.
- **Hallucination Prevention**:
  - Prohibits floating-point column declarations (`real`, `doublePrecision`, `numeric` without scale) and prevents the invention of unindexed foreign keys or invalid order statuses.

#### 4. `mobile-audit`

- **Location**: `.claude/skills/mobile-audit/SKILL.md`
- **Domain Invariants Codified**:
  - Target audience environment: entry-level Android devices in Gabon.
  - Strict **360 px** viewport width baseline. Zero horizontal scrolling.
  - Minimum **44 x 44 px** touch target bounding boxes.
  - Price display visual hierarchy: **FCFA prominent & bold** (primary); **EUR muted & small** (secondary).
  - High-contrast badge color mappings for the 10 canonical states and 4 parallel states.
  - Slow 2G/3G network resilience: skeleton screens and optimistic UI state handling.
- **Enforced Quality Gates**:
  - `pnpm test:e2e` utilizing Playwright Galaxy S9+ (360x740 px) emulation.
- **Hallucination Prevention**:
  - Prevents desktop-first layout assumptions, tiny unclickable buttons, and inverted currency displays that confuse African mobile users.

#### 5. `mcp-builder`

- **Location**: `.claude/skills/mcp-builder/SKILL.md`
- **Domain Invariants Codified**:
  - ADR 0002 AI architecture: The 5 deterministic read-only domain tools (`search_catalog`, `parse_product_url`, `simulate_quote`, `get_order_tracking`, `audit_order_anomaly`).
  - Omnibox C3 URL regex routing via `classifyOmniboxInput(rawInput)`.
  - Generative UI card schemas (`product_card`, `provisional_quote_card`, `order_tracking_card`, `weight_anomaly_alert_card`).
  - GDPR privacy guarantees: Zero PII in prompts; EU Paris inference endpoints only.
- **Enforced Quality Gates**:
  - Zod contract validation in `packages/shared/src/mcp.ts` verified via `pnpm --filter @lambano/shared test`.
- **Hallucination Prevention**:
  - Restricts AI outputs to typed UI card payloads; completely blocks unauthorized database mutation attempts.

#### 6. `sprint-task`

- **Location**: `.claude/skills/sprint-task/SKILL.md`
- **Domain Invariants Codified**:
  - 90-day FinOps roadmap spanning 6 sprints and 3 milestones (`M1`, `M2`, `M3`).
  - GitHub project automation scripts (`./scripts/setup-project.sh`, `./scripts/bootstrap.sh`).
  - Pull Request conventions per `.github/pull_request_template.md`:
    - Issue linkage (`Fixes #...`).
    - Change classification (`story`, `bug`, `chore`).
    - Area tagging (`api`, `web`, `mobile`, `shared`, `infra`).
    - 360px mobile viewport verification.
    - 100% green quality gates (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`).
- **Enforced Quality Gates**:
  - PR template checklist compliance and milestone synchronization.
- **Hallucination Prevention**:
  - Eliminates scope creep, unscheduled refactoring, and PR submissions that omit mandatory mobile or test validations.

### Comparison Matrix: Claude Code Skills

| Skill Name             | Core Domain Rules                                                                   | Primary Quality Gate                                         | Hallucination Prevention Mechanism                                             | Workflow Trigger                                       |
| :--------------------- | :---------------------------------------------------------------------------------- | :----------------------------------------------------------- | :----------------------------------------------------------------------------- | :----------------------------------------------------- |
| **`monorepo-quality`** | Turborepo workspaces, Biome linter, Vitest, Playwright                              | `pnpm lint:fix`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Enforces shared build order; eliminates obsolete ESLint/Prettier commands      | Pre-commit check or cross-package refactor             |
| **`pricing-engine`**   | 1 € = 655,957 FCFA, integer cents/FCFA, 3-tier commission, air cargo, mobile money  | `pnpm --filter @lambano/shared test`                         | Replaces LLM arithmetic with deterministic code; enforces quote disclaimers    | Modifying quotes, tariffs, or currency display         |
| **`drizzle-schema`**   | 19-table schema, integer money fields, 10-state machine, `LAM-YYYY-NNNN` format     | `pnpm db:generate`, `pnpm db:migrate`                        | Prohibits float/decimal money columns; restricts order statuses to enum        | Modifying database entities or creating migrations     |
| **`mobile-audit`**     | 360px viewport base, min 44x44px touch targets, FCFA primary / EUR secondary        | `pnpm test:e2e` (Playwright Android 360px emulation)         | Prevents desktop-first layouts, unclickable targets, and inverted currencies   | Creating or updating UI in `apps/web` or `apps/mobile` |
| **`mcp-builder`**      | ADR 0002 5 read-only tools, Omnibox regex classifier, Generative UI cards, zero PII | Zod validation in `packages/shared/src/mcp.ts`               | Displaces unstructured text with typed UI cards; blocks unauthorized DB writes | Implementing AI assistant endpoints or UI cards        |
| **`sprint-task`**      | 90-day FinOps roadmap, 6 sprints, M1–M3 milestones, PR template checklist           | `./scripts/setup-project.sh`, PR template compliance         | Prevents scope drift and ensures PRs link issues and verify 360px mobile       | Starting a sprint task or submitting a PR              |

---

## 6. Domain Order Status Alignment Reference

During Milestone 2 technical investigations, a critical schema alignment was resolved between legacy documentation and the authoritative implementation in `@lambano/shared/src/statuses.ts`.

### Canonical Sequential States vs. Parallel Exception States

The database schema (`apps/api/src/db/schema.ts`) uses two separate columns to track order progress:

1. `status` (`text("status")`): Stores one of the **10 canonical sequential states** through which every successful order progresses.
2. `parallel_status` (`text("parallel_status")`): Stores an optional **parallel or exception state** when an order branches off the happy path.

```typescript
// Official definition from packages/shared/src/statuses.ts
export const ORDER_STATUSES = [
  "REQUEST_RECEIVED",
  "QUOTE_READY",
  "PAYMENT_VERIFICATION",
  "ORDER_CONFIRMED",
  "RECEIVED_IN_FRANCE",
  "IN_TRANSIT",
  "ARRIVED_IN_GABON",
  "AVAILABLE",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export const PARALLEL_ORDER_STATUSES = [
  "WEIGHT_TOPUP_REQUESTED",
  "DISPUTE_OPEN",
  "CANCELLED",
  "REFUNDED",
] as const;
```

### Comprehensive Status Mapping & Visual Badge Specifications

| State Code               | Category       | Client-Facing Label (French)      | Internal Operator Meaning                                                 | Badge Visual Style (Mobile & Web) |
| :----------------------- | :------------- | :-------------------------------- | :------------------------------------------------------------------------ | :-------------------------------- |
| `REQUEST_RECEIVED`       | Canonical (1)  | Demande reçue                     | Nouvelle demande client créée via Omnibox ou catalogue                    | Amber / Yellow (Waiting)          |
| `QUOTE_READY`            | Canonical (2)  | Devis prêt                        | Devis calculé, soumis à l'acceptation du client                           | Amber / Yellow (Action Needed)    |
| `PAYMENT_VERIFICATION`   | Canonical (3)  | Paiement en cours de vérification | Preuve de paiement soumise (Airtel/Moov), en attente validation opérateur | Amber / Yellow (Verification)     |
| `ORDER_CONFIRMED`        | Canonical (4)  | Commande confirmée                | Paiement validé, achat marchand effectué en France                        | Blue / Indigo (Confirmed)         |
| `RECEIVED_IN_FRANCE`     | Canonical (5)  | Reçue en France                   | Colis réceptionné au hub Paris O1, pesé et étiqueté                       | Blue / Indigo (In Hub)            |
| `IN_TRANSIT`             | Canonical (6)  | En transit                        | Colis groupé sur vol Air Cargo régulier vers Libreville (LBV)             | Blue / Indigo (Flight Transit)    |
| `ARRIVED_IN_GABON`       | Canonical (7)  | Arrivée au Gabon                  | Dédouanement fret aérien terminé, transfert hub local                     | Purple / Cyan (Arrival)           |
| `AVAILABLE`              | Canonical (8)  | Disponible                        | Disponible au point relais sélectionné (Libreville/Owendo/Akanda)         | Purple / Cyan (Ready for Pickup)  |
| `OUT_FOR_DELIVERY`       | Canonical (9)  | Livraison en cours                | Pris en charge par le livreur pour livraison à domicile Zone 1            | Purple / Cyan (Last Mile)         |
| `DELIVERED`              | Canonical (10) | Livrée                            | Colis remis au client contre signature ou code OTP                        | Solid Green (Success)             |
| `WEIGHT_TOPUP_REQUESTED` | Parallel       | Complément de paiement demandé    | Écart de pesée > 10 % constaté à Paris, complément requis avant vol       | Warning Amber / Orange            |
| `DISPUTE_OPEN`           | Parallel       | Litige ouvert                     | Réclamation client pour avarie, manquant ou non-conformité                | Warning Orange                    |
| `CANCELLED`              | Parallel       | Annulée                           | Commande annulée avant expédition                                         | Destructive Red                   |
| `REFUNDED`               | Parallel       | Remboursée                        | Remboursement Mobile Money ou avoir émis                                  | Neutral Muted Slate               |

Both `.claude/skills/drizzle-schema/SKILL.md` and `.claude/skills/mobile-audit/SKILL.md` have been updated to reflect these canonical enums, eliminating legacy naming drifts.

### Official Framework, Component Library & Orchestration Skills (`skills.sh`)

In addition to the 6 domain-specific Lambano Connect skills, 20 official framework, main component library, and orchestration skills from the `skills.sh` registry are installed in `.claude/skills/` (and locked in `skills-lock.json`):

| Skill Directory                       | Source Package (`skills.sh`)   | Target Stack / Responsibility                                                                                                        |
| :------------------------------------ | :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| `turborepo`                           | `vercel/turborepo`             | Official Turborepo task pipeline, caching, filtering, and monorepo troubleshooting                                                   |
| `vercel-react-best-practices`         | `vercel-labs/agent-skills`     | Official React 19 and Next.js 16 App Router performance and SSR optimization guidelines                                              |
| `vercel-composition-patterns`         | `vercel-labs/agent-skills`     | Scalable React 19 component composition, compound components, and reusable API patterns                                              |
| `vercel-react-native-skills`          | `vercel-labs/agent-skills`     | React Native 0.88 and Expo performance, list virtualization, and native platform patterns                                            |
| `next-bundle-optimizer`               | `vercel/next.js`               | Official Next.js client bundle size and initial-load route optimization (critical for 3G networks)                                   |
| `next-dev-loop`                       | `vercel/next.js`               | Official Next.js runtime verification workflow combining `/_next/mcp` and browser inspection                                         |
| `shadcn`                              | `shadcn-ui/ui`                 | Official `shadcn/ui` and Radix UI component composition, styling, and CLI workflows                                                  |
| `expo-overview`                       | `expo/skills`                  | Official Expo SDK 58 entry-point router and shared configuration standards                                                           |
| `expo-router`                         | `expo/skills`                  | Official Expo Router file-based navigation, stacks, tabs, modals, and form sheets                                                    |
| `expo-native-ui`                      | `expo/skills`                  | Official Expo native UI patterns, responsive layouts, and platform-appropriate controls                                              |
| `expo-design-system`                  | `expo/skills`                  | Official Expo design tokens, theme structure, and NativeWind v4 component consistency                                                |
| `expo-data-fetching`                  | `expo/skills`                  | Official Expo network requests, offline caching, and loading/error screen states                                                     |
| `eas-app-stores`                      | `expo/skills`                  | Official EAS Build & Submit workflows for Android APK preview and Apple TestFlight                                                   |
| `better-auth-best-practices`          | `better-auth/skills`           | Official Better-Auth v1.7 server/client configuration, Drizzle adapter, and bearer/session plugins                                   |
| `better-auth-security-best-practices` | `better-auth/skills`           | Official Better-Auth rate limiting, CSRF protection, trusted origins, and session hardening                                          |
| `nestjs-best-practices`               | `kadajett/agent-nestjs-skills` | NestJS modular monolith architecture, DI providers, guards, interceptors, and testing patterns                                       |
| `neon-postgres`                       | `neondatabase/agent-skills`    | Official Neon Serverless PostgreSQL connection pooling, branching, and Drizzle integration                                           |
| `playwright-cli`                      | `microsoft/playwright-cli`     | Official Microsoft Playwright E2E testing and mobile viewport automation                                                             |
| `vitest`                              | `antfu/skills`                 | Official Vitest unit/integration testing, mocking, and fast workspace execution                                                      |
| `chief-of-staff`                      | `mattpocock/skills`            | Subagent orchestration skill ("chief of work" / `chief-of-staff`) for coordinating long-running multi-step goals in a single session |

---

## 7. Concrete End-to-End Workflow Integrations

The true power of Lambano Connect's AI setup lies in the synergy between MCP servers and Claude Code skills. The following three scenarios illustrate end-to-end engineering workflows.

### Workflow 1: Implementing a New Merchant URL Scraper for Omnibox C3

**Scenario**: Add ASOS product URL scraping support to `apps/api` and `packages/shared` to enhance Omnibox C3 capabilities (Sprint 2 / Issue #14).

```text
Step 1: Inspect DOM ──► Step 2: Tool Contract ──► Step 3: Implement ──► Step 4: Quality Gate
(fetch / puppeteer)     (mcp-builder skill)       (NestJS service)      (monorepo-quality)
```

1. **Step 1: Inspect Merchant Markup (`fetch` & `puppeteer` MCP Servers)**
   - The developer instructs Claude Code to inspect a sample ASOS product URL using the `fetch` MCP server.
   - Claude Code detects that ASOS delivers dynamic client-rendered variant pricing. The assistant invokes the `puppeteer` MCP server to execute headless Chromium, wait for `#product-price` to hydrate, and extract the JSON-LD schema:

     ```bash
     # MCP Tool call executed via Claude Code:
     # puppeteer.navigate({ url: "https://www.asos.com/fr/prd/..." })
     # puppeteer.evaluate({ script: "document.querySelector('script[type=\"application/ld+json\"]').textContent" })
     ```

2. **Step 2: Codify Tool Contract (`mcp-builder` Skill)**
   - Claude Code invokes the `mcp-builder` skill to ensure the extracted data maps strictly to `CatalogProductSchema` in `packages/shared/src/schemas.ts`:
     - `price_eur_cents`: integer cents (e.g., `4500` for 45,00 €).
     - `merchant_name`: `"ASOS"`.
     - `currency`: `"EUR"`.
     - Ensures zero customer PII is captured.

3. **Step 3: Implement Backend Provider (`apps/api`)**
   - The assistant implements `apps/api/src/catalog/providers/asos.provider.ts`, registering the handler with NestJS's `CatalogModule`.
   - The provider is registered with `@nestjs/mcp`, exposing it to the Omnibox C3 URL classifier.

4. **Step 4: Monorepo Quality Gate Verification (`monorepo-quality` Skill)**
   - Claude Code executes the verification pipeline codified in `monorepo-quality`:

     ```bash
     pnpm --filter @lambano/shared build
     pnpm --filter @lambano/api test
     pnpm lint:fix
     ```

---

### Workflow 2: End-to-End Quote Simulation & Mobile 360px Card Verification

**Scenario**: Implement and audit the `provisional_quote_card` across Next.js Web and Expo Mobile for an ASOS order (Merchandise: 45,00 €, Weight: 1.5 kg, Relay delivery).

```text
Step 1: Query Tariffs ──► Step 2: Calculate ──► Step 3: Render Card ──► Step 4: 360px Audit
(postgres MCP server)    (pricing-engine)       (Web & Mobile UI)       (mobile-audit)
```

1. **Step 1: Query Active Tariffs (`postgres` MCP Server)**
   - Claude Code queries the local PostgreSQL database via the `postgres` MCP server to inspect active rules in `tariff_rule` and `commission_tier`:

     ```sql
     SELECT category, rate_per_kg_eur_cents, handling_fee_eur_cents
     FROM tariff_rule WHERE route_id = 'FR-GA' AND active = true;
     ```

2. **Step 2: Deterministic Calculation (`pricing-engine` Skill)**
   - Claude Code applies the codified financial algorithms:
     - Merchandise: `45,00 €` (4 500 cents).
     - Commission: Bracket `< 50 €` applies 15% ($45{,}00 \times 0{,}15 = 6{,}75\ \text{€}$). Since $6{,}75\ \text{€} > 5{,}00\ \text{€}$ (minimum), commission is `6,75 €` (675 cents).
     - Air Freight: Standard Air at 10 €/kg for 1.5 kg = `15,00 €` (1 500 cents).
     - Handling Fee: `2,00 €` (200 cents).
     - Delivery Fee: Relay Point = `0 FCFA` (0 cents).
     - Total EUR: $45{,}00 + 6{,}75 + 15{,}00 + 2{,}00 = 68{,}75\ \text{€}$ (6 875 cents).
     - Conversion to FCFA:
       $$\text{eurCentsToFcfa}(6875) = \text{round}\left(\frac{6875}{100} \times 655{,}957\right) = \mathbf{45\,097\ \text{FCFA}}$$
     - Mobile Money Fee (Airtel/Moov 2%, min 500 FCFA):
       $$\max(500, \text{round}(45097 \times 0{,}02)) = \max(500, 902) = \mathbf{902\ \text{FCFA}}$$
     - Total Customer Due: $45\,097 + 902 = \mathbf{45\,999\ \text{FCFA}}$.
     - Attaches mandatory disclaimer: _"Estimation provisoire soumise à la pesée réelle en France et validation opérateur."_

3. **Step 3: Component Rendering (`apps/web` & `apps/mobile`)**
   - The assistant constructs the `provisional_quote_card` component using Radix UI on Web and RN Reusables on Mobile, binding the typed payload.

4. **Step 4: Mobile Viewport Audit (`mobile-audit` Skill)**
   - Claude Code executes the automated Playwright mobile test suite:

     ```bash
     pnpm test:e2e
     ```
   - Confirms:
     - Viewport width is strictly **360 px** with zero horizontal overflow.
     - **45 999 FCFA** is rendered in `text-2xl font-bold` as the dominant visual element.
     - **68,75 €** is rendered as secondary muted text (`text-sm text-muted-foreground`).
     - "Demander la validation" action button has a touch area of $320 \times 48\ \text{px}$ (exceeding $44 \times 44\ \text{px}$).

---

### Workflow 3: Database Schema Migration & Sprint Issue Resolution

**Scenario**: Add shipment weigh-in operator notes and measured weight fields for Paris hub operators in Sprint 3 (Issue #28).

```text
Step 1: Read Issue ──► Step 2: Update Schema ──► Step 3: Run Migration ──► Step 4: PR Checklist
(github MCP server)   (drizzle-schema skill)    (postgres MCP verify)    (sprint-task skill)
```

1. **Step 1: Read Acceptance Criteria (`github` MCP Server)**
   - Claude Code queries GitHub Issue #28 via the `github` MCP server, extracting acceptance criteria: add `measured_weight_grams` (`integer`, nullable) and `weigh_in_notes` (`text`, nullable) to the `shipment` table.

2. **Step 2: Update Drizzle Schema (`drizzle-schema` Skill)**
   - Claude Code updates `apps/api/src/db/schema.ts`, adding:

     ```typescript
     measuredWeightGrams: integer("measured_weight_grams"),
     weighInNotes: text("weigh_in_notes"),
     ```
   - Enforces integer representation for weight in grams (no floating-point kilograms).

3. **Step 3: Generate & Apply Migration**
   - Claude Code generates and executes the migration:

     ```bash
     pnpm db:generate
     pnpm db:migrate
     ```
   - The assistant verifies the new columns via the `postgres` MCP server:

     ```sql
     SELECT column_name, data_type, is_nullable
     FROM information_schema.columns
     WHERE table_name = 'shipment' AND column_name IN ('measured_weight_grams', 'weigh_in_notes');
     ```

4. **Step 4: PR Template Compliance (`sprint-task` Skill)**
   - Claude Code prepares the pull request following `.github/pull_request_template.md`:
     - Title: `feat(api): add shipment weigh-in operator notes (Fixes #28)`.
     - Links Issue #28.
     - Checks off mobile 360px verification and monorepo quality gates (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`).

---

## 8. Verification Commands & Operational Quality Gates

The entire workspace setup, architecture, and AI toolchains can be independently verified using the following quality gate commands:

### 1. Automated AI Setup Verification Suite

The project includes a dedicated, dependency-free E2E verification test suite (`scripts/verify-ai-setup.mjs`) verifying all deliverables across 4 tiers:

```bash
# Run the complete verification suite across all 4 tiers
node scripts/verify-ai-setup.mjs

# Run individual verification tiers
node scripts/verify-ai-setup.mjs --tier=1  # Tier 1: Happy Path Deliverables
node scripts/verify-ai-setup.mjs --tier=2  # Tier 2: Boundary, Schema Parsing & Executables
node scripts/verify-ai-setup.mjs --tier=3  # Tier 3: Cross-Feature Integration Checks
node scripts/verify-ai-setup.mjs --tier=4  # Tier 4: Real-World Git & Remote Verification

# Output results in machine-readable JSON format
node scripts/verify-ai-setup.mjs --json
```

### 2. Monorepo Quality & Integrity Commands

```bash
# Biome code formatting and linting
pnpm lint
pnpm lint:fix
pnpm format

# Strict TypeScript verification across all 4 packages
pnpm typecheck

# Fast Vitest unit test suite execution
pnpm test

# Playwright E2E browser and mobile viewport testing
pnpm test:e2e

# Full Turborepo production build compilation
pnpm build
```

### 3. Summary of Quality Gates

| Check Category          | Command                            | Target Criteria                                            |
| :---------------------- | :--------------------------------- | :--------------------------------------------------------- |
| **E2E AI Setup**        | `node scripts/verify-ai-setup.mjs` | 23/23 tests pass across Tiers 1–4                          |
| **Lint & Format**       | `pnpm exec biome check`            | 0 errors, 0 warnings across all packages                   |
| **Type Integrity**      | `pnpm typecheck`                   | Strict compilation green with 0 type errors                |
| **Unit Tests**          | `pnpm test`                        | All Vitest test suites green across packages               |
| **Mobile UX**           | `pnpm test:e2e`                    | Playwright Galaxy S9+ (360px) responsive green             |
| **Production Build**    | `pnpm build`                       | Turborepo builds `@lambano/shared`, `api`, `web`, `mobile` |
| **Git Synchronization** | `git status --porcelain`           | Clean working tree; committed & pushed to `origin/main`    |
