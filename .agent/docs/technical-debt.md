# Agent & Repository Technical Debt Ledger

## 1. Ponytail Shortcut Markers (`ponytail-debt` Scan)
- **Scan Date:** `2026-12-09`
- **Scope:** Source files across `backend/`, `frontend/`, `mobile/`, `scripts/`, `testing/` matching `(//|#|/*) (shortcut|ponytail):`
- **Result:** `DEBT_MARKER_COUNT=0` (`No shortcut debt. Clean ledger.`)

## 2. Recorded External & Verification Gates (`v2.2.0` Baseline)
Preserved transparently from [FILMLAB_UI_UX_FINAL_REPORT.md](../../docs/06-project-management/FILMLAB_UI_UX_FINAL_REPORT.md) and [RELEASE_READINESS_REPORT.md](../../docs/09-testing/RELEASE_READINESS_REPORT.md):
- `RTX3050_RENDERER_STATUS=NOT_ACTIVE`: Windows `UserGpuPreferences` lacks a high-performance RTX 3050 assignment for `chrome.exe` (Chrome binds Intel Iris Xe).
- `AUTHENTICATED_E2E_COMPLETE=FALSE` (`NOT_RUN` on live `:5173`): awaiting signed-in role test credentials.
- External `.github/ISSUE_TEMPLATE/config.yml` line 4 still references legacy web URL `https://github.com/DatPhanNexor/FilmLab/blob/main/SECURITY.md` (untouched because `.github/ISSUE_TEMPLATE/` is outside consolidation write scope; owner can update to `.github/SECURITY.md` when committing governance changes).
- Pre-existing `testing/scripts/audit-image-assets.mjs` check exits `1` due to Phase 2/3 `EDITORIAL_PHOTOS` reuse across `frontend/src/components/spatial/labPhoto.ts` + `HomePage.tsx` (`labRolls`, `labGoldAgfa`) and `AiWorkspacePage.tsx` + `HomePage.tsx` (`aiStudioCamera`); `ASSET_LICENSES.md` (`18/18` SHA-256 & `dHash >= 17`) validates cleanly (`frontend/` & `testing/` frozen during repository consolidation).
- Upstream `THREE.Clock` deprecation warning in `@react-three/fiber@9.8.2` + `three@0.187.0` on desktop `/` Hero only.
- Strict CSP notice from `zod@4.6.7` JIT capability check (handled safely in `try/catch`).
- `3` dev-only npm advisories (`@vitest/mocker` 2 moderate via `vitest@4.1.0`, `minimatch` 1 low via `eslint`); `0` production advisories.
- `postgres:pg16-patched` OS Debian Bookworm unfixed advisories (`trivy-img-filmlab-postgres_pg16-patched.json`), remote Supabase parity verification, full screen-reader audit, and legal sign-off on `/privacy` & `/terms`.
