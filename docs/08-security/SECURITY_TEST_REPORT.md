# FilmLab — Enterprise DevSecOps Security & Verification Report (V6 Final Closure)

**Audit Date:** 2026-11-28
**Workspace:** `D:\Project\FilmLab`
**Target Standard:** OWASP ASVS 5.0.0 Level 2 Target + OWASP API Security Top 10 (2023)
**Architecture Preserved:** `13` Business Microservices (`:3001`–`:3013`) + `1` API Gateway (`:3000`), `17` `film-lab` Docker containers (`0` persistent scanner containers added).

---

## 1. Executive Security Summary

Directive V6 closed the remaining local/hybrid security gaps on top of the V1–V5 hardening baseline:
- **PostgreSQL Runtime Least Privilege (`005_service_runtime_users.sql`):** All `13` business microservices now connect using dedicated non-superuser `LOGIN` roles (`svc_profiles` .. `svc_platform_operations`), each strictly bound to its own schema via `svc_<schema>_role` with explicit cross-schema `REVOKE ALL` denial (`usesuper = f`). Verified live against `film-lab-postgres-1`: all 13 `svc_*` roles appear in `pg_stat_activity`, `svc_orders` queries `orders.orders` cleanly, and cross-schema `SELECT` on `profiles.profiles` and `payments.payments` fails immediately with `ERROR: permission denied for schema ...`.
- **Payment Webhook Replay Closure & Adapter:** `PaymentService` (`backend/apps/payment/src/app.module.ts`) now mandates `x-filmlab-timestamp` (`+/- 300s` replay window; untimestamped signatures rejected `401`), enforces `x-filmlab-event-id` payload-consistency deduplication persisted in `payments.webhook_events` (blocking cross-payload reuse `409`), and encapsulates verification in a `PaymentWebhookVerifier` / `SandboxPaymentWebhookAdapter` interface ready for VNPay/MoMo/Stripe providers. `GatewayController` forwards `x-filmlab-event-id`, `x-filmlab-timestamp`, and `x-filmlab-signature`.
- **Media Signed Direct-Upload Session (`<= 50 MB`):** Added `POST /api/v1/media/scans/upload-session` in `MediaService` enforcing `LAB_OWNER`/`STAFF`/`ADMIN` RBAC, lab tenant boundary (`actor.labIds`), filename/MIME sanitization, JPEG/PNG/TIFF magic-byte verification, `50 MB` limit, and `25000px` dimension bounds, returning an HMAC-signed `directUploadUrl` (`local-signed-staging` or Supabase Storage `film-scans-private`) while preserving Gateway's strict `1 MB` JSON body cap.
- **Upstream Infrastructure Container Hardening (`16/17` Zero-CVE Images):**
  - Created `infrastructure/docker/rabbitmq.Dockerfile` (`FROM rabbitmq:3.13-management-alpine` + `apk upgrade --no-cache` + `USER rabbitmq`) -> reduced RabbitMQ image CVEs from **`78` (`2` Critical `CVE-2026-31789`, `76` High) to `0`**.
  - Created `infrastructure/docker/postgres.Dockerfile` (`FROM pgvector/pgvector:pg16` + `apt-get upgrade -y` + `gosu` rebuilt cleanly from `golang:1.26-bookworm` + `USER postgres`) -> eliminated **all `26/26` `gosu` Go stdlib CVEs (incl. Critical `CVE-2025-68121`)** and patched `6` Debian Bookworm packages, reducing Postgres image findings from **`145` to `113`** (`0` fixable CVEs remaining; `113` upstream unfixed Bookworm OS CVEs classified transparently below).
  - Hardened `infrastructure/docker/web.Dockerfile` on minimal `alpine:3.23` (`apk upgrade --no-cache && apk add --no-cache nginx 1.28.3-r10`, `USER nginx`, `0` HIGH/CRITICAL CVEs), added `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless`, strict `Cache-Control: no-store` on HTML, and narrowed CSP `img-src 'self' data: https://*.supabase.co`.
