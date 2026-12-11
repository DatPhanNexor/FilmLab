# Workflow Runbook: Safe Feature Development

- **Purpose:** Implement an authorized feature increment inside existing service or UI boundaries.
- **Preconditions:** Approved requirement or task brief; protected SHA-256 baseline captured if UI-only or scoped task.
- **Required Skills:** `ponytail`, `karpathy-guidelines`, `filmlab-microservices-guard`, plus domain skills (`ui-ux-pro-max`, `vercel-react-best-practices`, or `filmlab-3d-analog-ux`).
- **Approved Scope:** Explicitly approved files within target domain (`frontend/src/`, target `backend/apps/<svc>`, or `mobile/`).
- **Execution Steps:**
  1. Inspect target code, callers, contracts, tests, and locales before writing code.
  2. Implement the smallest complete change preserving auth, RBAC, VI/EN, and themes.
  3. Add or update targeted unit/integration tests covering edge cases and permissions.
- **Verification Gates:** `typecheck`, `lint`, targeted & suite tests, build, and `verify-protected-paths.ps1`.
- **Stop Conditions:** Requirement demands cross-schema join, new microservice, or unapproved dependency -> stop and report.
- **Required Output:** Changed files list, exact command results, protected-path verification, and open risks.
