# FilmLab V8 — Final Engineering Closure, Navigation Bug Fix & Cloud Acceptance Report

**Workspace:** `D:\Project\FilmLab`
**Target Remote Repository:** `https://github.com/DatPhanNexor/FilmLab.git`
**Audit Date:** 2026-11-28
**Architecture Preserved:** `13` NestJS Business Microservices (`3001`–`3013`) + `1` API Gateway (`3000`) + ReactJS Vite Web (`5173`) + Flutter Mobile + PostgreSQL (`13` schemas) + RabbitMQ

---

## 1. Executive Summary

- **Navigation Underline Defect Closed (`PASS`):** Root-caused and eliminated the dual active blue underline bug on `/labs/compare` where both `Tìm Film Lab` (`/labs`) and `So sánh Lab` (`/labs/compare`) rendered `aria-current="page"` and `border-bottom: 2px solid rgb(0, 82, 204)` simultaneously. Enforced a single exclusive resolver `resolveActiveNavPath` in `Header.tsx`, rebuilt only the `frontend` image cleanly (`0` Trivy CVEs), passed **`12/12`** unit/integration tests (`26/26` total Vitest), passed **`10/10`** live Chromium Playwright checks (`0` console/page/`5xx` errors), and visually verified before/after screenshots.
- **Flutter Mobile Deep-Link Callback Closed (`PASS`):** Added native Android `MethodChannel("dev.filmlab/auth_callback")` in `MainActivity.kt` (`onCreate`, `getInitialAuthCallbackUri`, `onNewIntent`) wired to `FilmLabApiClient.completeAuthCallbackUri` and `FilmLabShell._initDeepLinkListener`. Passed `dart format` (`0` changes), `flutter analyze` (`0` issues), `flutter test` (`3/3`), and `flutter build apk --debug` (`EXIT 0`).
- **Docker, Compose, Gemini & Security Hygiene (`PASS / DOCUMENTED RESIDUAL RISK`):** Validated Compose `config --quiet` across all `4` modes (`core`, `full`, `debug`, `cloud`), kept all **`17/17` containers `HEALTHY`**, confirmed `filmlab-frontend:latest` at **`0` High/Crit Trivy CVEs**, classified all **`113` instances / `38` unique unfixed upstream Debian Bookworm OS CVEs** inside internal-only `filmlab-postgres:pg16-patched`, confirmed Gemini Free-Tier runtime health (`gemini-3.5-flash-lite` + `gemini-embedding-2` + fail-closed paid fallback guard), and verified `0` Gitleaks/Semgrep/npm/Trivy-FS/Trivy-Config issues on modified artifacts.
- **Honest External Approval Gates (`BLOCKED` / `NOT TESTED` Until Owner Approves):** Remote Supabase `prod-ca-2021.crt` placement, remote `001`–`006` migrations, live `film-scans-private` write/delete probe, external credential rotation, Snyk Code organization toggle (`403 SNYK-CODE-0005`), and initial `git commit`/`push` to `DatPhanNexor/FilmLab` remain intentionally gated on explicit owner approval.

---

## 2. Navigation Bug Root Cause & Fix

### 2.1 Root Cause Proven Live Before Fix
- Before V8 remediation (`before-nav-compare.png` captured live at `http://127.0.0.1:5173/labs/compare`):
  - `frontend/src/components/shared/Header.tsx` used React Router `<NavLink to={item.to}>` across all `5` primary links (`/labs`, `/labs/compare`, `/customer/orders`, `/lab-portal`, `/admin`) without `end` or prefix precedence.
  - Because React Router matches nested descendants by default and `/labs/compare` starts with `/labs/`, **both** `<a href="/labs">` (`Tìm Film Lab`) and `<a href="/labs/compare">` (`So sánh Lab`) evaluated `isActive === true`, receiving `aria-current="page"`, `color: rgb(0, 82, 204)`, and `border-bottom: 2px solid rgb(0, 82, 204)` simultaneously.
  - Mobile navigation drawer `<NavLink>` lacked active CSS styling while still duplicating `aria-current="page"`.

