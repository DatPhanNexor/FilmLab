---
description: Enforces five-role RBAC boundaries, least privilege, secret hygiene, and zero security gate suppressions.
---

# Security & RBAC

- Follow `.github/SECURITY.md`. Never bypass auth, 5-role RBAC (`CUSTOMER` default, no self-elevation), ownership, or Lab tenant checks.
- Never log or expose tokens, `.env` secrets, payment signatures, delivery addresses, or private scan images.
- Never add `# nosemgrep`, `// snyk-ignore`, `// ggignore`, `@ts-nocheck`, `--ignore-unfixed`, or `continue-on-error: true`.
- Preserve `frontend/index.html` external scripts (`/theme-init.js`), strict `script-src 'self'` CSP, and `build.sourcemap: false`.
