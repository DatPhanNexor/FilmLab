# FILMLAB V10 — ENTERPRISE PRODUCT ENGINEERING, FULL ECOSYSTEM COVERAGE & ACCEPTANCE REPORT

**Report Version:** `v1.7.0` (V10 Master Enterprise Product Engineering & International UI/UX Redesign)
**Date:** 2026-11-29
**Workspace:** `D:\Project\FilmLab`
**Architecture Baseline:** `13` Independent Business NestJS Microservices (`3001`–`3013`) + `1` API Gateway (`3000`) + `13` Isolated PostgreSQL Schemas (`svc_<schema>` runtime roles) + RabbitMQ (`filmlab.events`) + ReactJS Web (`frontend/`) + Flutter Mobile (`mobile/`)
**Pre-V10 Recovery Snapshot:** Secret-free archive preserved outside repository prior to V10 edits (`filmlab-pre-v10-recovery.zip`).

---

## 1. Executive Summary

V10 transforms FilmLab from a service-booking prototype into a complete, cohesive, API-backed analog photography software ecosystem covering all **13 business microservices**, all **6 user roles**, **geospatial map-based Film Lab discovery**, **5 live FilmLab AI modules**, **Digital Film Archive**, **Sandbox Payments & Marketplace**, **Community & Events**, **timeless international branding**, **18-namespace VI/EN bilingual parity**, **Light / Dark / System themes**, and **Flutter Mobile parity** — while preserving 100% of FilmLab's locked microservices architecture, database isolation, and security controls.

### High-Level Certification Summary

| Acceptance Area | Status | Verified V10 Evidence |
|---|---|---|
| **Architecture & Database Isolation** | **PASS** | `13` business microservices + `1` Gateway preserved; Migration `007` verified `2×` idempotent on live `film-lab-postgres-1` with least-privilege `svc_*_role` grants; zero cross-schema FKs or joins; `17/17` Docker containers `Up (healthy)`. |
| **Backend Build, Lint & Unit/Integration Tests** | **PASS** | `prisma:generate:core`, `tsc --noEmit` (`0` errors), `eslint . --max-warnings=0` (`0` warnings), `build:all` (`14/14` apps), Jest **`7/7` suites / `33/33` tests PASS** (including new `v10-product-extensions.spec.ts`). |
| **Frontend Enterprise Web Build, Lint & Vitest** | **PASS** | `tsc --noEmit` (`0` errors), `eslint src tests` (`0` warnings), `vite build` (`0` warnings, `1.09s`, split `leaflet-map`, `locales-vi`, `locales-en`, lazy role/feature chunks), Vitest **`6/6` files / `45/45` tests PASS** (`18/18` VI/EN namespaces synced). |
| **Live Browser E2E & Responsive Audit (Playwright)** | **PASS** | **`10/10 PASS`** against live Docker `:5173` + `:3000`; **`0`** console errors, **`0`** page errors, **`0`** HTTP `5xx`; **`0px`** overflow across `1920×1080`, `1440×900`, `1024×768`, `768×1024`, `390×844`, `360×800`; `16` visual screenshots inspected. |
| **Flutter Mobile Parity** | **PASS (Host)** | `dart format --output=none --set-exit-if-changed` (`0` issues), `flutter analyze --no-pub` (`0` issues), `flutter test --no-pub` **`4/4 PASS`**, `flutter build apk --debug --no-pub` (`EXIT 0`). Physical device deep-link launch remains `NOT_TESTED`. |
| **AI Studio & Scientific Evaluation Harness** | **PASS (Synthetic Fixture)** | All 5 modules wired to live `ai` service (`3011`); `synthetic-eval-results.json` verified Recommender (`4/4` strategies `precisionAt1=1`, `excludedIncompatibleCount=2`) and Knowledge Graph (`6` entities, `6` relations). Real-world benchmark & ONNX CV explicitly marked `NOT_EVALUATED`. |
| **DevSecOps Security Gates (Local)** | **PASS** | `npm audit --omit=dev` (`0` backend, `0` frontend); Trivy `film-lab-frontend:latest` & `film-lab-lab:latest` **`0` HIGH/CRITICAL CVEs**; Gitleaks **`0` leaks** across all `14` tracked source directories; Semgrep V10 **`131` rules / `166` files / `0` findings** (`5/5` custom rule tests PASS). |
| **Cloud Hybrid & Release Approval Gates** | **PENDING OWNER** | Remote Supabase `prod-ca-2021.crt` placement, remote `001`–`007` migrations, Storage write probe, external credential rotation, Snyk Code Org toggle, legal review of `/privacy` & `/terms`, and Git commit/push remain gated on explicit owner action. |