### 2.2 Clean Deterministic Fix
- **[frontend/src/components/shared/Header.tsx](file:///d:/Project/FilmLab/frontend/src/components/shared/Header.tsx):**
  - Exported single-source `resolveActiveNavPath(pathname: string): MainNavPath | null`, stripping query (`?`), hash (`#`), and trailing slashes (`replace(/\/+$/, '') || '/'`) before matching **`/labs/compare` before `/labs/`**, preserving parent highlight on detail/nested routes (`/labs/:id`, `/customer/orders/new`) and returning `null` on unrelated routes (`/`, `/login`, `/register`, `/about`, `/help`, `/privacy`, `/terms`).
  - Replaced `<NavLink>` in both desktop `<nav aria-label="Main navigation">` and mobile `<nav aria-label="Mobile navigation">` with `<Link>` driven strictly by `activeNavPath === item.to`, explicitly setting `aria-current={isActive ? 'page' : undefined}` and `data-active={isActive ? 'true' : 'false'}`.
- **[frontend/src/styles/global.css](file:///d:/Project/FilmLab/frontend/src/styles/global.css):**
  - Added `.fl-nav-link`, `.fl-nav-link--active`, `.fl-mobile-nav-link`, and `.fl-mobile-nav-link--active` using design tokens (`var(--fl-brand-primary)`, `var(--fl-text-secondary)`, `var(--fl-bg-ice)`).
  - Kept constant `font-weight: 600` on active and inactive states (preventing horizontal layout jitter), preserved `border-bottom-color: transparent` on inactive `:hover`, and kept keyboard `:focus-visible` visually distinct (`outline: 2px solid var(--fl-brand-primary); outline-offset: 4px`).

---

## 3. Targeted Frontend Test Results (All 12 Mandatory Scenarios Passed)

Command run in `frontend/`: `cmd /c "npm.cmd run typecheck && npm.cmd run lint && npm.cmd run build && npm.cmd test"` -> **`EXIT 0`**

- `tsc --noEmit`: `0` errors
- `eslint src tests`: `0` errors, `0` warnings
- `vite build`: built cleanly in `944 ms`
- `vitest run`: **`4/4` files passed, `26/26` tests passed**:
  - `tests/i18n-parity.test.ts` (`9/9`)
  - `tests/auth-supabase.test.tsx` (`2/2`)
  - `tests/ui-bilingual-and-theme.test.tsx` (`3/3`)
  - **`tests/navigation-active.test.tsx` (`12/12`):**
    1. Initial `/labs` activates only `Tìm Film Lab` (`aria-current="page"` count = `1`).
    2. Switching `/labs` -> `/labs/compare` completely removes `/labs` underline (`data-active="false"`, no `--active` class).
    3. Navigating to unrelated routes (`/`, `/login`, `/about`) clears all active nav items (`0`).
    4. Repeated multi-hop navigation sequence never leaves duplicate underlines.
    5. Browser history `Back` and `Forward` restore exact active state.
    6. Direct entry to `/labs/compare` activates only `So sánh Lab`.
    7. Nested routes (`/labs/:id` -> `/labs`; `/customer/orders/new` -> `/customer/orders`) activate only their parent nav item.
    8. Query strings & hash fragments (`/labs/compare?city=Hanoi&sort=price#table`) resolve strictly to `/labs/compare`.
    9. Instant `VI <-> EN` switch preserves active nav path (`/labs/compare` stays active).
    10. `Light / Dark / System` theme toggle preserves active state.
    11. Keyboard focus on inactive `/labs` link never sets `aria-current` or active underline.
    12. Mobile drawer highlights strictly the exclusive active route.

---

## 4. Live Docker Frontend Rebuild & Browser Playwright Verification

- **Minimal Container Rebuild:** Rebuilt ONLY `frontend` (`$env:COMPOSE_BAKE='false'`, `--no-deps --wait frontend`) so existing backend containers and PostgreSQL/RabbitMQ volumes remained intact (`17/17` containers `Up (healthy)`).
- **Playwright Live Suite ([testing/playwright/e2e.mjs](file:///d:/Project/FilmLab/testing/playwright/e2e.mjs) -> [playwright-report.json](file:///d:/Project/FilmLab/testing/reports/frontend/playwright-report.json)):** **`10/10 PASS`**, `0` console errors, `0` page errors, `0` HTTP `5xx` responses:
  - Verified `/labs` -> `/labs/compare` live against seeded PostgreSQL labs (`Saigon Silver Darkroom`, `Hanoi Analog House`): only `<a href="/labs/compare">` held `aria-current="page"` and computed `border-bottom-color: rgb(0, 82, 204)`, while `<a href="/labs">` had `aria-current: null` and `border-bottom-color: rgba(0, 0, 0, 0)`.
  - Verified live Chromium `goBack()`, `goForward()`, `/labs/22222222-2222-4222-8222-222222222201`, `/labs/compare?city=Hanoi#matrix`, `/`, `VI/EN` toggle, keyboard focus separation, `390×844` mobile drawer active state (`overflowPx: 0`), and hardened `/login` Supabase Auth UI with Gateway `/api/v1/auth/dev-token` fail-closed `403`.
- **Visual Comparison Artifacts (Sanitized):**
  - Before fix: `before-nav-compare.png` (captured in conversation scratch; dual blue underline on `Tìm Film Lab` + `So sánh Lab`).
  - After fix: [04-labs-compare.png](file:///d:/Project/FilmLab/testing/reports/frontend/screenshots/04-labs-compare.png) (also inspected in scratch `after-nav-compare.png`; exclusive underline strictly on `So sánh Lab`).

---

## 5. Flutter Mobile Runtime Deep-Link Audit & Verification

- **Navigation Check:** Confirmed [filmlab_shell.dart](file:///d:/Project/FilmLab/mobile/lib/features/home/filmlab_shell.dart) uses a single integer `NavigationBar(selectedIndex: _tabIndex)` (`0..4`), immune to nested URL dual-active underline bugs.
- **Runtime Deep-Link Remediation (`filmlab://auth-callback`):**
  - Added Android `MethodChannel("dev.filmlab/auth_callback")` in [MainActivity.kt](file:///d:/Project/FilmLab/mobile/android/app/src/main/kotlin/dev/filmlab/filmlab_mobile/MainActivity.kt) handling cold-start `onCreate`/`getInitialAuthCallbackUri` and warm `onNewIntent` `onAuthCallbackUri` intents filtered to `filmlab://auth-callback`.
  - Added `completeAuthCallbackUri(Uri)` in [api_client.dart](file:///d:/Project/FilmLab/mobile/lib/core/network/api_client.dart) validating `AppConfig.isValidAuthCallbackUri`, parsing fragment/query tokens, persisting JWT in `FlutterSecureStorage`, and hydrating `fetchMyProfile()`.
  - Wired `_initDeepLinkListener` / `_handleAuthCallbackString` in `FilmLabShell`.
- **Flutter Checks After Last Edit (`PASS`):**
  - `dart format --output=none --set-exit-if-changed lib test`: `0` files changed (`EXIT 0`)
  - `flutter analyze`: `No issues found!` (`EXIT 0`)
  - `flutter test`: **`3/3 passed`** (`EXIT 0`) — covers valid callback scheme/host, untrusted scheme rejection, and bilingual/theme/5-tab shell.
  - `flutter build apk --debug`: compiled Kotlin + Dart cleanly into `mobile/build/app/outputs/flutter-apk/app-debug.apk` (`EXIT 0`).
  - **Gap (`NOT TESTED`):** End-to-end OS intent launch on a physical device or booted Android Emulator (`adb am start -d filmlab://auth-callback...`) was not executed.

---

## 6. Supabase TLS Provenance & Remote Cloud Gate Status

- **Local Cert Directory State:** `infrastructure/certs/` contains only [README.md](file:///d:/Project/FilmLab/infrastructure/certs/README.md); `prod-ca-2021.crt` is absent on disk (`git check-ignore -v infrastructure/certs/prod-ca-2021.crt` confirms `.gitignore:17:*.crt` ignores it cleanly).
- **Verified Code Guardrails (from V7 + untouched in V8):** `backend/libs/common/src/index.ts` strips conflicting URL `?sslmode` parameters when `PG_SSL_CA_PATH` is set and enforces `rejectUnauthorized: true` + `tls.checkServerIdentity` (`0` occurrences of `rejectUnauthorized: false` or `NODE_TLS_REJECT_UNAUTHORIZED=0` anywhere in repo).
- **Trusted Root Provenance for Owner Placement:**
  1. Download official `prod-ca-2021.crt` directly from **Supabase Dashboard -> Project Settings -> Database -> SSL Configuration**.
  2. Verify SHA-256 fingerprint matches **`80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`** (`CN=Supabase Root 2021 CA`).
  3. Place at `infrastructure/certs/prod-ca-2021.crt` and configure `PG_SSL_CA_PATH`.
- **Remote Supabase Status:**
  - Auth `ES256` JWKS & `film-scans-private` bucket metadata: `HTTP 200` (verified read-only in V7).
  - Remote SQL migrations `001`–`006`, Mode 4 live Session Pooler startup, and live Storage upload/signed-URL/delete probe: **`BLOCKED / NOT TESTED`** awaiting explicit owner approval + `prod-ca-2021.crt`.
  - Confirm Supabase Redirect URLs include `http://localhost:5173/auth/callback` (already covered by `http://localhost:5173/**` if configured) and `filmlab://auth-callback`.

---

## 7. PostgreSQL Image (`113` Instances / `38` Unique CVEs) Classification

Analyzed directly from [trivy-img-filmlab-postgres_pg16-patched.json](file:///d:/Project/FilmLab/testing/reports/security/trivy-img-filmlab-postgres_pg16-patched.json) (`filmlab-postgres:pg16-patched` on `debian 12.15`, built via [postgres.Dockerfile](file:///d:/Project/FilmLab/infrastructure/docker/postgres.Dockerfile) with `apt-get upgrade -y`, `gosu@1.17` compiled on `golang:1.26-bookworm`, `USER postgres`):

- **Summary:** **`113` package vulnerability instances** (`3` CRITICAL, `110` HIGH) collapsing to **`38` unique CVEs**, all **`0` fixable** upstream in Debian 12 Bookworm (`statuses`: `affected` / `fix_deferred` / `will_not_fix`).
- **3 CRITICAL Unique CVEs:**
  - `CVE-2025-7458` — `libsqlite3-0` (`3.40.1-2+deb12u2`, status `affected`, SQLite integer overflow)
  - `CVE-2026-6653` — `libxml2` (`2.9.14+dfsg-1.3~deb12u6`, status `fix_deferred`, XML DoS use-after-free)
  - `CVE-2023-45853` — `zlib1g` (`1:1.2.13.dfsg-1`, status `will_not_fix`, minizip `zipOpenNewFileInZip4_6` integer overflow — unused minizip component)
- **35 HIGH Unique CVEs (Grouped by Package Family):**
  - `krb5` (`libgssapi-krb5-2`, `libk5crypto3`, `libkrb5-3`, `libkrb5support0` — `14` CVEs, `56` instances): `CVE-2026-107364`, `CVE-2026-112315`–`112323`, `CVE-2026-118380`, `CVE-2026-119079`, `CVE-2026-71199`, `CVE-2026-71200`
  - `libxml2` (`6` High CVEs): `CVE-2026-74860`, `CVE-2026-86138`, `CVE-2026-86140`, `CVE-2026-86142`, `CVE-2026-86143`, `CVE-2026-86144`
  - `libsqlite3-0` (`5` High CVEs): `CVE-2026-11822`, `CVE-2026-11824`, `CVE-2026-119373`, `CVE-2026-119374`, `CVE-2026-119379`
  - `util-linux` (`bsdutils`, `libblkid1`, `libfdisk1`, `libmount1`, `libsmartcols1`, `libuuid1`, `mount`, `util-linux`, `util-linux-extra` — `3` CVEs): `CVE-2026-53613`, `CVE-2026-53615`, `CVE-2026-78410`
  - `systemd` (`4` pkgs — `1` CVE): `CVE-2026-16742`
  - `ncurses` (`4` pkgs — `1` CVE): `CVE-2025-69720`
  - `perl` (`4` pkgs — `1` CVE): `CVE-2026-9538`
  - `zlib1g` (`1` High): `CVE-2026-85091`
  - `gzip` (`1`): `CVE-2026-41992`
  - `libacl1` (`1`): `CVE-2026-54369`
  - `libldap-2.5-0` (`1`): `CVE-2023-2953`
- **Alternative Base Evaluation & Risk Decision:**
  - Pulled & scanned `pgvector/pgvector:0.8.7-pg16-trixie` (`Debian 13.7`): yielded `2 CRITICAL, 156 HIGH` (`85` fixable, `73` unfixed), while Docker Hub `pgvector/pgvector` publishes zero Alpine tags (`[]`); removed temporary image cleanly (`docker rmi`).
  - Kept `filmlab-postgres:pg16-patched` (preserving Debian 12 `glibc` index collation on live `film-lab_filmlab_pgdata`). Documented as **Accepted Local Container Residual Risk** mitigated by internal-only `filmlab-net` bridge isolation (port `5432` NOT bound on host in Mode 1/2), non-root `USER postgres`, and `13` least-privilege `svc_<schema>` runtime roles; Mode 4 production path uses Supabase Managed PostgreSQL.

---

## 8. Gemini Free-Tier & Snyk Code Gate Status

- **Gemini Free Tier (`PASS` Runtime / Owner Check for Console Billing Link):**
  - Live `film-lab-ai-1` (`Up`, `http://127.0.0.1:3011/health` -> `database: up, provider: up, detail: gemini`) runs with `AI_PROVIDER=gemini`, `GEMINI_MODEL_ID=gemini-3.5-flash-lite`, `GEMINI_EMBEDDING_MODEL_ID=gemini-embedding-2`.
  - [ai-provider.ts](file:///d:/Project/FilmLab/backend/apps/ai/src/providers/ai-provider.ts) enforces `AI_DISABLE_PAID_FALLBACK !== 'false'` (fail-closed `true`), bounded RPM (`GEMINI_MAX_RPM`), output secret scrubbing, `768d` vs `64d` vector separation, and synthetic offline fallback.
  - Verified against Google AI Studio documentation (`ai.google.dev`): both `gemini-3.5-flash-lite` and `gemini-embedding-2` are Free Tier eligible (`$0`); note Free Tier data-improvement terms apply when unbilled, reinforcing FilmLab's strict no-PII / explicit-consent guardrail. Owner must keep Cloud Billing unlinked on the Google AI Studio project if strict zero-charge enforcement is desired.
- **Snyk Code (`BLOCKED` `exit=2`, `403 SNYK-CODE-0005`):**
  - Live check against `https://api.snyk.io/rest/self?version=2024-10-15` returned `HTTP 200` (token valid), whereas `snyk code test` exited `2` (`Snyk Code is not supported for your current organization`). Remains **`BLOCKED`** until owner enables Snyk Code in Snyk Organization Settings and sets GitHub repository variable `ENABLE_SNYK_CODE=true`. Local & CI Semgrep (`0` findings) continues to enforce SAST cleanly.

---

## 9. DevSecOps, Container & Compose Verification Matrix (V8)

| Check / Tool | Scope | Result |
|---|---|---|
| Docker Compose `config --quiet` | Mode 1 (`base`), Mode 2 (`full`), Mode 3 (`full+debug`), Mode 4 (`full+cloud`) | **PASS (`EXIT 0` on all 4)** |
| Docker Stack Health (`film-lab`) | All `17/17` containers + `4` RMQ queues + `4` DLQs + GW `/health` + `/api/v1/labs` | **PASS (`17/17 HEALTHY`, `HTTP 200`)** |
| Trivy Container Scan | Rebuilt `film-lab-frontend:latest` (`alpine 3.23.8`) | **PASS (`0` High/Crit, `EXIT 0`)** |
| Trivy Config & FS | `infrastructure/`, `docker-compose.yml`, `frontend/package-lock.json` | **PASS (`0` issues, `EXIT 0`)** |
| Semgrep SAST Container (`1.187.0`) | `frontend/src`, `frontend/tests`, `testing/playwright/e2e.mjs` (custom rules) | **PASS (`0` findings on `26` files, `EXIT 0`)** |
| Gitleaks (`8.30.1 --no-git`) | `frontend`, `mobile`, `docs`, `testing` | **PASS (`0` leaks, `EXIT 0`)** |
| `npm audit --omit=dev --audit-level=high` | `frontend/` | **PASS (`0` vulnerabilities)** |
| Backend Build / Jest / ESLint (V7 baseline) | Unchanged in V8 | **PASS (Inherited from V7: `14/14` builds, `30/30` Jest)** |

---

## 10. Git Readiness & Approval Checklist

- **Current State:** `main` branch is unborn (`0` commits), `git remote -v` empty, `.git/hooks/pre-commit` (`659 B`) & `.git/hooks/commit-msg` (`659 B`) active, `git check-ignore -v` & `git status -u` confirm **zero** secrets/certs/APKs/build outputs tracked (`.env`, `infrastructure/certs/prod-ca-2021.crt`, `node_modules`, `dist`, `app-debug.apk` properly excluded).

### Owner Approval Gates Required Before Remote State Mutation
1. **External Credential Rotation:** Rotate previously exposed V6 credentials (`SUPABASE_DATABASE_URL` password, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `SNYK_TOKEN`) cleanly in external consoles, GitHub Actions Secrets, and local `.env`.
2. **Supabase TLS CA File:** Download official `prod-ca-2021.crt` (SHA-256 `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`) into `infrastructure/certs/prod-ca-2021.crt`, set `PG_SSL_CA_PATH`, and verify `filmlab://auth-callback` in Supabase Auth Redirect URLs.
3. **Remote Supabase Execution:** Authorize additive SQL migrations `001`–`006` on Supabase PostgreSQL (`17.12`), Mode 4 live boot test, and live `film-scans-private` upload/signed-URL/delete probe.
4. **Snyk Code Organization Setting:** Enable Snyk Code in Snyk Organization dashboard and set GitHub variable `ENABLE_SNYK_CODE=true`.
5. **Initial Git Commit & Push:** Approve adding `origin https://github.com/DatPhanNexor/FilmLab.git`, committing clean tracked sources, pushing `main`, and observing `FilmLab CI` + `FilmLab DevSecOps 2026`.
