#!/usr/bin/env bash
# Initialise les labels, jalons (milestones) et tickets du Sprint 1 pour Lambano Connect.
# Prérequis : gh CLI, jq, `gh auth login`, puis `gh auth refresh -s project`.
# Exécuter ./scripts/setup-project.sh en premier (crée le projet et ses champs).
# Usage : ORG=lambano-connect REPO=<repo-name> PROJECT=<project-number> ./scripts/bootstrap.sh
# Idempotent : les labels existants sont mis à jour, les jalons/tickets existants sont ignorés.
# Les descriptions de tickets sont dans scripts/issues/*.md. UPDATE=1 met à jour le titre et la description des tickets existants.
set -euo pipefail
: "${ORG:=lambano-connect}"; : "${REPO:?set REPO}"; : "${PROJECT:?set PROJECT number}"
SLUG="$ORG/$REPO"
ISSUES_DIR="$(dirname "$0")/issues"
command -v jq >/dev/null || { echo "jq is required" >&2; exit 1; }

label() { gh label create "$1" --color "$2" --description "${3:-}" --repo "$SLUG" --force >/dev/null; }

echo "Labels..."
label "type: story" 1D76DB "Tranche fonctionnelle démontrable"
label "type: bug" D73A4A "Anomalie ou régression"
label "type: chore" CFD3D7 "Tâche technique, infra ou outillage"
label "type: decision" FBCA04 "Bloqué en attente du PO ou d'un tiers"
label "area: api" 0E8A16; label "area: web" 5319E7; label "area: mobile" B60205; label "area: shared" 006B75; label "area: infra" 7057FF
label "prio: must" B60205; label "prio: should" FBCA04; label "prio: could" C2E0C6
label "blocked" 000000 "Bloqué par une dépendance"

echo "Milestones..."
# Dates d'échéance = dernier jour des Sprints 2 / 4 / 6 (docs/PROJECT_SETUP.md §8).
: "${M1_DUE:=2026-12-11}"; : "${M2_DUE:=2027-01-08}"; : "${M3_DUE:=2027-02-05}"
existing_ms=$(gh api "repos/$SLUG/milestones?state=all&per_page=100" --jq '.[].title')
milestone() { # title due
  if grep -qxF "$1" <<<"$existing_ms"; then echo "  = $1 (existe)"; return; fi
  gh api "repos/$SLUG/milestones" -f title="$1" -f due_on="$2T23:59:59Z" >/dev/null
  echo "  + $1 (échéance $2)"
}
milestone "M1 - Quote & Catalog live" "$M1_DUE"
milestone "M2 - Payment & Tracking E2E" "$M2_DUE"
milestone "M3 - Production pilot" "$M3_DUE"