- **Newman Token Hygiene, Pre-Commit & CI Cloud Readiness:** Added `testing/scripts/run-newman.ps1` (automatically redacts any `eyJ...` JWTs on disk immediately after execution -> `0` unredacted JWTs), added Semgrep custom rules & conditional `ggshield` hooks to `.pre-commit-config.yaml` (activated in `.git/hooks/`), removed `|| true` suppression from `.github/workflows/devsecops-2026.yml` and added `SEMGREP_APP_TOKEN` (`semgrep ci`) support alongside `SNYK_TOKEN` and `GITGUARDIAN_API_KEY`.
- **Frontend `N+1` Gateway Throttling Fix & RabbitMQ Recovery Tuning:** Replaced `N+1` `GET /workflows/orders/:id` fan-out on login in `PlatformStoreContext.tsx` (`122` reqs -> `~30` reqs, restoring `9/9 PASS` Playwright E2E with `0` HTTP `429` or console errors), and tuned RabbitMQ CPU/backoff (`0.75 -> 1.00` CPU, `5s -> 2s` backoff cap), reducing broker restart recovery from **`38.72 s` (`38,724 ms`) to `22.36 s` (`22,358 ms`)**.

---

## 2. Container & Infrastructure Vulnerability Classification (`Trivy`)

Latest `scripts/security-scan.ps1 -Mode Full` (`testing/reports/security/security-scan-summary.json`):

| Image Scope | Count | `HIGH/CRITICAL` Before (V5) | `HIGH/CRITICAL` After (V6) | Status | Notes |
|---|---|---|---|---|---|
| **API Gateway + 13 Business Microservices** (`film-lab-*`, `node:24.18.0-alpine`) | `14` | `0` | **`0`** | **`PASS`** | Pruned devDependencies, stripped `npm`/`corepack`/`yarn`, non-root `filmlab`, `read_only: true`, `cap_drop: ALL` |
| **Web Frontend** (`film-lab-frontend`, `alpine:3.23` + `nginx 1.28.3-r10`) | `1` | `0` (`1.27` grew `7` stale `libxml2`) | **`0`** | **`PASS`** | Switched to minimal `alpine:3.23` Nginx (`9.9 MiB` runner OS, `USER nginx`, `read_only: true`) |
| **RabbitMQ Broker** (`filmlab-rabbitmq:3.13-alpine-patched`) | `1` | `78` (`2` Crit, `76` High) | **`0`** | **`PASS`** | `apk upgrade --no-cache` + `USER rabbitmq` (`-78` CVEs, 100% resolved) |
| **PostgreSQL 16 + pgvector** (`filmlab-postgres:pg16-patched`) | `1` | `145` (`4` Crit, `141` High) | **`113`** (`3` Crit, `110` High) | **`WARN` (`0` fixable)** | All `26` `gosu` Go CVEs + `6` Debian pkgs fixed (`-32` CVEs). Remaining `113` have `FixedVersion = NONE` upstream in Debian `12.15`. |

### Explicit Classification of Remaining `113` Unfixed Debian 12.15 OS CVEs (`postgres` Container)

No `--ignore-unfixed` bypass is used; all `113` unfixed upstream CVEs are tracked transparently:
1. **`libsqlite3-0` (`6` CVEs, incl. `CRITICAL` `CVE-2025-7458`):** Installed as an OS dependency; PostgreSQL 16 engine does not embed or link SQLite. **Exploitability in FilmLab: Negligible** (`filmlab-net` internal-only, zero host port).
2. **`libxml2` (`7` CVEs, incl. `CRITICAL` `CVE-2026-6653`):** System XML library. FilmLab uses relational columns, `JSONB`, and `pgvector` across all 13 schemas (zero SQL/XML xpath parsing endpoints). **Exploitability: Very Low**.
3. **`zlib1g` (`1`+ CVEs, incl. `CRITICAL` `CVE-2023-45853`):** Integer overflow in `contrib/minizip` API; not invoked by PostgreSQL `postgres` server process or `pgvector`. **Exploitability: Negligible**.
4. **Kerberos / `util-linux` / Debian toolchain (`libgssapi-krb5-2`, `libkrb5-3`, `libk5crypto3`, `libkrb5support0`, `libblkid1`/`mount`/`fdisk`/`smartcols`/`uuid1`/`bsdutils`):** Local container OS packages unexposed to network traffic (Postgres connects strictly over private `filmlab-net` bridge without Kerberos GSSAPI auth enabled, runs as non-root `USER postgres`, `no-new-privileges:true`, `cap_drop: ALL`). **Residual Risk: Low** locally; replaced in Cloud Hybrid / Production by managed Supabase PostgreSQL.

