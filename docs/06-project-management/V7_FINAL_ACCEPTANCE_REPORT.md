# FilmLab V7 — Final Acceptance, IDE Diagnostics, Cloud Hardening & Verification Report

**Workspace:** `D:\Project\FilmLab`
**Target Remote Repository:** `https://github.com/DatPhanNexor/FilmLab.git`
**Audit Date:** 2026-11-28
**Architecture:** `13` NestJS Business Microservices (`3001`–`3013`) + `1` API Gateway (`3000`) + ReactJS Vite Frontend + Flutter Mobile

---

## 1. Executive Summary

- **Local Engineering, Runtime & Container Security:** **PASS** — Eliminated the backend IDE `tsconfig.json` `baseUrl` deprecation diagnostic cleanly without lowering strictness (`0` TS/ESLint issues across root & all `14` per-app builds), generated CSPRNG runtime secrets synchronized safely into existing `film-lab_filmlab_pgdata` & `film-lab_filmlab_rmqdata` volumes, rebuilt all `15` runtime app images on patched **`node:24.22.3-alpine3.23`**, brought **`17/17` Docker containers `HEALTHY`**, achieved **`16/17` Trivy `0 High/Crit`** and **Snyk Container `exit=0`** on representative gateway & frontend images, and passed **`30/30` Backend Jest**, **`14/14` Frontend Vitest**, **`2/2` Flutter tests + Debug APK**, and **`156/156` cross-schema `permission denied`** isolation boundaries.
- **Gemini Free-Tier Recovery:** **PASS** — Root-caused V6 failures (`gemini-2.5-flash` returning `404 NOT_FOUND` for newer keys; `gemini-3.8-flash` timing out `>15s`). Verified eligible live Free Tier model `gemini-3.5-flash-lite` (`HTTP 200`, `1134 ms`, `chatDegraded: false`) alongside `gemini-embedding-2` (`HTTP 200`, `768` dims, `embDegraded: false`), with `AI_DISABLE_PAID_FALLBACK=true`.
- **Supabase Strict TLS, Auth & Storage:** **PARTIAL / BLOCKED AT REMOTE WRITE GATES** — Proved live TLS chain (`Supabase Root 2021 CA`, SHA-256 `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`) fails under `pg@8` if `?sslmode=require` overwrites `ssl.ca`; patched `createBoundedPgPool` (`PG_SSL_CA_PATH` / `?sslrootcert=`) to strip conflicting URL SSL params and enforce strict `rejectUnauthorized: true` + `checkServerIdentity` (`PASS` on CA + hostname match; rejects invalid CA & wrong host). Live `ES256` JWKS & `film-scans-private` bucket metadata returned `HTTP 200`; live remote SQL migrations (`001`–`006`), `prod-ca-2021.crt` placement, remote Storage write/delete probes, and Git push await explicit owner approval.
- **DevSecOps Scanners:** **PARTIAL** — Local `npm audit` (`0`), Gitleaks tracked directories (`0`), Semgrep (`5/5` rules + `0` findings across `81` pre-commit targets / full SAST `0`), Trivy Config/FS/SBOM/16-of-17 images (`0`), Snyk Open-Source (`backend` & `frontend` `0`), and Snyk Container (`api-gateway` & `frontend` `0`) **PASSED**. Live `snyk code test` returned `403 SNYK-CODE-0005` (disabled on Snyk Org); live remote GitHub Actions (`SEMGREP_APP_TOKEN`, `GITGUARDIAN_API_KEY`) remain **`BLOCKED`** pending initial `git push`.

---

## 2. V6-to-V7 Change Matrix

