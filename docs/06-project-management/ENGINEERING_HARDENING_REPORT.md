# FilmLab — Production Engineering, DevSecOps Remediation, Hero Carousel & Architecture Hardening Report

**Report Date:** 2026-12-02
**Baseline Release:** `v1.8.1-hardening` (building cleanly on V11 `v1.8.0-rc1`, `main@06ba414` + uncommitted local workspace batch awaiting owner commit/PR authorization)
**Workspace:** `D:\Project\FilmLab` (`https://github.com/DatPhanNexor/FilmLab.git`)

---

## 1. Executive Summary
This engineering pass completed P0 CI/container recovery, introduced an accessible 4-slide editorial Hero Carousel, eliminated architectural performance and retry bottlenecks across the 13-microservice system, hardened DevSecOps reporting and repository governance, and re-verified the rebuilt 17-container stack end-to-end without modifying the locked 13-business-service + 1-API-Gateway topology or introducing security suppressions.

---

## 2. Repository Inspection & Locked Architecture Baseline
- **Topology Preserved:** `1` API Gateway (`3000`) + `13` independent NestJS business microservices (`3001`–`3013`) (`profile`, `lab`, `order`, `workflow`, `media`, `payment`, `logistics`, `marketplace`, `community`, `review`, `ai`, `notification`, `platform-operations`) with `13` isolated PostgreSQL schemas (`profiles`..`platform_operations`), RabbitMQ (`filmlab.events`), and Nginx SPA web frontend (`5173`).
- **Pre-Edit Remote CI Findings (`06ba414` / `42eff4ce`):** `FilmLab CI Pipeline` (`4/4`) passed; `FilmLab DevSecOps 2026` passed `Secrets Detection (Gitleaks & GitGuardian)`, `SAST`, and `Targeted Security & Integration Regression Tests`, failing only:
  1. `IaC Config & Representative Container Image Security`: `web.Dockerfile` failed `addgroup: gid '101' in use` on `alpine:3.23`, cascading to missing `.sarif` in `upload-sarif`.
  2. `SCA & SBOM`: `npm audit --omit=dev` failed on Critical `cross-spawn` (`GHSA-ghv9-86vm-4v8m`, `7.0.6`), cascading to missing `.sarif` in `upload-sarif`.

---

## 3. CI/CD Failure Root Causes & P0 Fixes
| Issue | Verified Root Cause | Remediation Applied |
|---|---|---|
| `web.Dockerfile` build failure | In `alpine:3.23` (`nginx 1.28.3-r11`), system group `klogd` owns GID `101`; `apk add --no-cache nginx` creates `uid=101(nginx) gid=102(nginx) groups=82(www-data),102(nginx)`. Re-running `addgroup -g 101` caused `gid '101' in use`. | Removed manual user/group recreation and `\|\| true &&` chaining in `infrastructure/docker/web.Dockerfile`; verified `id -u nginx`; aligned `docker-compose.yml` `/var/cache/nginx` tmpfs to `uid=101,gid=102` (verified live `uid=101(nginx) gid=102(nginx)`). |
| `cross-spawn` Critical CVE | `backend/package-lock.json` (`cross-spawn@7.0.6`, missing `"dev": true`) & `frontend/package-lock.json` failed `npm audit --omit=dev`. | Upgraded `cross-spawn` `7.0.6 -> 7.1.2` in both `backend/package-lock.json` and `frontend/package-lock.json`; added `--ignore-scripts` to `npm ci` and `npm prune --omit=dev` in `infrastructure/docker/backend.Dockerfile`. |
| SARIF upload cascades & partial paths | Missing/uncreated `.sarif` files caused secondary `upload-sarif` failures, and `trivy-container-frontend.sarif` lacked a dedicated SARIF upload step. | Directed all ephemeral outputs to gitignored `.ci-reports/{secrets,sast,sca,container}`, added Python SARIF/CycloneDX JSON integrity verification, added full `npm audit --audit-level=high`, added missing frontend SARIF upload, and guarded all uploads with `!cancelled() && hashFiles(...) != ''`. |
| Earlier CI fixes preserved | Snyk (`--severity-threshold=high`, non-mutating org Snyk Code warning when `SNYK-CODE-0005` blocked) & GitGuardian auth checks. | Retained intact in `.github/workflows/devsecops-2026.yml`; validated YAML via `rhysd/actionlint` (`EXIT=0`). |

