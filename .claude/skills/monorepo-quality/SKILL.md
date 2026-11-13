---
name: monorepo-quality
description: Run, debug, and fix monorepo quality gates (Biome lint/format, TypeScript typecheck across all workspaces, Vitest unit/integration tests, Turborepo builds) with selective target filtering.
---

# Monorepo Quality Workflow

**Goal:** Ensure 100% build hygiene and code quality across `@lambano/shared`, `@lambano/api`, `@lambano/web`, and `@lambano/mobile`.

## Workflow Steps

### 1. Linting & Formatting

Run Biome across the entire monorepo:

```bash
pnpm lint
```

If formatting errors are reported, auto-fix with:

```bash
pnpm lint:fix
```

To format code without lint checks:

```bash
pnpm format
```

### 2. Type Checking

Run TypeScript type checks across all 4 packages via Turborepo:

```bash
pnpm typecheck
```

If errors occur in dependent packages, verify that `@lambano/shared` was built first (`pnpm --filter @lambano/shared build`).

To typecheck a specific workspace in isolation:

```bash
pnpm --filter @lambano/shared typecheck
pnpm --filter @lambano/api typecheck
pnpm --filter @lambano/web typecheck
pnpm --filter @lambano/mobile typecheck
```

### 3. Unit & Integration Tests

Run Vitest tests across all packages:

```bash
pnpm test
```

To test a specific package in isolation:

```bash
pnpm --filter @lambano/shared test
pnpm --filter @lambano/api test
pnpm --filter @lambano/web test
pnpm --filter @lambano/mobile test
```

### 4. Production Build

Verify production bundles build cleanly across all packages:

```bash
pnpm build
```

To build a single package:

```bash
pnpm --filter @lambano/shared build
pnpm --filter @lambano/api build
pnpm --filter @lambano/web build
pnpm --filter @lambano/mobile build
```

### 5. End-to-End Verification (When UI is modified)

Run Playwright E2E smoke tests:

```bash
pnpm test:e2e
```
