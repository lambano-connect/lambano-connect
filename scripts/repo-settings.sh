#!/usr/bin/env bash
# Applies docs/PROJECT_SETUP.md section 5 repo settings. Idempotent.
# Usage: ORG=lambano-connect REPO=<repo-name> ./scripts/repo-settings.sh
# Note: branch protection on PRIVATE repos needs a paid plan (GitHub Team).
# On the Free plan that step is skipped with a warning.
set -euo pipefail
: "${ORG:=lambano-connect}"; : "${REPO:?set REPO}"
SLUG="$ORG/$REPO"

echo "Merge settings (squash only, auto-delete branches)..."
gh api -X PATCH "repos/$SLUG" \
  -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
  -F delete_branch_on_merge=true -F allow_auto_merge=true \
  -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=PR_BODY \
  -F has_issues=true -F has_projects=true -F has_wiki=false >/dev/null

echo "Protecting main (PR + 1 approval, status checks, no force push)..."
# Required check contexts are empty until CI exists; add them once the CI issue lands,
# e.g. CHECKS='["lint","typecheck","test"]'.
: "${CHECKS:=[]}"
body=$(cat <<JSON
{
  "required_status_checks": {"strict": true, "contexts": $CHECKS},
  "enforce_admins": false,
  "required_pull_request_reviews": {"required_approving_review_count": 1, "dismiss_stale_reviews": true},
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true
}
JSON
)
if ! out=$(gh api -X PUT "repos/$SLUG/branches/main/protection" --input - <<<"$body" 2>&1); then
  echo "  WARNING: branch protection not applied: $(echo "$out" | head -n1)"
  echo "  (Private repos on the Free plan can't use protection/rulesets. Upgrade to Team or make the repo public, then rerun.)"
fi
echo "Done."