---

## 4. Hero Carousel Architecture & Visual Experience Upgrades
- **Component:** [HeroCarousel.tsx](../../frontend/src/components/home/HeroCarousel.tsx) wired into [HomePage.tsx](../../frontend/src/pages/HomePage.tsx) and styled in [global.css](../../frontend/src/styles/global.css).
- **4 Localized Slides (VI/EN & Light/Dark/System):**
  1. `discovery` — Lab Discovery (`"Mỗi cuộn phim, một câu chuyện."` / `"Every roll tells a story."`, Slide 1 `loading="eager"`, `fetchPriority="high"`).
  2. `processing` — Darkroom Processing (`"Từ âm bản đến những tác phẩm."` / `"From negatives to photographs."`).
  3. `ai` — Smart Film Photography with AI (`"Nhiếp ảnh thông minh hơn cùng AI."` / `"A smarter approach to film photography."`).
  4. `community` — Photography Community (`"Kết nối những người yêu nhiếp ảnh."` / `"Connecting the film photography community."`).
- **Accessibility & Motion Discipline:** `aria-roledescription="carousel"`, `aria-live="off"` during passive auto-rotation (`7000ms`), pauses on hover/focus/hidden tab and `prefers-reduced-motion`, stops auto-rotation permanently on manual Next/Prev/dot/keyboard/swipe navigation until explicit Play click, circular inactive dots (`0.5rem`) + elongated active pill (`1.5rem`), keyboard `ArrowLeft`/`ArrowRight`/`Home`/`End`, and horizontal swipe threshold `>= 42px`.
- **Archive Modal UX Polish:** [DigitalArchivePage.tsx](../../frontend/src/features/media/DigitalArchivePage.tsx) extended with `Escape` key closing, backdrop click closing, and bilingual Next/Previous frame controls (`archive.json` updated in `vi`/`en`).

---

## 5. Architecture, Messaging & Performance Hardening
1. **RabbitMQ Queue-Scoped Retries (`backend/libs/messaging/src/index.ts`):** Replaced `ch.publish(this.exchangeName, routingKey, ...)` retry re-publish with queue-scoped `ch.sendToQueue(queueName, ...)`, stopping failed retries in one consumer queue from re-delivering to healthy sibling queues bound to `filmlab.events`.
2. **Eliminated `1 + N` Lab Services Fan-Out:** Added optional `?includeServices=true` batching across `lab` domain/repository (`findServicesByLabIds(labIds, true)`), service, and controller, and updated `frontend/src/api/PlatformStoreContext.tsx` to call `/labs?limit=50&includeServices=true` (confirmed live gateway returns batched services in 1 HTTP round-trip).
3. **Bounded Outbox Self-Healing Sweepers:** Added `replayPendingOutbox` + unref'd `15_000ms` interval cleared cleanly on `onModuleDestroy` (disabled in `NODE_ENV=test`) in `order` and `workflow`, plus capped `PrismaWorkflowRepository.findJobsByLabId` at `take: 200`.
4. **Notification Multi-Event Inbox & Idempotent Knowledge Ingestion:** Expanded `notification` service (`app.module.ts`) to subscribe idempotently to `WORKFLOW_STAGE_CHANGED`, `MEDIA_UPLOADED`, and `LOGISTICS_STATUS_CHANGED` (`customerId` added to `LogisticsService` event payload) + `GET /api/v1/notifications/unread-count`; made `AiOrchestratorService.ingestKnowledge` idempotent on `source_id` updates.

---

