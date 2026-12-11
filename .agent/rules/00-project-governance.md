---
description: Canonical project governance, root documentation boundaries, and Windows command discipline for FilmLab.
---

# Project Governance

- Keep [AGENTS.md](../../AGENTS.md) as the top-level architectural contract; never duplicate it inside sub-rules.
- Canonical doc locations: `.github/SECURITY.md`, `.github/CONTRIBUTING.md`, `.github/CODE_OF_CONDUCT.md`, `docs/03-system-design/DESIGN.md`, and `docs/06-project-management/{CHANGELOG.md,PROJECT_STATUS.md,PROJECT_TREE.txt,FILMLAB_UI_UX_FINAL_REPORT.md}`.
- `docs/ASSET_LICENSES.md` stores verified media provenance (`testing/scripts/audit-image-assets.mjs` & CI enforce it).
- Update `docs/06-project-management/PROJECT_STATUS.md`, `PROJECT_TREE.txt`, and `CHANGELOG.md` after completed implementation batches.
- On Windows PowerShell, execute `npm.cmd` and `npx.cmd` instead of blocked `.ps1` shims.