---

## 2. Companion Architecture & Design Deliverables

All V10 system architecture, design, permission, traceability, and browser evidence documents are maintained as separate source-of-truth references:

1. [REQUIREMENTS_TRACEABILITY_MATRIX.md](REQUIREMENTS_TRACEABILITY_MATRIX.md) — Maps all `13` business microservices, `1` API Gateway, and every V10 product capability to concrete DB tables, endpoints, Web routes, Mobile screens, and automated tests.
2. [FRONTEND_INFORMATION_ARCHITECTURE.md](../03-system-design/FRONTEND_INFORMATION_ARCHITECTURE.md) — Complete public vs. authenticated route hierarchy, 5-link public header, exclusive active nav rules, sub-nav conventions, and workspace layouts.
3. [DESIGN_SYSTEM.md](../03-system-design/DESIGN_SYSTEM.md) — FilmLab Water & Metal tokens, Light / Dark / System contrast system, typography scale, spacing/radius/motion tokens, and accessible component patterns.
4. [ROLE_PERMISSION_MATRIX.md](../03-system-design/ROLE_PERMISSION_MATRIX.md) — Strict frontend & backend RBAC/ownership/tenant isolation matrix across `GUEST`, `CUSTOMER`, `LAB_OWNER`, `STAFF`, `EXPERT`, `DELIVERY_PARTNER`, and `ADMIN`.
5. [BROWSER_TEST_REPORT.md](../09-testing/BROWSER_TEST_REPORT.md) — Live Playwright V10 E2E execution matrix (`10/10 PASS`), 6-viewport responsive overflow results, and visual remediation log.

---

## 3. Database & Backend Additive Extensions

### 3.1 Additive Migration `007_v10_geo_and_product_extensions.sql`
Authored [007_v10_geo_and_product_extensions.sql](../../backend/database/migrations/007_v10_geo_and_product_extensions.sql), wired into [scripts/migrate.ps1](../../scripts/migrate.ps1) and [docker-compose.yml](../../docker-compose.yml) (mounting both `006` and `007` cleanly into PostgreSQL initdb), and verified **`2×` idempotent** on the live `film-lab-postgres-1` database without data loss:
- **`labs.labs`:** Added `latitude DOUBLE PRECISION`, `longitude DOUBLE PRECISION`, `directory_type VARCHAR(32) NOT NULL DEFAULT 'PARTNER'`, `source_url TEXT`, `verified_at TIMESTAMPTZ`, and `idx_labs_lat_lng`; backfilled coordinates for existing `[Demo]` labs (`Saigon Silver Darkroom [Demo]`: `10.7829, 106.7009`; `Hanoi Analog House [Demo]`: `21.0339, 105.8520`; `Da Nang Coastal Film Lab [Demo]`: `16.0678, 108.2208`).
- **`community.event_registrations`:** Added event RSVP/registration persistence (`UNIQUE (article_id, user_id)`).
- **`marketplace.transactions`:** Added Sandbox offer/transaction workflow table (`OFFERED`, `ACCEPTED`, `DECLINED`, `CANCELLED`).
- **`reviews.reviews`:** Added moderation & reply columns (`report_count`, `replied_by`, `replied_at`).
- **Least-Privilege Grants:** Explicit `GRANT` statements scoped strictly to `svc_labs_role`, `svc_community_role`, `svc_marketplace_role`, and `svc_reviews_role` with zero cross-schema access.

