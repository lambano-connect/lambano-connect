#!/usr/bin/env bash
# Bootstraps labels, milestones and Sprint 1 issues for Lambano Connect.
# Prereqs: gh CLI, jq, `gh auth login`, then `gh auth refresh -s project`.
# Run ./scripts/setup-project.sh first (creates the project and its fields).
# Usage: ORG=lambano-connect REPO=<repo-name> PROJECT=<project-number> ./scripts/bootstrap.sh
# Safe to rerun: existing labels are updated, existing milestones/issues are skipped.
set -euo pipefail
: "${ORG:=lambano-connect}"; : "${REPO:?set REPO}"; : "${PROJECT:?set PROJECT number}"
SLUG="$ORG/$REPO"
command -v jq >/dev/null || { echo "jq is required" >&2; exit 1; }

label() { gh label create "$1" --color "$2" --description "${3:-}" --repo "$SLUG" --force >/dev/null; }

echo "Labels..."
label "type: story" 1D76DB; label "type: bug" D73A4A; label "type: chore" CFD3D7; label "type: decision" FBCA04 "Blocked on the PO or an external party"
label "area: api" 0E8A16; label "area: web" 5319E7; label "area: mobile" B60205; label "area: shared" 006B75; label "area: infra" 7057FF
label "prio: must" B60205; label "prio: should" FBCA04; label "prio: could" C2E0C6
label "blocked" 000000

echo "Milestones..."
# Due dates = last day of Sprint 2 / 4 / 6 (docs/PROJECT_SETUP.md section 8). Override if the start slips.
: "${M1_DUE:=2026-12-11}"; : "${M2_DUE:=2027-01-08}"; : "${M3_DUE:=2027-02-05}"
existing_ms=$(gh api "repos/$SLUG/milestones?state=all&per_page=100" --jq '.[].title')
milestone() { # title due
  if grep -qxF "$1" <<<"$existing_ms"; then echo "  = $1 (exists)"; return; fi
  gh api "repos/$SLUG/milestones" -f title="$1" -f due_on="$2T23:59:59Z" >/dev/null
  echo "  + $1 (due $2)"
}
milestone "M1 - Quote & Catalog live" "$M1_DUE"
milestone "M2 - Payment & Tracking E2E" "$M2_DUE"
milestone "M3 - Production pilot" "$M3_DUE"

echo "Project fields..."
PROJECT_ID=$(gh project view "$PROJECT" --owner "$ORG" --format json --jq .id)
FIELDS=$(gh project field-list "$PROJECT" --owner "$ORG" --format json --limit 50)
# opt <field> <option> -> "fieldId optionId" (empty if the field/option doesn't exist)
opt() { jq -r --arg f "$1" --arg o "$2" '.fields[] | select(.name==$f) | .id as $fid
  | (.options // [])[] | select(.name==$o) | "\($fid) \(.id)"' <<<"$FIELDS"; }
set_field() { # item field option
  local ids; ids=$(opt "$2" "$3")
  [[ -z "$ids" ]] && { echo "    (skip $2=$3: field/option missing; run setup-project.sh)"; return; }
  gh project item-edit --id "$1" --project-id "$PROJECT_ID" \
    --field-id "${ids% *}" --single-select-option-id "${ids#* }" >/dev/null
}

existing_issues=$(gh issue list --repo "$SLUG" --state all --limit 1000 --json title --jq '.[].title')

issue() { # title | labels | milestone | body
  if grep -qxF "$1" <<<"$existing_issues"; then echo "  = $1 (exists)"; return; fi
  local url item area prio
  url=$(gh issue create --repo "$SLUG" --title "$1" --label "$2" --milestone "$3" --body "$4")
  item=$(gh project item-add "$PROJECT" --owner "$ORG" --url "$url" --format json --jq .id)
  # Mirror labels into the project's single-select fields.
  area=$(tr ',' '\n' <<<"$2" | sed -n 's/^area: //p' | head -n1)
  prio=$(tr ',' '\n' <<<"$2" | sed -n 's/^prio: //p' | head -n1)
  set_field "$item" Status Backlog
  [[ -n "$area" ]] && set_field "$item" Area "$area"
  [[ -n "$prio" ]] && set_field "$item" Priority "${prio^}"
  echo "  + $url"
}

M1="M1 - Quote & Catalog live"
echo "Sprint 1 issues..."
issue "Scaffold Turborepo monorepo (api, web, mobile, shared)" "type: chore,area: infra,prio: must" "$M1" "Workspaces, TS config, ESLint/Prettier, single React version. Validate Metro/Expo works in the monorepo (Helena)."
issue "CI: lint, typecheck, test with path filters" "type: chore,area: infra,prio: must" "$M1" "GitHub Actions. Web-only changes must not trigger mobile builds. Protect main, require 1 review."
issue "Dockerfile + docker-compose.prod.yml for the API" "type: chore,area: infra,prio: should" "$M1" "Keeps the Vercel -> Hetzner migration path open."
issue "Vercel projects for apps/web and apps/api + preview deploys" "type: chore,area: infra,prio: must" "$M1" "Root directories per app. Preview per PR."
issue "Neon Postgres: project, per-PR branches, ORM choice (Drizzle or Prisma) + first migration" "type: chore,area: api,prio: must" "$M1" "Record the ORM choice as an ADR."
issue "Better-Auth: email/phone login, roles (client, operator, admin), unified session table" "type: story,area: api,prio: must" "$M1" "Bearer token for Expo (SecureStore), HTTP-only cookie for Next.js."
issue "Cloudflare R2 bucket + presigned upload URLs (WebP < 200 KB)" "type: story,area: api,prio: must" "$M1" "For payment proofs and parcel photos."
issue "Expo app skeleton + EAS preview build + navigation shell" "type: story,area: mobile,prio: must" "$M1" "Android 360 px target. Login screen wired to Better-Auth."
issue "Next.js app skeleton + design tokens + login" "type: story,area: web,prio: must" "$M1" "App Router. Login wired to Better-Auth."
issue "packages/shared: order state enum (10 states), money (EUR/FCFA 655.957), Zod schemas" "type: story,area: shared,prio: must" "$M1" "Single source of truth for API and both clients."
issue "Define CatalogProvider and PaymentGateway interfaces + mock implementations" "type: story,area: api,prio: must" "$M1" "Lets the team build while the PO picks the vendors."
issue "Sentry + PostHog wired in api, web, mobile" "type: chore,area: infra,prio: should" "$M1" "Free tiers."
issue "CONTRIBUTING.md, ADR folder, .env.example, branch/PR conventions" "type: chore,area: infra,prio: must" "$M1" "Short and practical."
issue "DECISION (PO): catalog provider and plan (SetaLabs?)" "type: decision,prio: must" "$M1" "Needed before the end of Sprint 2."
issue "DECISION (PO): PSP choice and start KYB onboarding (2-4 weeks lead time)" "type: decision,prio: must" "$M1" "Legal entity and bank account location drive the choice. Manual fallback ships anyway."
issue "DECISION (PO): domain purchase and Google Play developer account" "type: decision,prio: should" "$M1" "Domain needed for api.<domain> and email sending."
echo "Done. At Sprint 1 planning, set Sprint, Estimate and Screen ID in the Project UI."
