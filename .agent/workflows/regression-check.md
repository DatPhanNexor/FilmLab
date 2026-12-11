# Workflow Runbook: Regression Check

- **Purpose:** Verify build, lint, tests, asset integrity, and governance rules across modified modules.
- **Preconditions:** Dependencies already installed (`node_modules` / `flutter pub`).
- **Required Skills:** `ponytail`, `filmlab-microservices-guard`, `filmlab-research-integrity`.
- **Approved Scope:** Running existing non-destructive build/test/audit commands only.
- **Execution Steps:**
  1. Run target stack checks (`frontend/`: `npm.cmd run typecheck; npm.cmd run lint; npm.cmd run test; npm.cmd run build`; `backend/`: NestJS checks when touched; `mobile/`: Flutter checks when touched).
  2. Run `node testing/scripts/audit-image-assets.mjs` if assets or docs changed.
  3. Run `.agent/scripts/verify-protected-paths.ps1` if scope restricted.
- **Verification Gates:** Exit `0` without skipped or relaxed assertions after the final edit.
- **Stop Conditions:** Failing test, missing environment dependency, or unrun check -> report truthfully (`FAIL`/`NOT_RUN`/`BLOCKED`).
- **Required Output:** Exact command list, exit codes, test suite counts, and timestamps.