### 3.2 Microservice Capabilities Extended (Zero New Microservices)
- **Lab Service (`3002`):** Updated Prisma schema (`backend/prisma/labs/schema.prisma`), domain Haversine helper (`computeHaversineKm`), repository filters (`lat`, `lng`, `radiusKm`, `sortBy=nearest`), explicit `distanceMode: 'STRAIGHT_LINE_HAVERSINE'`, and booking restriction on `DIRECTORY_ONLY` labs.
- **Media Service (`3005`):** Added `PATCH /api/v1/media/scans/:id` (album assignment with cross-user album IDOR protection + explicit `aiConsent` toggle), `DELETE /api/v1/media/scans/:id`, `DELETE /api/v1/media/albums/:id`, and optional `albumId` filter on `/archive`.
- **Marketplace Service (`3008`):** Added `DARKROOM` category, `GET /api/v1/marketplace/listings/moderation` (`ADMIN`), `PATCH /api/v1/marketplace/listings/:id` (seller/Admin), `POST /api/v1/marketplace/listings/:id/transactions` (Sandbox offer blocking self-offers), and `GET /api/v1/marketplace/transactions/my`.
- **Community Service (`3009`):** Added `GET /api/v1/community/articles/mine`, `PATCH /api/v1/community/articles/:id/moderate` (`ADMIN`), `POST /api/v1/community/articles/:id/register`, `GET /api/v1/community/events/my`, plus search/category filtering and live `registrationCount`.
- **Review Service (`3010`):** Added `GET /api/v1/reviews/moderation` (`ADMIN`), `PATCH /api/v1/reviews/:id/reply` (`LAB_OWNER`/`ADMIN`), `POST /api/v1/reviews/:id/report`, and `PATCH /api/v1/reviews/:id/moderate` (`ADMIN`).
- **AI Service (`3011`):** Hydrated PostgreSQL `ai.knowledge_chunks` into RAG retrieval, added bilingual `lang?: 'vi' | 'en'` response guidance, opened read-only deterministic `@Public()` endpoints `GET /api/v1/ai/knowledge-graph/graph`, `GET /api/v1/ai/knowledge-graph/neighbors`, and `POST /api/v1/ai/recommendations/labs`, while keeping `/assistant/ask`, `/semantic-search`, `/rag/ingest`, and `/cv/scan-quality` strictly authenticated and consent-gated.
- **Notification Service (`3012`):** Added `PATCH /api/v1/notifications/read-all`.
- **API Gateway (`3000`):** Ordered private auth-enforced prefix checks ahead of public-GET routes for `/marketplace/transactions`, `/marketplace/listings/moderation`, `/community/articles/mine`, `/community/events`, and `/reviews/moderation`, while routing public read-only `/ai/knowledge-graph` (`GET`) and `/ai/recommendations/labs` (`POST`).

---

## 4. International Product Experience, Geospatial Discovery & Role Workspaces

### 4.1 Timeless Brand Identity & Clean 5-Link Public Navigation
- **Hero & Brand Copy:** Replaced temporary or engineering phrasing with timeless editorial brand messaging (`"Mỗi cuộn phim, một câu chuyện."` / `"Every roll tells a story."`).
- **Timeless Footer:** Removed all copyright year strings (`2026`) from Web Footer (`"FilmLab. Bảo lưu mọi quyền."` / `"FilmLab. All rights reserved."`) and Flutter Mobile brand notices, while preserving authentic dates on orders, articles, changelogs, and engineering reports.
- **Clean Public Header:** Exactly **5 public links** (`Explore`, `Film Labs`, `Marketplace`, `Community`, `AI Studio`) with single-source `resolveActiveNavPath` exclusive underline state. Internal portals (`Admin Portal`, `Lab Portal`, `Expert Portal`, `Delivery Portal`) are never shown to unauthenticated visitors; authenticated users receive a single role-scoped workspace pill + Notification Bell.

### 4.2 Geospatial Film Lab Map Discovery (`Leaflet` + `OpenStreetMap`)
- Lazy-loaded [LabMapPanel.tsx](../../frontend/src/features/labs/LabMapPanel.tsx) (`leaflet` + `@types/leaflet` pinned exact, split into `leaflet-map` chunk) paired with [LabDiscoveryPage.tsx](../../frontend/src/features/labs/LabDiscoveryPage.tsx):
  - City quick-focus chips (`Ho Chi Minh City`, `Hanoi`, `All cities`) + opt-in `"Find labs near me"` browser geolocation (`navigator.geolocation` invoked strictly on explicit user click; disclosed in `/privacy`).
  - Backend-computed Haversine straight-line distances (`~X.X km (đường chim bay)` / `(straight-line)`) with explicit disclaimer that routing distance is not road navigation, paired with external Google Maps directions links.
  - Clear differentiation between `PARTNER` (bookable online via FilmLab) and `DIRECTORY_ONLY` (informational directory entry with booking disabled).
  - Updated Nginx CSP in [web.Dockerfile](../../infrastructure/docker/web.Dockerfile) to allow `https://tile.openstreetmap.org` in `img-src` and `Permissions-Policy: geolocation=(self)`, with a clean CSS cartographic grid fallback + transparent `errorTileUrl` for offline environments.

