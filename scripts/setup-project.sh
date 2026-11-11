#!/usr/bin/env bash
# Creates (or reuses) the "Lambano Connect - MVP" project, its custom fields
# (docs/PROJECT_SETUP.md section 2) and links it to the repo. Idempotent.
# Prereqs: gh CLI with the `project` scope (`gh auth refresh -s project`).
# Usage: ORG=lambano-connect REPO=<repo-name> [SPRINT1_START=YYYY-MM-DD] ./scripts/setup-project.sh
set -euo pipefail
: "${ORG:=lambano-connect}"; : "${REPO:?set REPO}"
: "${TITLE:=Lambano Connect - MVP}"
: "${SPRINT1_START:=2026-11-16}"   # Monday of Sprint 1
: "${SPRINTS:=6}"

gql() { gh api graphql "$@"; }

num=$(gh project list --owner "$ORG" --format json --limit 100 \
  --jq ".projects[] | select(.title==\"$TITLE\") | .number" | head -n1)
if [[ -z "$num" ]]; then
  num=$(gh project create --owner "$ORG" --title "$TITLE" --format json --jq .number)
  echo "Created project #$num"
else
  echo "Reusing project #$num"
fi

read -r pid <<<"$(gql -f query='query($o:String!,$n:Int!){organization(login:$o){projectV2(number:$n){id}}}' \
  -f o="$ORG" -F n="$num" --jq .data.organization.projectV2.id)"

fields() {
  gql -f query='query($id:ID!){node(id:$id){... on ProjectV2{fields(first:50){nodes{
    ... on ProjectV2FieldCommon{id name}
    ... on ProjectV2SingleSelectField{options{name}}}}}}}' -f id="$pid" \
    --jq '.data.node.fields.nodes[]'
}
field_id() { fields | jq -r "select(.name==\"$1\") | .id" | head -n1; }

opts() { # "Name:COLOR" ... -> GraphQL literal list
  local out="" n c
  for o in "$@"; do n=${o%%:*}; c=${o##*:}; out+="{name:\"$n\",color:$c,description:\"\"},"; done
  echo "[${out%,}]"
}

single_select() { # name option...
  local name=$1; shift
  local id; id=$(field_id "$name")
  if [[ -z "$id" ]]; then
    gql -f query="mutation{createProjectV2Field(input:{projectId:\"$pid\",dataType:SINGLE_SELECT,name:\"$name\",singleSelectOptions:$(opts "$@")}){clientMutationId}}" >/dev/null
    echo "  + $name"
  else
    echo "  = $name (exists)"
  fi
}

simple_field() { # name TYPE
  if [[ -z "$(field_id "$1")" ]]; then
    gh project field-create "$num" --owner "$ORG" --name "$1" --data-type "$2" >/dev/null
    echo "  + $1"
  else
    echo "  = $1 (exists)"
  fi
}

echo "Fields..."
# Status is built in; replace its default options (Todo/In Progress/Done) only if
# they don't already match, so existing item values are not wiped on reruns.
status_id=$(field_id Status)
current=$(fields | jq -r 'select(.name=="Status") | [.options[].name] | join(",")')
wanted="Backlog,Ready,In progress,In review,Done"
if [[ "$current" != "$wanted" ]]; then
  gql -f query="mutation{updateProjectV2Field(input:{fieldId:\"$status_id\",singleSelectOptions:$(opts Backlog:GRAY Ready:BLUE 'In progress:YELLOW' 'In review:PURPLE' Done:GREEN)}){clientMutationId}}" >/dev/null
  echo "  ~ Status options -> $wanted"
else
  echo "  = Status (options ok)"
fi

if [[ -z "$(field_id Sprint)" ]]; then
  its=""
  for i in $(seq 1 "$SPRINTS"); do
    d=$(date -d "$SPRINT1_START +$(( (i-1)*14 )) days" +%F)
    its+="{title:\"Sprint $i\",startDate:\"$d\",duration:14},"
  done
  gql -f query="mutation{createProjectV2Field(input:{projectId:\"$pid\",dataType:ITERATION,name:\"Sprint\",iterationConfiguration:{startDate:\"$SPRINT1_START\",duration:14,iterations:[${its%,}]}}){clientMutationId}}" >/dev/null
  echo "  + Sprint ($SPRINTS x 2 weeks from $SPRINT1_START)"
else
  echo "  = Sprint (exists)"
fi

simple_field Estimate NUMBER
single_select Area api:GREEN web:PURPLE mobile:RED shared:BLUE infra:ORANGE
simple_field "Screen ID" TEXT
single_select Priority Must:RED Should:YELLOW Could:GRAY

echo "Linking project to $ORG/$REPO..."
repo_id=$(gh api "repos/$ORG/$REPO" --jq .node_id)
gql -f query='mutation($p:ID!,$r:ID!){linkProjectV2ToRepository(input:{projectId:$p,repositoryId:$r}){clientMutationId}}' \
  -f p="$pid" -f r="$repo_id" >/dev/null

echo "Done. Project number: $num"
echo "Next: ORG=$ORG REPO=$REPO PROJECT=$num ./scripts/bootstrap.sh"
