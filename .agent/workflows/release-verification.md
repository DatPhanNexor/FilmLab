# Workflow Runbook: Release Verification

- **Purpose:** Execute final release-readiness gate across code, docs, containers, protected hashes, and honest production blockers.
- **Preconditions:** Feature work complete and code freeze confirmed.
- **Required Skills:** `ponytail-review`, `filmlab-microservices-guard`, `filmlab-research-integrity`, `karpathy-guidelines`.
- **Approved Scope:** Verification commands, read-only Docker status checks, and documentation synchronization (`PROJECT_STATUS.md`, `PROJECT_TREE.txt`, `CHANGELOG.md`).
- **Execution Steps:**
  1. Run final clean quality gates after last source edit.
  2. Run `.agent/scripts/` audit checks (`audit-agent-structure.ps1`, `validate-skills.ps1`, `verify-protected-paths.ps1`).
  3. Sync `docs/06-project-management/{PROJECT_STATUS.md,PROJECT_TREE.txt,CHANGELOG.md}`.
- **Verification Gates:** All automated checks green, zero broken docs links, zero unacknowledged blockers.
- **Stop Conditions:** Unmet external dependencies (remote Supabase, credentials, hardware) -> mark `CONDITIONAL_READY` and stop.
- **Required Output:** Honest release-readiness report separating verified PASS results from `NOT_RUN` / `BLOCKED` gates.