echo "Champs du projet..."
PROJECT_ID=$(gh project view "$PROJECT" --owner "$ORG" --format json --jq .id)
FIELDS=$(gh project field-list "$PROJECT" --owner "$ORG" --format json --limit 50)
opt() { jq -r --arg f "$1" --arg o "$2" '.fields[] | select(.name==$f) | .id as $fid
  | (.options // [])[] | select(.name==$o) | "\($fid) \($id)"' <<<"$FIELDS"; }
set_field() { # item field option
  local ids; ids=$(jq -r --arg f "$2" --arg o "$3" '.fields[] | select(.name==$f) | .id as $fid
    | (.options // [])[] | select(.name==$o) | "\($fid) \(.id)"' <<<"$FIELDS")
  [[ -z "$ids" ]] && { echo "    (ignoré $2=$3 : champ/option manquant ; lancer setup-project.sh)"; return; }
  gh project item-edit --id "$1" --project-id "$PROJECT_ID" \
    --field-id "${ids% *}" --single-select-option-id "${ids#* }" >/dev/null
}

existing_issues=$(gh issue list --repo "$SLUG" --state all --limit 1000 --json number,title)

issue() { # num | title | labels | milestone | body-file (in scripts/issues)
  local num="$1" title="$2" labels="$3" ms="$4" file="$ISSUES_DIR/$5.md"
  [[ -f "$file" ]] || { echo "fichier manquant : $file" >&2; exit 1; }
  local found
  found=$(jq -r --arg t "$title" --argjson n "$num" '.[] | select(.title==$t or .number==$n) | .number' <<<"$existing_issues" | head -n1)
  if [[ -n "$found" ]]; then
    if [[ "${UPDATE:-0}" == 1 ]]; then
      gh issue edit "$found" --repo "$SLUG" --title "$title" --body-file "$file" >/dev/null
      echo "  ~ #$found $title (mis à jour)"
    else
      echo "  = #$found $title (existe)"
    fi
    return
  fi
  local url item area prio
  url=$(gh issue create --repo "$SLUG" --title "$title" --label "$labels" --milestone "$ms" --body-file "$file")
  item=$(gh project item-add "$PROJECT" --owner "$ORG" --url "$url" --format json --jq .id)
  area=$(tr ',' '\n' <<<"$labels" | sed -n 's/^area: //p' | head -n1)
  prio=$(tr ',' '\n' <<<"$labels" | sed -n 's/^prio: //p' | head -n1)
  set_field "$item" Status Backlog
  [[ -n "$area" ]] && set_field "$item" Area "$area"
  [[ -n "$prio" ]] && set_field "$item" Priority "${prio^}"
  echo "  + $url"
}

M1="M1 - Quote & Catalog live"
echo "Tickets du Sprint 1..."
issue 1  "Initialiser le monorepo Turborepo (api, web, mobile, shared)" "type: chore,area: infra,prio: must" "$M1" 01-monorepo
issue 2  "CI : lint, typecheck et tests avec filtres par chemin" "type: chore,area: infra,prio: must" "$M1" 02-ci
issue 3  "Dockerfile + docker-compose.prod.yml pour l'API" "type: chore,area: infra,prio: should" "$M1" 03-docker
issue 4  "Projets Vercel pour apps/web et apps/api + déploiements de preview" "type: chore,area: infra,prio: must" "$M1" 04-vercel
issue 5  "Neon Postgres : projet, branches par PR, Drizzle ORM + postgres.js et première migration" "type: chore,area: api,prio: must" "$M1" 05-neon
issue 6  "Better-Auth : connexion e-mail/téléphone, rôles (client, opérateur, admin) et table de sessions unifiée" "type: story,area: api,prio: must" "$M1" 06-auth
issue 7  "Bucket Cloudflare R2 + URL présignées d'upload (WebP < 200 Ko)" "type: story,area: api,prio: must" "$M1" 07-r2
issue 8  "Squelette de l'app Expo + builds EAS (APK Android & TestFlight iOS) + coquille de navigation" "type: story,area: mobile,prio: must" "$M1" 08-expo
issue 9  "Squelette de l'app Next.js + design tokens + connexion" "type: story,area: web,prio: must" "$M1" 09-web
issue 10 "packages/shared : statuts de commande (10 états), monnaie (EUR/FCFA 655,957), schémas Zod et catalogue" "type: story,area: shared,prio: must" "$M1" 10-shared
issue 11 "Définir les interfaces CatalogProvider et PaymentGateway + implémentations mock et manuelle" "type: story,area: api,prio: must" "$M1" 11-interfaces
issue 12 "Intégrer Sentry et PostHog dans api, web et mobile" "type: chore,area: infra,prio: should" "$M1" 12-observability
issue 13 "CONTRIBUTING.md, dossier ADR, .env.example et conventions de branches/PR" "type: chore,area: infra,prio: must" "$M1" 13-contributing
issue 14 "DÉCISION (PO) : fournisseur du catalogue synchronisé et forfait (SetaLabs ?)" "type: decision,prio: must" "$M1" 14-decision-catalog
issue 15 "DÉCISION (PO) : choix du PSP et lancement du dossier KYB (délai 2 à 4 semaines)" "type: decision,prio: must" "$M1" 15-decision-psp
issue 16 "DÉCISION (PO) : nom de domaine, comptes Google Play et Apple Developer (TestFlight)" "type: decision,prio: should" "$M1" 16-decision-domain
issue 17 "Architecture AI-Ready : contrats d'outils MCP, Omnibox C3 (lien + langage naturel) et cartes Generative UI" "type: story,area: shared,prio: should" "$M1" 17-ai-mcp-ready
echo "Terminé. Lors du Sprint 1 planning, renseigner Sprint, Estimate et Screen ID dans l'interface Project."