| Domain | V6 State | V7 Remediation & Outcome | Status |
|---|---|---|---|
| Backend IDE `tsconfig.json` | Red `1, U` around `"baseUrl": "./"` (`TS5101`) | Removed `"baseUrl": "./"`, normalized `@filmlab/*` `paths` to `./libs/...`, added `enablePromptUseWorkspaceTsdk: true`, verified all 14 `tsc -p` apps + Jest + `register-paths.js` | **PASS** |
| Local `.env` Secrets | `INTERNAL_SERVICE_SECRET`, `MEDIA_SIGNING_SECRET`, DB/RMQ still `CHANGE_ME*` | Generated 32-byte OS CSPRNG secrets (`base64url`), synced `14` PG roles + `1` RMQ user in existing volumes without data loss | **PASS** |
| Supabase Session Pooler TLS | Bare `?sslmode=require` hit `SELF_SIGNED_CERT_IN_CHAIN` | Verified `pg@8` URL param override bug; updated `createBoundedPgPool` (`PG_SSL_CA_PATH`) for strict `verify-full` CA + `checkServerIdentity`; `prod-ca-2021.crt` placement pending owner | **PARTIAL** |
| Migrations `001`–`006` | `004`/`005`/`006` swallowed `insufficient_privilege`; untested as non-superuser | Removed silent `EXCEPTION` swallowing on schemas/roles; adapted `004`/`005` for non-superuser `CREATEROLE`; tested `2x` cleanly in isolated `simdb` (`13/13` own, `156/156` denied) | **PASS (Local Sim) / BLOCKED (Remote)** |
| Gemini Chat Model | `gemini-3.8-flash` timed out/`503`; `2.5-flash` `404` | Discovered live Free Tier models; configured `gemini-3.5-flash-lite` (`HTTP 200`, `1134 ms`) + `gemini-embedding-2` (`768d`); fallback test `404`/`timeout` cleanly resolved | **PASS** |
| Docker Runtime | Engine offline in V6; `node:24.18.0-alpine` had 20 Snyk High/Med CVEs | Recovered Docker Desktop `29.6.2`; upgraded `backend.Dockerfile` & `web.Dockerfile` to `node:24.22.3-alpine3.23`; `17/17` containers `HEALTHY` | **PASS** |
| Snyk CI & Pre-Commit Hook | `snyk code` failed `403`, wrong `--app-vulns=false` flag, pre-commit Semgrep hung on WSL mount | Gated `snyk code` behind `vars.ENABLE_SNYK_CODE`, fixed `--exclude-app-vulns`, updated scanners to `semgrep==1.187.0` / `snyk@1.1309.0`, fixed `precommit-semgrep.ps1` (`/tmp/pc`, `0` findings) | **PASS (Local) / BLOCKED (Remote CI)** |

---

## 3. Backend IDE Diagnostics Before and After

- **Before (`V6` -> `V7` Entry):** Antigravity displayed red indicator `1, U` on `backend/tsconfig.json`:
  - `1` diagnostic: TypeScript `6.x` IDE language-server deprecation warning/error around `"baseUrl": "./"` (`line 13`) because relative non-dotless paths (`["libs/..."]`) depended on `baseUrl`.
  - `U` decoration: Git status **Untracked** (expected on an unborn `main` branch with `0` commits — not a compiler error).
- **After (`V7`):**
  - Removed `"baseUrl": "./"` from `backend/tsconfig.json` and converted all 12 `"paths"` entries to explicit relative `./libs/...` mappings without `ignoreDeprecations` or relaxed flags (`"strict": true`, `"noImplicitAny": true`, `"strictNullChecks": true` preserved).
  - Updated `.vscode/settings.json` with `"typescript.enablePromptUseWorkspaceTsdk": true` alongside `"typescript.tsdk": "backend/node_modules/typescript/lib"`.
  - Verified all JSON files across `backend/` via Node `JSON.parse` (`ALL VALID`), root `tsc --noEmit` (`0` errors), all `14` individual `apps/*/tsconfig.app.json` projects (`All 14 apps tsc PASS`), `eslint . --max-warnings=0` (`0` errors, `0` warnings), and runtime `register-paths.js` resolution on compiled `dist/`.
  - **IDE Reload Note:** If Antigravity still caches pre-edit language-server markers in memory, run Command Palette `TypeScript: Restart TS Server` (`Developer: Reload Window`) — the `U` indicator remains until the initial `git commit`.

---

## 4. TypeScript Compatibility Assessment

- **Installed Workspace SDK (`backend/package.json` & `package-lock.json` & `node_modules`):** `typescript@5.9.3`.
- **NestJS / Prisma / Jest Compatibility Matrix:**
  - `@nestjs/cli@12.0.15`, `ts-jest@29.4.15`, `@typescript-eslint@8.74.0`, and `prisma@7.10.1` (`@prisma/adapter-pg@7.10.1`) operate cleanly on `TypeScript 5.9.3`.
  - Explicit relative `"./libs/*"` path mappings in `backend/tsconfig.json` work identically under TypeScript `5.9.3` **and** TypeScript `6.x+` (where `baseUrl` is deprecated), keeping `apps/*/tsconfig.app.json`, `jest.config.js` (`moduleNameMapper`), `nest build`, and `backend/register-paths.js` 100% aligned.

---

## 5. Exact Changed Files and Reasons (V7 Remediation)

