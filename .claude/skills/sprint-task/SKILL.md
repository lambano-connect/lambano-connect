---
name: sprint-task
description: Create, update, and manage GitHub issues, sprint milestones (M1–M3), project fields, and PR conventions per docs/PROJECT_SETUP.md and scripts/.
---

# Sprint & GitHub Workflow

**Goal:** Maintain consistency across GitHub Projects, sprints, issues, and PRs per `docs/PROJECT_SETUP.md`.

## Sprint Cadence & Milestones

- **Sprint 1 (Weeks 1-2)**: Foundation, monorepo, auth, Drizzle schema, AI-Ready MCP contracts.
- **Sprint 2 (Weeks 3-4)**: Milestone 1 — Quote & Catalog Live (`M1 - Quote & Catalog live`).
- **Sprint 3 (Weeks 5-6)**: Orders, Paris reception, weight verification.
- **Sprint 4 (Weeks 7-8)**: Milestone 2 — Payment & Tracking E2E (`M2 - Payment & Tracking E2E`).
- **Sprint 5 (Weeks 9-10)**: Admin copilot, operator mobile apps, Air Cargo manifests.
- **Sprint 6 (Weeks 11-12)**: Milestone 3 — Production pilot (`M3 - Production pilot`).

## Script Automation

- Initialize/verify GitHub Project:

  ```bash
  ORG=lambano-connect REPO=lambano-connect ./scripts/setup-project.sh
  ```

- Bootstrap labels, milestones, and Sprint 1 issues:

  ```bash
  ORG=lambano-connect REPO=lambano-connect PROJECT=<number> ./scripts/bootstrap.sh
  ```

## Pull Request Checklist

Verify PR adheres to `.github/pull_request_template.md`:

- [ ] Description of change
- [ ] Linked issue (`Fixes #...`)
- [ ] Type of change (`story`, `bug`, `chore`)
- [ ] Area (`api`, `web`, `mobile`, `shared`, `infra`)
- [ ] Mobile 360px viewport verified
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` passing