### 4.3 Complete 6-Role Workspaces & Customer Ecosystem
- **Customer Workspace (`WorkspaceShell`):** `My Orders` (`/customer/orders`), `New Order` (`/customer/orders/new`), `Digital Film Archive` (`/customer/archive` — albums, scan uploads/signed URLs, per-scan `aiConsent`, delete), `Payments` (`/customer/payments` — Sandbox status & history), `Delivery` (`/customer/delivery` — tracking & events), `Notifications` (`/notifications` — mark single/all read), `Profile & Settings` (`/profile`).
- **Marketplace (`/marketplace`):** Prominent amber **Sandbox Mode** disclosure banner, 6 categories (`CAMERA`, `LENS`, `FILM_STOCK`, `DARKROOM`, `ACCESSORY`, `ALL`), live listing creation, and Sandbox buyer offer/transaction flow.
- **Community & Events (`/community`):** Live published articles, category filtering, search, and event registration (`POST /community/articles/:id/register`).
- **Lab Portal (`/lab-portal`):** 7 operational tabs (`Overview`, `Order Queue`, `Workflow`, `Scan Upload`, `Pricing & Services`, `Staff`, `Reviews & Replies`) with `STAFF` strictly restricted from `Pricing & Services` and `Staff` management.
- **Expert Portal (`/expert`):** Editorial article drafting/publishing and AI Knowledge Base document ingestion (`POST /ai/rag/ingest`).
- **Delivery Partner Portal (`/delivery`):** Assigned shipment management and live logistics status progression (`PATCH /logistics/shipments/:id`).
- **Admin Governance Portal (`/admin`):** 7 tabs (`Overview & KPIs`, `Lab Approvals`, `Users & Roles`, `Marketplace Moderation`, `Community Moderation`, `Review Moderation`, `Audit & Incidents`).

### 4.4 Bilingual Internationalization & Flutter Mobile Parity
- Expanded Web i18n from `14` to **`18` strictly synced VI/EN namespaces** (adding `ai`, `archive`, `marketplace`, `workspace`, plus updating `common`, `navigation`, `footer`, `labs`, `community`, `privacy`), verified recursively by `tests/i18n-parity.test.ts` (`19/19` tests PASS).
- Updated Flutter Mobile (`mobile/lib/l10n/app_strings.dart`, `mobile/lib/core/network/api_client.dart`, `mobile/lib/features/home/filmlab_shell.dart`, `mobile/test/widget_test.dart`) with HCMC/Hanoi city chips, straight-line distance disclaimer, Archive & Notifications views, live Knowledge Graph explorer chips, Marketplace Sandbox notice, and timeless branding (`4/4` tests PASS, `flutter analyze` `0` issues, `app-debug.apk` built cleanly).

---

## 5. FilmLab AI Studio & Scientific Honesty Assessment

[AiWorkspacePage.tsx](../../frontend/src/features/ai/AiWorkspacePage.tsx) surfaces all **5 FilmLab AI modules** with honest capability labeling:

| # | AI Module | Backend Endpoint | Verification Status | Scientific Honesty Note |
|---|---|---|---|---|
| 1 | **Photography RAG Assistant** | `POST /api/v1/ai/assistant/ask` | Unit-tested + Prompt-injection guarded; live eval `BLOCKED_AUTH_REQUIRED` (under fail-closed `403` dev-token) | Uses Gemini Free Tier (`gemini-3.5-flash-lite`, `AI_DISABLE_PAID_FALLBACK=true`) with PostgreSQL KB citations & strict untrusted-context isolation. |
| 2 | **Hard-Constraint Lab Recommender** | `POST /api/v1/ai/recommendations/labs` | **PASS (Live Synthetic Fixture)** | `4/4` strategies (`popularity`, `rule`, `content`, `hybrid`) scored `precisionAt1=1`, `hitRateAt3=1`, `ndcgAt3=1`, `mrr=1`, `excludedIncompatibleCount=2` on `SYNTHETIC_TECHNICAL_FIXTURE`. |
| 3 | **Vector Semantic Search (`768d`)** | `POST /api/v1/ai/semantic-search` | Unit-tested; live eval `BLOCKED_AUTH_REQUIRED` | Uses `gemini-embedding-2` (`768d`) over `ai.knowledge_chunks` without silent 64d/768d cosine mixing. |
| 4 | **Film Knowledge Graph Explorer** | `GET /api/v1/ai/knowledge-graph/graph` & `/neighbors` | **PASS (Live PostgreSQL)** | Verified `6` entities, `6` relations, `portraNeighborsCount=3`, `hp5NeighborsCount=3`, `portraProcessedByC41=true`, `hp5ProcessedByBw=true`, rendered via interactive SVG. |
| 5 | **Scan Quality Inspector (CV)** | `POST /api/v1/ai/cv/scan-quality` | Unit-tested + Strict Consent Gate; live eval `BLOCKED_AUTH_REQUIRED` | Explicitly labeled **`HEURISTIC_SHARP_IMAGE_METRICS`** (sharpness/exposure/noise heuristics). ONNX deep-learning defect inference remains **`NOT_EVALUATED`**; private scan analysis is blocked unless explicit `aiConsent=true`. |