## 6. Security, DevSecOps & Supply Chain Audit
- **SCA (`npm audit`):** Post-edit `npm audit --omit=dev --audit-level=high` and `npm audit --audit-level=high` exited `0` on both `backend` (`0` High/Crit; `18` moderate dev-only `jest`/`glob`/`minimatch`) and `frontend` (`0` High/Crit; `2` moderate dev-only `@vitest/mocker`/`vitest`).
- **SAST (Semgrep OSS):** Ran clean post-edit containerized scan (`testing/security/semgrep/filmlab-security-rules.yml` + `p/security-audit` + `p/owasp-top-ten` + `p/typescript`): **`5/5` custom rule tests PASS**, **`131` rules on `169` targets -> `0` findings (`EXIT=0`)**.
- **Secrets (Gitleaks):** Scanned `2` git commits (`11.72 MB`, `0` leaks) and `420` clean non-ignored tracked+authored files (`11.94 MB`, `0` leaks). Scanning workspace files including gitignored `.env` matched `9` entries strictly in `.env`; verified `git ls-files .env` is empty.
- **Anti-Suppression Guard:** Inspected `961` added `git diff` lines -> **`0` banned suppressions** (`nosemgrep`, `snyk-ignore`, `ggignore`, `@ts-nocheck`, `continue-on-error: true`, `--ignore-unfixed`, `--exit-zero`, `|| true`).
- **Docker & Lockfile Scans (Checkpoint A Baseline, Unchanged Dockerfiles/Lockfiles Since):** Clean `--pull --no-cache` builds of `filmlab-api-gateway:ci` and `filmlab-frontend:ci`, Trivy IaC (`0`), Trivy FS (`0` HIGH/CRIT across `backend`, `frontend`, `mobile`, `testing/playwright`), Trivy Container (`0` HIGH/CRIT on gateway & frontend), Snyk Open Source (`backend` `147` deps/`0`, `frontend` `73` deps/`0`), Snyk Container (`backend.Dockerfile` `19` deps/`0`, `web.Dockerfile` `18` deps/`0`). Internal dev container `filmlab-postgres:pg16-patched` baseline remains tracked per `PROJECT_STATUS.md`.
- **SARIF Validation Verification:** Synthetic Python harness verified fail-closed rejection on missing `.sarif`, empty `runs: []`, and acceptance of valid SARIF schema.

---

## 7. Full System, Frontend, Mobile, Playwright & Performance Verification
| Check | Scope & Timing | Measured Result |
|---|---|---|
| Backend Build & Unit/E2E (`npm test`) | Ran post all backend edits (`14/14` NestJS apps, `tsc`, `eslint --max-warnings=0`) | **`8/8` Jest suites, `39/39` tests PASS** (`27.68 s`), `0` lint warnings |
| Frontend Build & Unit/Integration (`npm test`) | Ran post all frontend edits (`tsc`, `eslint src tests`, `vite build` `1.33s`) | **`7/7` Vitest suites, `51/51` tests PASS** (`13.31 s`), `6/6` Hero Carousel specs PASS |
| Flutter Mobile (`mobile/`) | Post-hardening `dart format`, `flutter analyze`, `flutter test` | `0` formatting diffs, `0` analyzer issues, **`4/4` tests PASS**; prior `app-debug.apk` unchanged; device & iOS `NOT_TESTED` / `BLOCKED_ON_WINDOWS` |
| Live Docker Compose Stack | Rebuilt 15 app containers via Compose, checked via `scripts/status.ps1` | **`13/13` Business Services, `14/14` App Processes, `17/17` Containers HEALTHY**, `1,061.9 MiB` (`1.04 GiB`) RAM, `/healthz` `HTTP 200` |
| Playwright Browser E2E (`node testing/playwright/e2e.mjs`) | Ran against rebuilt live stack (`http://127.0.0.1:5173` + `:3000`) | **`10/10 PASS`**, `8` homepage images (`0` broken), `4` Hero Carousel slides + `390px` mobile verified, `0px` horizontal overflow (`360px`–`1920px`), `0` console/page/`5xx` errors (`offlineMapTileFallback: true`) |
| AI Synthetic Evaluation (`research/ai/evaluation/run-eval.mjs`) | Ran against live Gateway (`ALLOW_DEV_JWT_FALLBACK=false`) | Recommender `4/4` strategies `precisionAt1=1`, KG `16` entities / `25` relations; auth modules `BLOCKED_AUTH_REQUIRED` (`HTTP 403`); real benchmarks & ONNX **`NOT_EVALUATED`** |
| k6 Public Quota Benchmark (`film-lab_filmlab-net`) | `1.50 iters/s`, `31` requests across `/health`, `/api/v1/labs?limit=50&includeServices=true`, `/api/v1/marketplace/listings`, `/api/v1/ai/knowledge-graph/graph` | **`100.00%` (31/31) HTTP 200**, `0.00%` failed, `avg=7.19 ms`, `med=5.64 ms`, `p90=12.50 ms`, `p95=14.29 ms`, `max=20.85 ms` |
| k6 Unthrottled Burst Test & Authenticated Suite | `5` looping VUs -> `792.84 req/s` (`11,928` reqs); plus `testing/performance/baseline-load-test.js` | Confirmed API Gateway `ThrottlerModule` (`120 / 60s`) enforces HTTP `429` (`161` ok at `p95=100.79ms`). Authenticated k6 script `BLOCKED` by fail-closed `dev-token` (`HTTP 403`). |

