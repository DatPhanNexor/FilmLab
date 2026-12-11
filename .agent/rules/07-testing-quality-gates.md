---
description: Evidence-based testing, verification discipline, and strict honesty reporting across FilmLab batches.
---

# Testing & Quality Gates

- Verify changes after the final edit: run relevant build, `typecheck`, `lint`, unit/integration suites, and asset/security checks.
- Report exact observed counts, exit codes, and scope; mark unrun checks `NOT_RUN`, unmet external gates `BLOCKED`, and unmeasured metrics `NOT_EVALUATED`.
- Never claim unit/mocked runs as live authenticated browser E2E or full-stack passes.
- Stop cleanly once verified acceptance criteria are satisfied; never invent unapproved follow-up phases.