Raw evaluation artifact: [synthetic-eval-results.json](../../testing/reports/ai/synthetic-eval-results.json) (`realWorldResearchBenchmarkStatus: "NOT_EVALUATED"`, `onnxDeepLearningStatus: "NOT_EVALUATED"`).

---

## 6. Verification & Security Evidence Ledger

| Layer | Command / Tool | Outcome | Key Measured Result |
|---|---|---|---|
| **Database** | `scripts/migrate.ps1` (`007`) on `film-lab-postgres-1` | **PASS** | `2×` idempotent execution; `3` `[Demo]` labs backfilled with WGS84 coordinates; least-privilege grants verified. |
| **Backend** | `prisma:generate:core`, `tsc`, `eslint`, `build:all`, `jest` | **PASS** | `0` TS errors, `0` ESLint warnings, **`14/14`** apps built, **`7/7` Jest suites / `33/33` tests PASS**. |
| **Frontend** | `tsc`, `eslint`, `vite build`, `vitest run` | **PASS** | `0` TS errors, `0` ESLint warnings, `vite build` `0` warnings (`1.09s`), **`6/6` files / `45/45` tests PASS**. |
| **Mobile** | `dart format`, `flutter analyze`, `flutter test`, `apk --debug` | **PASS (Host)** | `0` format diffs, `0` analyzer issues, **`4/4` tests PASS**, Android debug APK built (`EXIT 0`). |
| **Docker Runtime** | Targeted `--no-deps` rebuild of `9` changed services | **PASS** | **`17/17`** containers **`Up (healthy)`** (`pgdata`/`rmqdata` preserved, zero orphan containers). |
| **Live Browser E2E** | `node testing/playwright/e2e.mjs` | **PASS** | **`10/10 PASS`**, `0` console/page/`5xx` errors, `0px` overflow across 6 viewports (`16` screenshots). |
| **Dependency Audit** | `npm audit --omit=dev` (backend + frontend) | **PASS** | **`0` vulnerabilities** (both backend & frontend production trees). |
| **Container Scanning** | Trivy `0.69.3` (`HIGH,CRITICAL`) on rebuilt images | **PASS** | `film-lab-frontend:latest` (`alpine 3.23.8`): **`0` CVEs**; `film-lab-lab:latest` (`alpine 3.23.8` + Node pkgs): **`0` CVEs**. |
| **Secret Scanning** | Gitleaks `v8.30.1` (`--redact`) across `14` tracked source dirs | **PASS** | **`0` leaks** across all tracked source directories (`backend/*`, `frontend/*`, `mobile/*`, `docs`, `infrastructure`, `scripts`, `research`, `testing/playwright`). |
| **SAST** | Semgrep `1.187.0` (`filmlab-security-rules.yml` + `p/typescript` + `p/owasp-top-ten` + `p/security-audit`) | **PASS** | **`5/5`** custom rule tests PASS; **`131` rules / `166` files / `0` findings** (`testing/reports/security/semgrep-v10.sarif`). |

---

## 7. Remaining Owner Approval Gates & Known Scope Boundaries

No destructive remote operations or unauthorized external mutations were performed during V10. The following items remain explicitly gated on project owner approval:

1. **External Cloud & Credential Governance:** Rotation of owner-configured external credentials (Supabase/Gemini/Snyk/Semgrep/GitGuardian), placement of Supabase `prod-ca-2021.crt` into `infrastructure/certs/`, remote execution of migrations `001`–`007`, and live Supabase private Storage write probe.
2. **Snyk Code Activation:** Enabling Snyk Code (`SNYK-CODE-0005`) in the Snyk organization settings for cloud SAST parity alongside local Semgrep.
3. **Legal & Commercial Sign-Off:** Operator legal entity details, support contacts, refund/SLA policies, and legal counsel sign-off on `/privacy` and `/terms` review-ready drafts before public launch.
4. **Scientific Research Benchmarks:** Collection of a real labeled analog-photography dataset and trained ONNX scan-defect model before publishing real-world AI accuracy claims (`NOT_EVALUATED`).
5. **Physical Mobile Device Verification:** End-to-end Android intent testing of `filmlab://auth-callback` on a physical device or emulator (`NOT_TESTED`).
6. **Git Commit & Push:** Local repository remains uncommitted (`0` commits) awaiting owner review and authorization to commit and push to `DatPhanNexor/FilmLab`.
