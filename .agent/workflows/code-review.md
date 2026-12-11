# Workflow Runbook: Code Review

- **Purpose:** Review pending diffs, commits, or PR changes against correctness, security, scale, test, and simplicity criteria.
- **Preconditions:** `git status` and `git diff` readable cleanly.
- **Required Skills:** `ponytail-review`, `karpathy-guidelines`, `filmlab-microservices-guard`.
- **Approved Scope:** Read-only code inspection (zero edits during review).
- **Execution Steps:**
  1. Read diff alongside all callers, targets, schemas, tests, and docs touched.
  2. Check auth/RBAC/tenant checks, integer VND calculations, VI/EN parity, and security suppression bans.
  3. Report concrete defects with file/line citations and minimal fixes.
- **Verification Gates:** Every finding reproduces or cites concrete input/state failure; no style-only bikeshedding.
- **Stop Conditions:** Insufficient context or missing diff -> report exact blind spots.
- **Required Output:** Prioritized findings (`Must fix`, `Should fix`, `Nice to have`) + `Verdict` + `Not checked`.
