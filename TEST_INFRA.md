# E2E Test Infra: Lambano Connect Claude Code & MCP Setup

## Test Philosophy

- Opaque-box, requirement-driven verification derived from `ORIGINAL_REQUEST.md`.
- Comprehensive multi-tier verification covering:
  - Deliverable Technical Report existence and structure
  - Claude Code Skills definition, directory placement, YAML frontmatter validity
  - MCP configuration schema validity, transport types, and command executable resolution
  - Git repository hygiene, branch verification (`main`), staging, clean working tree, and remote synchronization (`origin/main`)
  - Overall monorepo build and test suite integrity

## Feature Inventory

| #   | Feature                                      | Source (requirement)  | Tier 1 | Tier 2 | Tier 3 |
| --- | -------------------------------------------- | --------------------- | :----: | :----: | :----: |
| 1   | Technical Review Report                      | ORIGINAL_REQUEST § R1 |   5    |   5    |   ✓    |
| 2   | Monorepo Architecture Analysis               | ORIGINAL_REQUEST § R1 |   5    |   5    |   ✓    |
| 3   | Skills & MCP Selection Rationale             | ORIGINAL_REQUEST § R1 |   5    |   5    |   ✓    |
| 4   | Project MCP Configuration (`.mcp.json`)      | ORIGINAL_REQUEST § R2 |   5    |   5    |   ✓    |
| 5   | Claude Code Skills Suite (`.claude/skills/`) | ORIGINAL_REQUEST § R2 |   5    |   5    |   ✓    |
| 6   | Workspace Git Hygiene                        | Survey Reports        |   5    |   5    |   ✓    |
| 7   | Schema & Operational Executable Verification | ORIGINAL_REQUEST § AC |   5    |   5    |   ✓    |
| 8   | Monorepo Quality Gate Verification           | Survey Reports        |   5    |   5    |   ✓    |
| 9   | Git Staging of Project Deliverables          | ORIGINAL_REQUEST § R3 |   5    |   5    |   ✓    |
| 10  | Clean Working Tree Assurance                 | ORIGINAL_REQUEST § AC |   5    |   5    |   ✓    |
| 11  | Push to Remote `origin/main`                 | ORIGINAL_REQUEST § R3 |   5    |   5    |   ✓    |

## Test Architecture

- Test runner: Python/bash test script in `scripts/test-ai-setup.sh` or `.agents/teamwork/e2e_test_track/run_tests.sh`
- Verification outputs and logs