---

## 3. Dynamic Security Scan Summary (`OWASP ZAP Baseline`, Ephemeral `--rm`)

| Target | `PASS` | `FAIL-NEW` | `WARN-NEW` | Details & Classification |
|---|---|---|---|---|
| **API Gateway (`http://api-gateway:3000/api/v1/labs`)** | **`67`** | **`0`** | `1` (`[10049]` Info x4) | Expected `401 Non-Storable Content` / `404` responses ([zap-gateway-baseline.json](../../testing/reports/security/zap-gateway-baseline.json)). |
| **Web Frontend (`http://frontend:8080`)** | **`62`** | **`0`** | `5` (`2` Med, `4` Info alerts) | Resolved V5 `[90004]` (`COOP`/`COEP`/`CORP`), `[10055]` `img-src` wildcard, and `[10063]` asset Permissions-Policy. Remaining: `[10055]` `style-src 'unsafe-inline'` (required for React JSX `style={{...}}` & Recharts SVG charts; `script-src 'self'` remains strict) + `[90003]` Google Fonts `<link>` stylesheet lacks static SRI because Google serves dynamic UA-specific CSS + Info `[10027]`/`[10109]`/`[10049]` ([zap-frontend-baseline.json](../../testing/reports/security/zap-frontend-baseline.json)). |

---

## 4. Static, Secret, SCA, IaC & Pre-Commit Gate Summary

- **Semgrep SAST & Custom Rules:** `semgrep --test` `5/5` rules PASS; full Semgrep scan (`p/typescript`, `p/owasp-top-ten`, `p/security-audit` + custom FilmLab rules) **`0` findings (`exit=0`)** ([semgrep.sarif](../../testing/reports/security/semgrep.sarif)).
- **TypeScript, `checkJs` & ESLint:** Backend `tsc --noEmit` (`0`), `tsc -p tsconfig.json --noEmit --allowJs --checkJs` (`0`), `eslint . --max-warnings=0` (`0` errors/warnings); Frontend `tsc` (`0`) & `eslint src tests` (`0`).
- **BOM & Strict JSON Audit:** Fixed UTF-8 BOM output in `scripts/generate-tree.ps1` and `testing/scripts/verify-db-backup-restore.ps1`; `0` BOMs across repo JSON files and `PROJECT_TREE.txt`.
- **Secret Scanning (Gitleaks & Newman Hygiene):** Added `testing/scripts/run-newman.ps1` auto-redacting `38` ephemeral dev JWTs (`0` raw JWTs on disk); `gitleaks dir` **`exit=0` (`0` leaks)** ([gitleaks-dir.sarif](../../testing/reports/security/gitleaks-dir.sarif)). Repository currently has `0` commits (`gitleaks-git-history: PASS`).
- **Pre-Commit (`pre-commit 4.6.2`):** Installed into `.git\hooks\pre-commit` and `.git\hooks\commit-msg`; all configured hooks (`check-merge-conflict`, `check-yaml`, `check-added-large-files`, `detect-private-key`, `end-of-file-fixer`, `trailing-whitespace`, `gitleaks`, `semgrep-custom-rules`, `ggshield-secret-precommit`, `backend-typecheck`, `frontend-typecheck`) **PASSED (`exit=0`)**, and simulated RSA private key check **BLOCKED (`exit=1`)**.
- **SCA & Trivy Config/FS:** `npm audit --omit=dev` (`0` vulnerabilities across Backend & Frontend), `trivy config infrastructure` **`PASS` (`0` High/Crit misconfigs)**, `trivy fs .` **`PASS` (`0` High/Crit vulns/secrets/misconfigs)**, CycloneDX SBOMs generated under `testing/reports/security/sbom/`.
- **IDE Diagnostics & Security Extension Parity:** `IDE_PROBLEMS_PANEL_NOT_VERIFIED` directly in GUI; recommended VS Code extensions in `.vscode/extensions.json` (`snyk-security.snyk-vulnerability-scanner`, `Semgrep.semgrep`, `gitguardian-secret-security.gitguardian`) are **`NOT_INSTALLED` / `NOT_SIGNED_IN`** in local VS Code (`code --list-extensions`) and require manual developer installation & login.

