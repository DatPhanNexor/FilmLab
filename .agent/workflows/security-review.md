# Workflow Runbook: Security Review

- **Purpose:** Verify OWASP ASVS L2 controls, secret hygiene, dependency advisories, and CI security compliance.
- **Preconditions:** `.github/SECURITY.md` and `docs/08-security/OWASP_ASVS_MATRIX.md` reviewed.
- **Required Skills:** `ponytail-audit`, `filmlab-microservices-guard`, `filmlab-research-integrity`.
- **Approved Scope:** Read-only code/dependency/config inspection (`npm audit --omit=dev`, Semgrep rules, CSP/header inspection).
- **Execution Steps:**
  1. Scan diffs for secrets, unguarded routes, dynamic SQL, unsafe HTML, missing `aiConsent`, or suppression comments.
  2. Verify `npm audit --omit=dev` cleanly separates production vs upstream dev advisories.
  3. Verify `.env` remains gitignored and unprinted.
- **Verification Gates:** Zero suppressed gates, zero exposed tokens/keys, zero OWASP RBAC/IDOR regressions.
- **Stop Conditions:** Secret exposure or active exploit path detected -> stop immediately and alert owner.
- **Required Output:** Pass/Fail audit summary separating verified controls vs `CLOUD_PENDING` / `NOT_RUN` gates.
