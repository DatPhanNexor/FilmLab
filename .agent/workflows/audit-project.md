# Workflow Runbook: Audit Project

- **Purpose:** End-to-end codebase, dependency, security, and maintainability audit without modifying application code.
- **Preconditions:** Clean read of `AGENTS.md`, `docs/06-project-management/PROJECT_STATUS.md`, and current `git status`.
- **Required Skills:** `ponytail-audit`, `ponytail-debt`, `filmlab-microservices-guard`, `filmlab-research-integrity`.
- **Approved Scope:** Read-only inspection across workspace; zero file mutations.
- **Execution Steps:**
  1. Inventory architecture boundaries, entrypoints, dependencies, and open debt markers (`shortcut:`).
  2. Trace real execution flows (Frontend -> Gateway -> Services -> DB/Kafka/Storage/AI).
  3. Rank findings strictly by correctness, security, scale, test gaps, speed, and bloat.
- **Verification Gates:** Cite verified file paths, symbol names, and observed outputs only.
- **Stop Conditions:** Missing environment context or restricted secrets -> document `NOT_CHECKED` and stop.
- **Required Output:** Ranked audit report + verdict + explicit `Not checked` list.