---

## 5. Cloud & Continuous Security Account Status

| Service / Credential | Current Status | Notes |
|---|---|---|
| **GitHub (`devsecops-2026.yml`)** | `READY_FOR_INITIAL_COMMIT` | Private push & Actions execution await user push (`0` commits, `0` remotes locally). `SEMGREP_APP_TOKEN`, `SNYK_TOKEN`, `GITGUARDIAN_API_KEY` supported in CI without `continue-on-error` or `\|\| true`. |
| **Supabase (`SUPABASE_*`)** | `BLOCKED` | `.env` intentionally absent; `cloud.yml` & `001`–`005` SQL migrations ready. |
| **Gemini AI (`GEMINI_API_KEY`)** | `BLOCKED` | `x-goog-api-key` + `<UNTRUSTED_RETRIEVED_CONTEXT>` + `aiConsent` guard ready; `offline-grounded-fallback` active. |
| **Snyk (`SNYK_TOKEN`)** | `BLOCKED` | Token unset; VS Code extension `NOT_INSTALLED` / `NOT_SIGNED_IN`. |
| **Semgrep AppSec (`SEMGREP_APP_TOKEN`)** | `LOCAL_OSS_ACTIVE / CLOUD_BLOCKED` | Local Semgrep OSS SAST runs cleanly (`0` findings); Cloud token unset & VS Code ext `NOT_INSTALLED`. |
| **GitGuardian (`GITGUARDIAN_API_KEY`)** | `BLOCKED` | `ggshield 1.57.0` CLI installed in Python, token unset & VS Code ext `NOT_INSTALLED`. |

---

## 6. Full V6 Regression Matrix

| Suite | Verified V6 Result |
|---|---|
| Backend `tsc` / `checkJs` / `eslint --max-warnings=0` / `build:all` | **PASS (`0` errors / `0` warnings / `14/14` apps built)** |
| Backend Jest (`phase1`, `phase2`, `security-hardening`, `domain-rules`, `db-least-privilege`) | **PASS (`5/5` suites, `23/23` tests)** |
| Frontend `tsc` / `eslint` / `vite build` / Vitest | **PASS (`0` errors / `12/12` Vitest)** |
| Flutter Mobile `analyze` / `test` | **PASS (`0` issues / `1/1`)** *(V5 Android APK verified)* |
| Docker Consolidated Runtime (`film-lab`, 4 Modes `config -q`) | **PASS (`17/17 HEALTHY`, ALL `17/17` non-root, `16/17` `0` CVEs, `~1.09 GiB` RAM)** |
| Live PostgreSQL `005` Least Privilege & Backup/Restore | **PASS (`13/13` `svc_*` active, cross-schema `permission denied`, `13/13` restore parity)** |
| Live Postman / Newman (`run-newman.ps1`) | **PASS (`49/49` reqs, `71/71` assertions, `18 ms` avg, `0` unredacted JWTs)** |
| Live Runtime Verifier (`verify-live-runtime.mjs`) | **PASS (`7/7` checks incl. `upload-session`, mandatory webhook timestamp/eventId, `60/60` reqs `p95=24.75ms`)** |
| Live Playwright Browser E2E (`e2e.mjs`) | **PASS (`9/9` checks, `0` console/429/page/5xx errors)** |
| Live RabbitMQ Resilience & Recovery Drill | **PASS (`4` queues / `4` DLQs, DLQ routing PASS, reconnect improved `38.72 s -> 22.36 s`)** |
