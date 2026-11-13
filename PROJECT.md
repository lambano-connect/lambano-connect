# Project: Lambano Connect — Claude Code & MCP Workspace Setup

## Architecture

- **Monorepo Topology**: Turborepo + pnpm workspaces managing 4 packages:
  - `packages/shared` (`@lambano/shared`): Zod schemas, monetary conversion (`1 € = 655,957 FCFA`), 10-state order machine, MCP tool contracts (`src/mcp.ts`).
  - `apps/api` (`@lambano/api`): NestJS v12.5 running on `@nestjs/platform-node` (NodeAdapter `node:http`), Drizzle ORM (19 tables) + `postgres.js`, Better-Auth with Drizzle adapter and bearer plugin.
  - `apps/web` (`@lambano/web`): Next.js 15.5 App Router, Tailwind CSS v4, Radix UI, Generative UI cards.
  - `apps/mobile` (`@lambano/mobile`): Expo SDK 58, Expo Router, NativeWind v4, RN Reusables, EAS build profiles.
- **AI & MCP Architecture (ADR 0002)**:
  - Omnibox C3 URL parsing / chat classifier.
  - 5 deterministic read-only domain MCP tools in `@lambano/shared/src/mcp.ts`: `search_catalog`, `parse_product_url`, `simulate_quote`, `get_order_tracking`, `audit_order_anomaly`.
  - Generative UI cards: `product_card`, `provisional_quote_card`, `order_tracking_card`, `weight_anomaly_alert_card`.
  - GDPR Compliance: Zero PII in LLM context, EU Paris endpoints only.
- **Developer AI Environment**:
  - Claude Code CLI (v2.1.318) configuration.
  - Project-level MCP configuration: `.mcp.json` declaring stdio MCP servers for `postgres`, `github`, `fetch`, and `puppeteer`.
  - Project-level Claude Code skills: `.claude/skills/<skill-name>/SKILL.md` with YAML frontmatter.

## Feature Inventory

| #   | Feature                                      | Description                                                                                                                         | Milestone | Source                              |
| --- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------- | ----------------------------------- |
| 1   | Workspace Technical Review Report            | Comprehensive report in repository summarizing architecture, tech stack, and rationale for all skills and MCP servers               | M2        | ORIGINAL_REQUEST.md § R1            |
| 2   | Monorepo Architecture Analysis               | In-depth breakdown of `apps/api`, `apps/web`, `apps/mobile`, `packages/shared`, Turborepo pipelines, and ADR 0002                   | M2        | ORIGINAL_REQUEST.md § R1, README.md |
| 3   | Skills & MCP Selection Rationale             | Concrete justifications for each selected skill and MCP server directly tied to Lambano Connect requirements                        | M2        | ORIGINAL_REQUEST.md § R1            |
| 4   | Project MCP Configuration (`.mcp.json`)      | Project-scoped MCP server registration at repository root with `postgres`, `github`, `fetch`, `puppeteer`                           | M1        | ORIGINAL_REQUEST.md § R2            |
| 5   | Claude Code Skills Suite (`.claude/skills/`) | 6 tailored Claude Code skills: `monorepo-quality`, `pricing-engine`, `drizzle-schema`, `mobile-audit`, `mcp-builder`, `sprint-task` | M1        | ORIGINAL_REQUEST.md § R2            |
| 6   | Workspace Git Hygiene                        | Update `.gitignore` with `.agents/` so internal coordination metadata does not dirty the tree or fail Biome linter                  | M1        | Survey Reports                      |
| 7   | Schema & Operational Executable Verification | Automated validation of `.mcp.json` schema, executable resolution (`which`), and skills YAML frontmatter parsing                    | M3        | ORIGINAL_REQUEST.md § AC            |
| 8   | Monorepo Quality Gate Verification           | Verification that Biome, TypeScript, unit tests, and builds remain 100% green                                                       | M3        | Survey Reports                      |
| 9   | Git Staging of Project Deliverables          | Staging `docs/WORKSPACE_REVIEW_AND_AI_SETUP.md`, `.mcp.json`, `.claude/skills/`, `.gitignore`                                       | M4        | ORIGINAL_REQUEST.md § R3, AC        |
| 10  | Clean Working Tree Assurance                 | Verification of clean git working tree on project deliverables                                                                      | M4        | ORIGINAL_REQUEST.md § AC            |
| 11  | Push to Remote `origin/main`                 | Pushing commits directly to `git@github.com:lambano-connect/lambano-connect.git` on `main` branch                                   | M4        | ORIGINAL_REQUEST.md § R3, AC        |

## Milestones

| #   | Name                                    | Scope                                                                            | Dependencies | Status      |
| --- | --------------------------------------- | -------------------------------------------------------------------------------- | ------------ | ----------- |
| 1   | Skills & MCP Configuration Setup        | Create `.mcp.json`, 6 `.claude/skills/*/SKILL.md`, and update `.gitignore`       | None         | DONE        |
| 2   | Technical Review Deliverable            | Author comprehensive `docs/WORKSPACE_REVIEW_AND_AI_SETUP.md`                     | M1           | DONE        |
| 3   | Quality Gate & Operational Verification | Validate JSON/YAML schemas, executable resolution, Biome linting, and test suite | M1, M2       | DONE        |
| 4   | Git Commit & Push to GitHub             | Stage deliverables, verify clean tree, commit on `main`, push to `origin/main`   | M1, M2, M3   | IN_PROGRESS |

## Interface Contracts

### Workspace ↔ Claude Code CLI

- Project MCP configuration file: `.mcp.json` at project root with schema `{"mcpServers": {"<name>": {"type": "stdio", "command": "...", "args": [...]}}}`.
- Project skills directory: `.claude/skills/<skill-name>/SKILL.md` with YAML frontmatter `name` and `description`.
- All referenced executables (`npx`, `uvx`) must resolve successfully on host Linux PATH.

### Repository Deliverables ↔ Git Remote

- Remote: `origin` -> `git@github.com:lambano-connect/lambano-connect.git`
- Branch: `main`
- Commit message: descriptive semantic commit
- Staged paths: `docs/WORKSPACE_REVIEW_AND_AI_SETUP.md`, `.mcp.json`, `.claude/skills/`, `.gitignore`, `PROJECT.md`

## Code Layout

- `.mcp.json`: Repository root MCP configuration.
- `.claude/skills/`:
  - `monorepo-quality/SKILL.md`
  - `pricing-engine/SKILL.md`
  - `drizzle-schema/SKILL.md`
  - `mobile-audit/SKILL.md`
  - `mcp-builder/SKILL.md`
  - `sprint-task/SKILL.md`
- `docs/WORKSPACE_REVIEW_AND_AI_SETUP.md`: Comprehensive review report deliverable.
- `.gitignore`: Workspace ignore rules including `.agents/`.
