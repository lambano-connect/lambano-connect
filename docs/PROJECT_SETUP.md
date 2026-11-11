# GitHub Projects setup - Lambano Connect

## 0. Scripted setup
Sections 1, 2 and 5 plus the labels, milestones and Sprint 1 issues are scripted. All scripts are safe to rerun.
```bash
gh auth refresh -s project
export ORG=lambano-connect REPO=lambano-connect
./scripts/setup-project.sh                  # project, custom fields, link to repo -> prints PROJECT number
./scripts/repo-settings.sh                  # squash only, auto-delete branches, protect main
PROJECT=<number> ./scripts/bootstrap.sh     # labels, milestones (with due dates), Sprint 1 issues
```
Still manual in the UI: team/Joseph access (§1), views (§3), workflows (§4).
Branch protection on a private repo needs the GitHub Team plan.

## 1. Create the project
Org `lambano-connect` > Projects > New project > Board. Name it **Lambano Connect - MVP**. Note its number for `bootstrap.sh`.
Set repo access so the whole team can write and Joseph can read.

## 2. Custom fields
| Field | Type | Values |
|---|---|---|
| Status | Single select | Backlog, Ready, In progress, In review, Done |
| Sprint | Iteration | 2-week iterations, start Monday of the first sprint, 6 iterations |
| Estimate | Number | 1, 2, 3, 5, 8 (1 point = about half a day of focused work) |
| Area | Single select | api, web, mobile, shared, infra |
| Screen ID | Text | E1..E10, C1..C15, A1..A8, O1 |
| Priority | Single select | Must, Should, Could |
| Milestone | built in | M1, M2, M3 |

Rule: nothing enters a sprint without acceptance criteria and an estimate of 5 or less. Split anything bigger.

## 3. Views
1. **Board - current sprint**: filter `sprint:@current`, group by Status.
2. **Backlog**: table, filter `status:Backlog`, sort by Priority then Screen ID.
3. **Roadmap**: Roadmap layout, group by Milestone, date field = Sprint. This is the view Joseph gets.
4. **By person**: table grouped by Assignee, filter `sprint:@current`.
5. **PO decisions**: filter `label:"type: decision"`. Review it with Joseph every sprint.

## 4. Built-in workflows (Project settings > Workflows)
- Item added to project -> Status = Backlog
- Pull request merged -> Status = Done
- Item closed -> Status = Done
- Item reopened -> Status = In progress
- Auto-add: issues from the repo with no filter

## 5. Repo settings
- Protect `main`: PR required, 1 approval, status checks required, no force push.
- Squash merge only, auto-delete merged branches.
- Branch naming: `feat/C6-psp-adapter`, `fix/...`, `chore/...`.
- Issues are closed through PRs ("Closes #12").

## 6. Capacity (adjust after Sprint 1)
Devs work roughly 2-3 h/day. Plan about 8-10 points per dev per sprint to start and measure the real velocity at the Sprint 1 retro. Keep about 20% for review, bugs and unplanned work, since you also carry devops and PM.

## 7. Cadence per 2-week sprint
- Day 1: planning, 45 min (Joseph joins for the first 15 min to confirm priorities)
- Mid-sprint: 15 min sync, optional
- Async updates in the issue or a team channel otherwise; no daily standup
- Last day: demo to Joseph (30 min), then retro (20 min)

## 8. Roadmap by sprint (proposal)
| Sprint | Dates (approx.) | Goal |
|---|---|---|
| 1 | Nov 16-27 | Foundation: monorepo, CI, auth, R2, skeletons, interfaces |
| 2 | Nov 30-Dec 11 | Catalog + pricing engine (A6), URL parse (C3), quote (C4-C5) -> **M1** |
| 3 | Dec 14-25 | Cart/quote sync (Upstash), manual payment fallback (C6, A5), PSP adapter |
| 4 | Dec 28-Jan 8 | Order tracking, 10-state machine (C8-C9), operator O1 -> **M2** |
| 5 | Jan 11-22 | Admin views (A1-A8), notifications, 3G audit |
| 6 | Jan 25-Feb 5 | Pilot with real orders, fixes, buffer -> **M3** |
Adjust the dates to the actual start. If the team starts later, the pilot slides by the same amount; cut Could items first.
