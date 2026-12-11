# Workflow Runbook: Frontend Refinement

- **Purpose:** Upgrade or polish React 19 UI/UX while keeping backend, API contracts, auth, and `colors.css` untouched.
- **Preconditions:** Docker runtime status verified; `colors.css`, `domain.ts`, `api/`, and `auth/` locked.
- **Required Skills:** `filmlab-3d-analog-ux`, `filmlab-vivid-media-art-direction`, `filmlab-microservices-guard`, `filmlab-research-integrity`, `ponytail`, `karpathy-guidelines`.
- **Approved Scope:** `frontend/src/{components/spatial,features,pages,styles,i18n}`, `frontend/tests/`.
- **Execution Steps:**
  1. Snapshot protected SHA-256 baseline.
  2. Reuse `SpatialCard`, `CinematicImage`, `DashboardPrimitives`, and CSS variables from `frontend/src/theme/`.
  3. Verify VI/EN parity, Light/Dark/System themes, keyboard handling, and `320px`–`1920px` layout.
- **Verification Gates:** `npm.cmd run typecheck`, `lint`, `test`, `build`, browser Chrome DevTools verification, and protected hash match.
- **Stop Conditions:** Any edit needed in `backend/`, `api/`, `auth/`, `colors.css`, or `IMAGE_PROVENANCE.json` violation -> halt and escalate.
- **Required Output:** Test/build/CWV output, responsive status, console error count, and `PROTECTED_TOUCH_COUNT`.
