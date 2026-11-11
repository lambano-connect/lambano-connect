## Context
Turborepo monorepo locked at the dev sync: `apps/api` (NestJS modular monolith), `apps/web` (Next.js App Router), `apps/mobile` (Expo / EAS), `packages/shared`. The API must keep strict domain boundaries so modules can be extracted to Docker/Hetzner later.

## Tasks
- [ ] Workspaces + package manager (record choice in the README), Turborepo pipelines for `lint`, `typecheck`, `test`, `build`
- [ ] Base `tsconfig` with project references; `packages/shared` consumable from all three apps
- [ ] ESLint + Prettier shared config
- [ ] Single React version across web and mobile (Expo SDK dictates the version; pin Next.js to match)
- [ ] NestJS skeleton with empty domain modules: `auth`, `catalog`, `pricing`, `orders`, `payments`, `logistics`, `notifications`, `admin`
- [ ] Validate Metro/Expo resolves `packages/shared` inside the monorepo (Helena)

## Acceptance criteria
- [ ] `turbo run lint typecheck test build` passes from a clean clone
- [ ] Expo dev build on an Android device imports a constant from `packages/shared`
- [ ] Next.js and NestJS both import the same constant from `packages/shared`

## Notes
No cross-module imports inside `apps/api` except through module public APIs.

## Sources
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/LambanoConnect90DayRoadmapFinOpsPlan.pdf) §1 stack, §2 GitHub Projects structure
