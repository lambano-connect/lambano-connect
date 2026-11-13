# TEST READY — Lambano Connect Claude Code & MCP Workspace Setup

## Test Runner Command

The test suite is fully automated, self-contained, and runnable via Node.js or Bash without any external npm package dependencies:

```bash
# Run the complete multi-tier E2E test suite
node scripts/verify-ai-setup.mjs

# Or via the executable wrapper
./scripts/verify-ai-setup.sh

# Run specific tiers
node scripts/verify-ai-setup.mjs --tier=1
node scripts/verify-ai-setup.mjs --tier=2
node scripts/verify-ai-setup.mjs --tier=3
node scripts/verify-ai-setup.mjs --tier=4

# Machine-readable JSON output
node scripts/verify-ai-setup.mjs --json
```

---

## Coverage Summary by Tier

| Tier       | Focus                                        | Test Count |         Status on Baseline          |
| ---------- | -------------------------------------------- | :--------: | :---------------------------------: |
| **Tier 1** | Feature Coverage (Happy Path Deliverables)   |     8      |   1 PASS / 7 FAIL (pending M1-M4)   |
| **Tier 2** | Boundary, Schema Parsing & Executable Checks |     7      |   1 PASS / 6 FAIL (pending M1-M2)   |
| **Tier 3** | Cross-Feature Integration & Quality Gates    |     4      |   0 PASS / 4 FAIL (pending M1-M3)   |
| **Tier 4** | Real-World Operational & Remote Verification |     4      | 3 PASS / 1 FAIL (pending M4 commit) |
| **Total**  | Full E2E Verification Suite                  |   **23**   |        **5 PASS / 18 FAIL**         |

---

## Feature Checklist & Test Case Mapping