---

## 8. Repository Duplication & Governance Hardening
- Audited exact-hash duplicate files across tracked+authored files (`419` pre-report / `420` post-report files): only `1` exact pair found (standard Android `debug` vs `profile` `AndroidManifest.xml` Flutter templates).
- Added [CONTRIBUTING.md](../../CONTRIBUTING.md), [.github/PULL_REQUEST_TEMPLATE.md](../../.github/PULL_REQUEST_TEMPLATE.md), [.github/ISSUE_TEMPLATE/bug_report.md](../../.github/ISSUE_TEMPLATE/bug_report.md), [.github/ISSUE_TEMPLATE/feature_request.md](../../.github/ISSUE_TEMPLATE/feature_request.md), [.github/ISSUE_TEMPLATE/config.yml](../../.github/ISSUE_TEMPLATE/config.yml), updated [README.md](../../README.md) with honest AI & gate scope (no software license chosen), and regenerated [PROJECT_TREE.txt](PROJECT_TREE.txt) (`620` lines, `420` non-ignored files).

---

## 9. GitHub Settings, Branch Protection & Legitimate GitHub Achievements Strategy
- **Observed Profile (`DatPhanNexor?tab=achievements`):** Currently shows `Pull Shark`.
- **Legitimate Achievement Roadmap (Zero Spam / Zero Fake Activity):**
  - Merge genuine scoped PRs (e.g., separated PRs from this hardening pass) and review/co-author PRs -> grows `Pull Shark` & qualifies for `Pair Extraordinaire` (when co-authored commits merge via PR) / `YOLO` (not recommended on `main` once branch protection is enabled).
  - Resolve genuine helpful answers in GitHub Discussions if enabled -> `Galaxy Brain` (never synthetic Q&A).
- **Recommended `main` Branch Protection Rules (Owner Action in GitHub Settings -> Branches):**
  - Require pull request before merging (`>= 1` approval once collaborators join, dismiss stale approvals on new pushes).
  - Require status checks to pass before merging: select CI checks (`FilmLab CI Pipeline`, `Secrets Detection`, `SAST`, `SCA`, `IaC Config & Representative Container Image Security`, `Targeted Security & Integration Regression Tests`).
  - Block force pushes, block branch deletion, require linear history or clean squash/merge policy, and enable secret scanning + push protection.

---

## 10. Pending External / Owner Gates (Honest Status)
| Gate | Current Status | Required Owner Action |
|---|---|---|
| Remote GitHub Actions CI & Security tab | **PENDING PUSH/PR** | Authorize git commits, push feature branches / PRs, inspect GitHub Actions run. |
| Snyk Code Cloud SAST | **BLOCKED (`SNYK-CODE-0005`)** | Enable Snyk Code in Snyk Organization Settings if cloud Snyk Code analysis is desired. |
| Remote Supabase TLS, `001`–`007` Migrations & Storage Write Probe | **PENDING OWNER** | Place `prod-ca-2021.crt`, authorize target database migration run, run live upload test. |
| Physical Android Device & Apple iOS Checks | **NOT TESTED / BLOCKED ON WINDOWS** | Run `flutter test` / device QA on physical Android & macOS/Xcode host. |
| Real-World Photography Benchmarks & ONNX CV Model | **NOT_EVALUATED** | Collect labeled photography/scan dataset & train/evaluate ONNX model separately before claiming ML accuracy. |
| Legal Compliance & Software License Selection | **PENDING OWNER** | Legal review of `/privacy` & `/terms`, and select open-source/commercial license in `LICENSE` if publishing publicly. |