| File | Reason |
|---|---|
| [backend/tsconfig.json](file:///d:/Project/FilmLab/backend/tsconfig.json) | Removed deprecated `"baseUrl": "./"`; converted `"paths"` to `./libs/...` |
| [.vscode/settings.json](file:///d:/Project/FilmLab/.vscode/settings.json) | Added `"typescript.enablePromptUseWorkspaceTsdk": true` |
| [backend/libs/common/src/index.ts](file:///d:/Project/FilmLab/backend/libs/common/src/index.ts) | Fixed `pg@8` URL `?sslmode` collision when `PG_SSL_CA_PATH`/`sslrootcert` is used; enforced `rejectUnauthorized: true` + `tls.checkServerIdentity` |
| [backend/database/migrations/004_security_least_privilege.sql](file:///d:/Project/FilmLab/backend/database/migrations/004_security_least_privilege.sql) | Removed silent `insufficient_privilege` catch around 13 schemas; added non-superuser `CREATEROLE` guard + elevated-attribute fail-loud check |
| [backend/database/migrations/005_service_runtime_users.sql](file:///d:/Project/FilmLab/backend/database/migrations/005_service_runtime_users.sql) | Compatible with non-superuser `CREATEROLE` admins; added fail-loud elevated-role invariant check; removed silent cross-schema `EXCEPTION` catch |
| [backend/database/migrations/006_supabase_cloud_least_privilege.sql](file:///d:/Project/FilmLab/backend/database/migrations/006_supabase_cloud_least_privilege.sql) | Removed silent `EXCEPTION` block around 13-schema `REVOKE ALL` |
| [backend/apps/ai/src/providers/ai-provider.ts](file:///d:/Project/FilmLab/backend/apps/ai/src/providers/ai-provider.ts) | Updated env fallback model defaults to `gemini-3.5-flash-lite` & `gemini-embedding-2` (env overrides respected) |
| [backend/test/unit/v6-cloud-integration.spec.ts](file:///d:/Project/FilmLab/backend/test/unit/v6-cloud-integration.spec.ts) | Added strict `PG_SSL_CA_PATH` fail-closed & `?sslmode` stripping unit test |
| [infrastructure/docker/backend.Dockerfile](file:///d:/Project/FilmLab/infrastructure/docker/backend.Dockerfile), [infrastructure/docker/web.Dockerfile](file:///d:/Project/FilmLab/infrastructure/docker/web.Dockerfile) | Upgraded Node Alpine from `24.18.0-alpine` to `24.22.3-alpine3.23` (closes all 20 Snyk Upstream Node vulnerabilities); placed Vite build args below `npm ci` |
| [infrastructure/compose/cloud.yml](file:///d:/Project/FilmLab/infrastructure/compose/cloud.yml), [infrastructure/certs/README.md](file:///d:/Project/FilmLab/infrastructure/certs/README.md) | Mounted `./infrastructure/certs:/app/certs:ro` & `PG_SSL_CA_PATH` for Mode 4 strict TLS |
| [.gitignore](file:///d:/Project/FilmLab/.gitignore) | Ignored `*.crt` certificates cleanly alongside `.env` & `*.pem` |
| [.env.example](file:///d:/Project/FilmLab/.env.example), [backend/.env.example](file:///d:/Project/FilmLab/backend/.env.example) | Aligned `PG_SSL_CA_PATH`, `sslmode=verify-full`, `gemini-3.5-flash-lite`, and `gemini-embedding-2` placeholders |
| [.github/workflows/devsecops-2026.yml](file:///d:/Project/FilmLab/.github/workflows/devsecops-2026.yml), [testing/scripts/precommit-semgrep.ps1](file:///d:/Project/FilmLab/testing/scripts/precommit-semgrep.ps1) | Updated to `semgrep==1.187.0`, `snyk@1.1309.0`, gated `snyk code` on `ENABLE_SNYK_CODE`, fixed `--exclude-app-vulns`, sped up pre-commit Semgrep (`/tmp/pc`) |
| [scripts/migrate.ps1](file:///d:/Project/FilmLab/scripts/migrate.ps1) | Loaded `POSTGRES_PASSWORD` from `.env` automatically and included `006` migration |
| [docs/07-devops/SUPABASE_SETUP_GUIDE.md](file:///d:/Project/FilmLab/docs/07-devops/SUPABASE_SETUP_GUIDE.md), [docs/07-devops/GEMINI_SETUP_GUIDE.md](file:///d:/Project/FilmLab/docs/07-devops/GEMINI_SETUP_GUIDE.md), [docs/06-project-management/PROJECT_STATUS.md](file:///d:/Project/FilmLab/docs/06-project-management/PROJECT_STATUS.md), [PROJECT_TREE.txt](file:///d:/Project/FilmLab/docs/06-project-management/PROJECT_TREE.txt), [CHANGELOG.md](file:///d:/Project/FilmLab/CHANGELOG.md) | Updated cloud setup guides, status certification, project tree, and V7 changelog |

---

## 6. Environment Compatibility Matrix

| Scope | `.env` Check (`scripts/check-config.ps1`) | Notes |
|---|---|---|
| Core Runtime (`INTERNAL_SERVICE_SECRET`, `MEDIA_SIGNING_SECRET`, `DATABASE_URL`, `RABBITMQ_URL`) | `CONFIGURED` (CSPRNG 32-byte URL-safe values, synced with existing Docker volumes) | `0` placeholders remain |
| Supabase Postgres Pooler & TLS (`SUPABASE_DATABASE_URL`) | `CONFIGURED`; `PG_SSL_CA_PATH` pending owner download of `prod-ca-2021.crt` | Needs `prod-ca-2021.crt` for strict `verify-full` |
| Supabase Auth & Storage (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`, `VITE_SUPABASE_*`) | `CONFIGURED` | Live JWKS & private bucket `film-scans-private` verified HTTP `200` |
| Gemini Free Tier (`AI_PROVIDER`, `AI_DISABLE_PAID_FALLBACK`, `GEMINI_API_KEY`, `GEMINI_MODEL_ID`, `GEMINI_EMBEDDING_MODEL_ID`) | `CONFIGURED` (`gemini-3.5-flash-lite` + `gemini-embedding-2`) | Paid fallback hard-blocked |
| CI-Only Tokens (`SNYK_TOKEN` / `SEMGREP_APP_TOKEN` / `GITGUARDIAN_API_KEY`) | Never loaded by `backend` `loadServiceConfig` or injected into Compose containers | Remote GitHub Secrets configured by owner |

---

## 7. Database Migration Verification

- **Local `film-lab` (`PostgreSQL 16` container):** Applied `001`–`006` cleanly via `scripts/migrate.ps1` with `-v ON_ERROR_STOP=1` (`PASS`, existing volume data preserved).
- **Non-Superuser `CREATEROLE` Idempotency Simulation (`v7-pg-mig-sim`):**
  - Created non-superuser owner role `postgres` (`NOSUPERUSER CREATEROLE CREATEDB BYPASSRLS`) mirroring Supabase's `pg_roles` attribute profile (`rolsuper=false, rolcreaterole=true`), with `pgcrypto` and `vector` installed.
  - Executed `001`–`006` **Pass 1 (`PASS`)** and **Pass 2 (`PASS` — full idempotency verified)**, raising zero silent permission errors.
  - Ephemeral simulation container (`v7-pg-mig-sim`) destroyed cleanly after verification.
- **Remote Supabase PostgreSQL (`17.12`):** `0/13` schemas migrated (`vector` not yet installed); **`BLOCKED / NOT EXECUTED` pending explicit owner approval**.

---

## 8. Database Role Isolation & Connection Budget Evidence

- **Isolated Simulation Verification:** `13/13` `svc_<schema>` roles connected with `current_user = session_user = svc_<schema>`, `0` elevated attributes (`rolsuper/rolcreatedb/rolcreaterole = false`), **`13/13` own-schema queries `PASS`**, **`156/156` cross-schema queries failed with `ERROR: permission denied for schema ...` (`PASS`)**.
- **Live Running `film-lab` `pg_stat_activity` (`13/13` Services):** Verified `0` `filmlab` superuser application sessions; all active connections run as isolated `svc_ai` (`1`), `svc_community` (`1`), `svc_labs` (`2`), `svc_logistics` (`1`), `svc_marketplace` (`1`), `svc_media` (`1`), `svc_notifications` (`1`), `svc_orders` (`1`), `svc_payments` (`1`), `svc_platform_operations` (`1`), `svc_profiles` (`1`), `svc_reviews` (`1`), `svc_workflows` (`1`).
- **Exact Aggregate Pool Accounting:**
  - Inspected entire `backend/` codebase: `api-gateway` uses `0` pools; Services `01–04` (`profile`, `lab`, `order`, `workflow`) each open `1` `Pool` via `loadPrismaServiceClient` (`PrismaPg`); Services `05–13` each open `1` `Pool` via `createBoundedPgPool` (outbox/workers reuse the service's single bounded pool).
  - Total steady cloud pools in Mode 4 (`PG_POOL_MAX=1`): `13 × 1 = 13` concurrent session connections (`+1` temporary migration session = `14`), respecting Supabase Nano Free Tier (`max_connections=60` on Postgres, ~15 Supavisor Session Pooler ceiling) **provided replica count stays `1`** (horizontal scaling requires Transaction Pooler port `6543` or tier upgrade).

---

## 9. TLS Verification Evidence

- Inspected `aws-1-ap-northeast-1.pooler.supabase.com:5432` PostgreSQL `SSLRequest` chain:
  1. Leaf: `CN=*.pooler.supabase.com` (`SAN: *.pooler.supabase.com, *.pooler.supabase.co`, valid `Mar 12 2025 – Mar 11 2030`)
  2. Intermediate: `CN=Supabase Intermediate 2021 CA`
  3. Root: `CN=Supabase Root 2021 CA` (`O=Supabase Inc`, valid `Apr 28 2021 – Apr 26 2031`, SHA-256 `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`).
- **Tests Performed:**
  - Raw `?sslmode=require` + `ssl:{ca}` in `pg@8.23.1`: **FAIL** (`SELF_SIGNED_CERT_IN_CHAIN` — URL `sslmode` clobbers `ssl.ca`).
  - Stripped `sslmode` via `createBoundedPgPool` + `CA` + `rejectUnauthorized: true` + `checkServerIdentity`: **PASS** (`current_user: postgres`).
  - Negative wrong hostname (`wrong-host.example.com`): **PASS (Rejected `ERR_TLS_CERT_ALTNAME_INVALID`)**.
  - Negative invalid CA: **PASS (Rejected `SELF_SIGNED_CERT_IN_CHAIN`)**.
  - `NODE_TLS_REJECT_UNAUTHORIZED=0` / `rejectUnauthorized: false`: **ZERO usages anywhere in repo**.
- **Owner Action:** Download official `prod-ca-2021.crt` from Supabase Dashboard (`Database Settings -> SSL Configuration`), save to `infrastructure/certs/prod-ca-2021.crt` (verify SHA-256 above), and set `PG_SSL_CA_PATH`.

---

## 10. Supabase Authentication and Private Storage Evidence

- **JWKS & Auth Endpoint (Live Read-Only):** `SUPABASE_JWKS_URL` HTTP `200` (`kty: EC, crv: P-256, alg: ES256`), `/auth/v1/settings` HTTP `200` (`emailSignupEnabled: true`).
- **Gateway & Token Security (`Jest` + Live Gateway):**
  - `v6-cloud-integration.spec.ts` verifies real `ES256` keypair against HTTP JWKS even when `HS256` secret is also configured (`PASS`), rejects wrong issuer/signature (`PASS`), verifies `PaymentAppModule` returns `401` unauthenticated (`PASS`), and Gateway authoritative DB role lookup syncs `profiles.profiles`.
  - Live Gateway (`ALLOW_DEV_JWT_FALLBACK=false`): `/api/v1/labs` HTTP `200`, unauthenticated `/api/v1/orders/my` HTTP `401`, forged `alg=none` `/api/v1/profiles/me` HTTP `401`, `/api/v1/auth/dev-token` HTTP `403`.
  - Web callback route `/auth/callback` + open-redirect blocklist (`vitest` `PASS`) and Android `filmlab://auth-callback` intent-filter + `AppConfig.isValidAuthCallbackUri` (`flutter test` `PASS`). **Note:** Confirm `filmlab://auth-callback` and `http://localhost:5173/auth/callback` are added in Supabase Dashboard Authentication Redirect URLs.
- **Private Storage Bucket (`film-scans-private`):**
  - Live `GET /storage/v1/bucket/film-scans-private` with `SUPABASE_SECRET_KEY`: **HTTP `200`**, `public: false`, `file_size_limit: 52428800`, `allowed_mime_types: [image/jpeg, image/png, image/webp, image/tiff]`.
  - `MediaService` unit tests verify `WebP` `RIFF....WEBP` magic bytes, cross-owner download denial (`403`), and mocked `upload/sign` + `object/sign` URL minting without leaking `SUPABASE_SECRET_KEY` (`PASS`). Live remote object upload/delete remains **`NOT TESTED` pending owner authorization**.

---

## 11. Gemini Free-Tier Results

- Model listing (`GET /v1beta/models`): **HTTP `200`** (`49` generative models listed, `3` embedding models listed).
- Live model eligibility tests (`maxOutputTokens: 8`, non-PII):
  - `gemini-2.5-flash`: **FAIL (`404 NOT_FOUND` — unavailable to new users)**
  - `gemini-2.5-flash-lite`: **FAIL (`404 NOT_FOUND`)**
  - `gemini-3.8-flash`, `3.7-flash`, `3.6-flash`, `3.5-flash`: **FAIL (`>15s timeout` / `503`)**
  - **`gemini-3.5-flash-lite`**: **PASS (`HTTP 200`, `1134 ms`)**
  - **`gemini-3.1-flash-lite`**, **`gemini-3-flash-preview`**, **`gemini-flash-lite-latest`**: **PASS (`HTTP 200`)**
  - **`gemini-embedding-2`**: **PASS (`HTTP 200`, `768` dims)**
- Compiled `ConfigurableAiProvider` end-to-end check with `.env` (`GEMINI_MODEL_ID=gemini-3.5-flash-lite`, `GEMINI_EMBEDDING_MODEL_ID=gemini-embedding-2`, `AI_DISABLE_PAID_FALLBACK=true`): returned `provider: "gemini"`, `chatDegraded: false`, `embDim: 768`, `embDegraded: false`. `64d` local fallback arrays are isolated from `vector(768)` columns. Real-world RAG accuracy metrics remain `NOT_EVALUATED`.

---

## 12. Docker Runtime Evidence

- **Docker Engine:** `29.6.2` (`desktop-linux`), existing volumes preserved (`film-lab_filmlab_pgdata`, `film-lab_filmlab_rmqdata`).
- **4 Compose Modes (`config --quiet`):** Mode 1 (`core`), Mode 2 (`full`), Mode 3 (`debug`), Mode 4 (`cloud`) all exit `0`.
- **Live 17-Container Runtime:** All `17/17` containers (`frontend`, `api-gateway`, `13` business microservices, `postgres`, `rabbitmq`) running **`Up (healthy)`**; `13/13` service `/health` endpoints return HTTP `200` (`database: up`, `ai provider: up`); RabbitMQ shows `4` durable consumer queues (`consumers=1`) and `4` `.dlq` queues (`messages=0`).

---

## 13. DevSecOps Scanner Results

| Scanner | Scope | Result | Notes |
|---|---|---|---|
| `npm audit --omit=dev --audit-level=high` | Backend & Frontend | **PASS** | `0` vulnerabilities in both workspaces |
| `gitleaks detect --no-git` | All `10` tracked directories + `.env.example` | **PASS** | `0` leaks (`gitleaks dir` flags only gitignored `.env` on local disk) |
| Semgrep Pre-Commit + Full SAST | Custom rules (`5/5`) + `p/typescript`, `p/owasp-top-ten`, `p/security-audit` | **PASS** | `0` findings across `backend`, `frontend`, `mobile`, `infrastructure` |
| Trivy IaC + FS + CycloneDX SBOM | `infrastructure/`, full repo | **PASS** | `0` High/Crit; CycloneDX SBOM generated |
| Trivy Containers (`17/17` running) | All `film-lab` images on `node:24.22.3-alpine3.23` | **16 PASS / 1 WARN** | `16/17` = `0` High/Crit; `filmlab-postgres:pg16-patched` = `113` upstream unfixed Bookworm OS CVEs |
| Snyk Open Source (Live w/ `.env` token) | `backend/package.json` & `frontend/package.json` | **PASS** | `exit=0` on both |
| Snyk Container (Live w/ `.env` token) | `film-lab-api-gateway:latest` & `film-lab-frontend:latest` | **PASS** | `exit=0` on both after Node `24.22.3-alpine3.23` upgrade (`20` `24.18.0` CVEs closed); 13 sibling microservice images share identical base Dockerfile |
| Snyk Code (`snyk code test`) | Live Snyk Org check | **BLOCKED (`exit=2`)** | `403 SNYK-CODE-0005` — Snyk Code disabled in owner's Snyk Org settings |
| GitGuardian `ggshield` & `semgrep ci` Cloud | Remote GitHub Actions | **BLOCKED (Local)** | `GITGUARDIAN_API_KEY` & `SEMGREP_APP_TOKEN` exist only in GitHub Secrets; awaiting initial `git push` |

---

## 14. Git Readiness & Proposed Commands

- **Current Git State:** Local branch `main` is unborn (`0` commits), `git remote -v` is empty, `git ls-remote https://github.com/DatPhanNexor/FilmLab.git` returned empty (`exit=0`, `0` remote branches).
- **Exclusions Verified (`git check-ignore -v`):** `.env`, `*.crt`, `node_modules`, `dist`, `backend/prisma/*/generated`, `mobile/.dart_tool`, `mobile/build/.../app-debug.apk` are all properly ignored.
- **Pre-Commit Hooks Active:** `.git/hooks/pre-commit` (`659` B) and `.git/hooks/commit-msg` (`659` B); `precommit-semgrep.ps1` passed cleanly (`0` findings).
- **Proposed Commands (Execute ONLY After Owner Approval):**
  ```powershell
  # 1. Verify tracked status cleanly (confirm zero .env / *.crt / *.apk / node_modules)
  git status --short

  # 2. Configure remote & create initial clean commit (no --force)
  git remote add origin https://github.com/DatPhanNexor/FilmLab.git
  git add .
  git status --short   # Inspect staged list carefully before committing
  git commit -m "chore: baseline FilmLab V7 hardened platform & cloud integration"

  # 3. Push main to GitHub & monitor FilmLab CI + DevSecOps 2026 workflows
  git push -u origin main
  ```

---

## 15. Final Regression Test Results

| Suite | Command / Scope | Result |
|---|---|---|
| Backend TypeScript & Lint | `prisma:generate:core && tsc --noEmit && tsc -p apps/* (x14) && eslint . --max-warnings=0 && build:all` | **PASS** (`0` errors, `0` warnings, `14/14` built) |
| Backend Jest Suite | `6` suites (`v6-cloud-integration`, `phase1-core-lifecycle`, `phase2-extended-services`, `security-hardening`, `domain-rules`, `db-least-privilege`) | **PASS** (`6/6` suites, **`30/30` tests**) |
| Frontend TypeScript, Lint & Build | `tsc --noEmit && eslint src tests && vite build` | **PASS** (`0` errors, `1.40s` build) |
| Frontend Vitest Suite | `i18n-parity`, `auth-supabase`, `ui-bilingual-and-theme` | **PASS** (`3/3` files, **`14/14` tests**) |
| Flutter Mobile | `dart format --output=none --set-exit-if-changed && flutter analyze && flutter test && flutter build apk --debug` | **PASS** (`0` analyzer issues, **`2/2` tests**, APK built) |
| Infrastructure & Live Runtime | `4/4` Compose modes `config --quiet`, `17/17` containers `HEALTHY`, `13/13` services `/health` `200`, RabbitMQ `4` queues + `4` DLQs, Gateway negative auth | **PASS** |
| iOS Build | — | **NOT TESTED** (Windows host; requires macOS Xcode) |

---

## 16. Requirement Traceability Matrix (V7 Sections 1–15)

| Section | Requirement | Status | Evidence Section |
|---|---|---|---|
| 1 | Preserve 13 services + Gateway + Web/Flutter + 4 Compose modes | **PASS** | Sec. 2, 12 |
| 2 | Fix `backend/tsconfig.json` `baseUrl` IDE diagnostic cleanly | **PASS** | Sec. 3, 4 |
| 3 | CSPRNG local secrets + sync persistent volumes + `.env` hygiene | **PASS** | Sec. 2, 6, 13 |
| 4 | Strict Supabase CA TLS verification (`rejectUnauthorized: true`) | **PARTIAL** | Sec. 9 |
| 5 | Audit & non-superuser test all 6 migrations (`001`–`006`, idempotent) | **PASS (Local) / BLOCKED (Remote)** | Sec. 7 |
| 6 | Per-service DB identity & aggregate connection budget | **PASS** | Sec. 8 |
| 7 | Discover & verify eligible Gemini Free Tier chat + 768d models | **PASS** | Sec. 11 |
| 8 | Verify `ES256` JWKS, RBAC, redirect/deep links & `film-scans-private` | **PARTIAL** | Sec. 10 |
| 9 | Restore Docker runtime & verify 17 healthy containers cleanly | **PASS** | Sec. 12 |
| 10 | Complete DevSecOps verification (local + Snyk live + CI gating) | **PARTIAL** | Sec. 13 |
| 11 | Git readiness audit without committing/pushing prematurely | **PASS** | Sec. 14 |
| 12 | Full Backend, Frontend, Mobile, Infra & Security regressions | **PASS** | Sec. 15 |
| 13–15 | Deliverables (`V7_FINAL_ACCEPTANCE_REPORT.md`, honest classifications) | **PASS** | This report |

---

## 17. Security Findings & Prioritized Remediation

1. **Previously Exposed External Credentials (P0 — Action Required):** Prior to V6 remediation, `SUPABASE_DATABASE_URL`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `SNYK_TOKEN` resided inside tracked `.env.example` (plus `gitleaks` / terminal inspection history). Scrubbed locally from all tracked files, **pending owner rotation**.
2. **Supabase Official CA Certificate File (P0 — Action Required):** `aws-1-ap-northeast-1.pooler.supabase.com` presents `Supabase Root 2021 CA`, rejected by default OS trust stores under `verify-full`. Download `prod-ca-2021.crt` into `infrastructure/certs/prod-ca-2021.crt` and set `PG_SSL_CA_PATH`.
3. **Snyk Code Disabled in Org (P1):** `snyk code test` returned `403 SNYK-CODE-0005`. Enable Snyk Code in Snyk Dashboard Settings and set GitHub variable `ENABLE_SNYK_CODE=true`.
4. **PostgreSQL Upstream Image OS CVEs (P2 — Informational):** `filmlab-postgres:pg16-patched` carries `113` upstream unfixed Bookworm OS CVEs from `pgvector/pgvector:pg16`; port `5432` is NOT published on host in default Mode 1/Mode 2 Compose.

---

## 18. Remaining Blockers

1. Remote Supabase `prod-ca-2021.crt` file placement for live strict TLS Mode 4 execution.
2. Remote Supabase `001`–`006` migration execution + live write/delete verification against `film-scans-private` (requires explicit owner approval).
3. Snyk Code enablement in Snyk Organization dashboard (`SNYK-CODE-0005`).
4. Owner approval for `git commit` & `git push` to `DatPhanNexor/FilmLab` to execute live GitHub Actions (`SEMGREP_APP_TOKEN`, `GITGUARDIAN_API_KEY`, `SNYK_TOKEN`).
5. Production payment gateway credentials, SMTP/FCM, edge TLS proxy, and macOS iOS build remain outside V7 local scope (`NOT READY` for public commercial launch).

---

## 19. Owner Approval Checklist

Before executing any external state changes, please approve/confirm:
- [ ] **External Credential Rotation:** Rotate `SUPABASE_DATABASE_URL` password, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `SNYK_TOKEN` cleanly across Supabase/Google/Snyk/GitHub Secrets & local `.env`.
- [ ] **Supabase TLS Root CA:** Place official `prod-ca-2021.crt` (fingerprint `80:70:25:AD:...`) in `infrastructure/certs/prod-ca-2021.crt` and set `PG_SSL_CA_PATH=./infrastructure/certs/prod-ca-2021.crt`.
- [ ] **Supabase Redirect URLs:** Confirm `http://localhost:5173/auth/callback` and `filmlab://auth-callback` exist in Supabase Auth Redirect URLs.
- [ ] **Remote Supabase Migrations (`001`–`006`):** Authorize executing additive migrations `001`–`006` against Supabase PostgreSQL + a non-destructive read/write/delete Storage probe on `film-scans-private`.
- [ ] **Git Commit & Push + CI Gate:** Authorize running the Section 14 Git commands to push `main` to `https://github.com/DatPhanNexor/FilmLab.git` (and set `ENABLE_SNYK_CODE=true` if Snyk Code is enabled in Snyk Org).

---

## 20. Rollback Instructions

- **Local Code / Configuration:** Restore pre-V7 local files cleanly from the secret-free recovery snapshot at `C:\Users\Admin\.gemini\antigravity\brain\fc50737a-28dc-462c-bcbf-c79f646bd1f3\scratch\filmlab-pre-v7-recovery.zip` (2,720,999 bytes, `.env` excluded) before committing, or selectively restore individual files.
- **Local Docker Volumes (`POSTGRES_PASSWORD` / `RABBITMQ_PASSWORD`):** Keep `.env` synchronized with DB/RMQ users; if reverting `.env` credentials manually, run `ALTER ROLE ...` + `rabbitmqctl change_password filmlab ...` inside `film-lab-postgres-1` and `film-lab-rabbitmq-1` before recreating containers.
- **Migrations (`006_supabase_cloud_least_privilege.sql`):** Purely additive (`ADD COLUMN IF NOT EXISTS`); remote Supabase remains untouched (`0/13` schemas) until explicit approval is granted.