| #      | Feature                                      | Requirement Source             | Assigned Test Cases                                                                                                                              | Validation Description                                                                                                                                                                                                       |
| ------ | -------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**  | Workspace Technical Review Report            | `ORIGINAL_REQUEST.md` § R1, AC | `T1.1_technical_review_report_exists`<br>`T2.5_report_substance_and_domain_depth`                                                                | Verifies `docs/WORKSPACE_REVIEW_AND_AI_SETUP.md` exists, >500 words, structured headers, and domain coverage.                                                                                                                |
| **2**  | Monorepo Architecture Analysis               | `ORIGINAL_REQUEST.md` § R1     | `T1.2_architecture_analysis_sections`                                                                                                            | Verifies detailed architectural breakdown of `@lambano/shared`, `apps/api`, `apps/web`, `apps/mobile`, Turborepo, and ADR 0002.                                                                                              |
| **3**  | Skills & MCP Selection Rationale             | `ORIGINAL_REQUEST.md` § R1     | `T1.3_selection_rationale_sections`<br>`T3.1_mcp_to_report_alignment`<br>`T3.2_skills_to_report_alignment`                                       | Verifies explicit rationale for each MCP server and skill, and bidirectional coherence between config and documentation.                                                                                                     |
| **4**  | Project MCP Configuration (`.mcp.json`)      | `ORIGINAL_REQUEST.md` § R2, AC | `T1.4_mcp_config_exists`<br>`T2.1_mcp_config_json_schema`                                                                                        | Verifies root `.mcp.json` exists, parses as valid JSON, defines `postgres`, `github`, `fetch`, `puppeteer`, and adheres to stdio MCP schema.                                                                                 |
| **5**  | Claude Code Skills Suite (`.claude/skills/`) | `ORIGINAL_REQUEST.md` § R2, AC | `T1.5_claude_skills_exist`<br>`T2.2_skills_yaml_frontmatter_syntax`<br>`T2.3_skills_content_substance`<br>`T2.7_skills_no_duplicates_or_orphans` | Verifies all 6 skills exist (`monorepo-quality`, `pricing-engine`, `drizzle-schema`, `mobile-audit`, `mcp-builder`, `sprint-task`) with valid YAML frontmatter (`name`, `description`), structured markdown, and no orphans. |
| **6**  | Workspace Git Hygiene                        | Survey Reports, `PROJECT.md`   | `T1.6_workspace_git_hygiene`<br>`T3.4_biome_quality_gate_clean`                                                                                  | Verifies `.gitignore` ignores `.agents/` directory, resolving Biome linter errors caused by agent metadata.                                                                                                                  |
| **7**  | Schema & Operational Executable Verification | `ORIGINAL_REQUEST.md` § AC     | `T1.7_mcp_commands_exist_on_path`<br>`T2.4_mcp_executables_operational`<br>`T2.6_security_no_hardcoded_secrets`                                  | Verifies all commands referenced in `.mcp.json` resolve on system PATH, have executable permissions (`X_OK`), and contain zero hardcoded secrets.                                                                            |
| **8**  | Monorepo Quality Gate Verification           | Survey Reports, `PROJECT.md`   | `T3.4_biome_quality_gate_clean`                                                                                                                  | Verifies that `pnpm exec biome check` passes with zero errors once `.gitignore` excludes agent metadata.                                                                                                                     |
| **9**  | Git Staging of Project Deliverables          | `ORIGINAL_REQUEST.md` § R3, AC | `T4.2_git_working_tree_clean_for_deliverables`<br>`T4.3_git_commits_contain_deliverables`                                                        | Verifies report, `.mcp.json`, `.claude/skills/`, and `.gitignore` are tracked and committed to git.                                                                                                                          |
| **10** | Clean Working Tree Assurance                 | `ORIGINAL_REQUEST.md` § AC     | `T4.2_git_working_tree_clean_for_deliverables`                                                                                                   | Verifies `git status --porcelain` has no unstaged or uncommitted changes on project deliverables.                                                                                                                            |
| **11** | Push to Remote `origin/main`                 | `ORIGINAL_REQUEST.md` § R3, AC | `T1.8_git_remote_configured`<br>`T4.1_git_current_branch_is_main`<br>`T4.4_git_remote_synchronized`                                              | Verifies branch is `main`, remote `origin` points to `git@github.com:lambano-connect/lambano-connect.git`, and local HEAD matches `origin/main`.                                                                             |

---

## Milestone Verification Matrix

As milestones are implemented, tests transition from failing to passing:

```
[Baseline / Current]
  Tier 1: 1/8 PASS (T1.8)
  Tier 2: 1/7 PASS (T2.6)
  Tier 3: 0/4 PASS
  Tier 4: 3/4 PASS (T4.1, T4.2, T4.4)
  Overall: 5/23 PASS

[After Milestone 1: Skills & MCP Configuration]
  + T1.4, T1.5, T1.6, T1.7
  + T2.1, T2.2, T2.3, T2.4, T2.7
  + T3.3
  Expected: 15/23 PASS

[After Milestone 2: Technical Review Deliverable]
  + T1.1, T1.2, T1.3
  + T2.5
  + T3.1, T3.2
  Expected: 21/23 PASS

[After Milestone 3: Quality Gate Verification]
  + T3.4 (Biome quality gate clean)
  Expected: 22/23 PASS

[After Milestone 4: Git Commit & Remote Push]
  + T4.3 (Deliverables committed to HEAD and pushed to origin/main)
  Expected: 23/23 PASS (100% VERIFIED — Exit code 0)
```

---

## Authoritative Specifications & Oracles

- **User Request**: `.agents/teamwork/ORIGINAL_REQUEST.md`
- **Scope & Interface Contracts**: `PROJECT.md`
- **MCP Stdio Protocol Spec**: Anthropic Claude Code Model Context Protocol Specification
- **Claude Code Skill Format**: Anthropic Claude Code Skill Definition Standard (`SKILL.md` with YAML frontmatter)
- **Local Host Environment**: Node.js v24.14.1, pnpm 10.33.0, git 2.43.0, Linux x86_64
