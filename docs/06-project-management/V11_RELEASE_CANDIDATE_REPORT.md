# FILMLAB V11 — RELEASE CANDIDATE CERTIFICATION REPORT

**Release Target:** `v1.8.0-rc1` (V11 Premium Visual Experience, Repository Optimization, Functional Gap Closure & Release Candidate)
**Date:** 2026-11-29
**Workspace:** `D:\Project\FilmLab` | **Repository:** `DatPhanNexor/FilmLab`
**Architecture Baseline:** `13` Independent NestJS Business Microservices (`3001`–`3013`) + `1` API Gateway (`3000`) + `13` Isolated PostgreSQL Schemas (`svc_<schema>` runtime roles) + RabbitMQ (`filmlab.events`) + ReactJS Web (`frontend/`) + Flutter Mobile (`mobile/`)

---

## 1. Executive Summary

V11 elevates FilmLab into a visually compelling, repository-clean, end-to-end verified **Local Release Candidate (`v1.8.0-rc1`)** without modifying the locked 13-microservice architecture, loosening security controls, or fabricating scientific/commercial claims.

| Dimension | Classification | Verified Evidence |
|---|---|---|
| **Visual Experience & Licensed Photography** | **PASS** | `10` visually verified Pexels/Unsplash WebP assets (`694.1 KB` total) + `18.2 KB` mobile hero; 45/55 editorial hero, 4 service cards, neutral lab category framing, Marketplace/Community editorial banners; Playwright **`10/10`** verified images, **`0`** broken images. |
| **Repository Hygiene & Organization** | **PASS** | Freed **`3.58 MB`** across `26` proven superseded artifacts (`16.55 MB` / `425` files -> **`14.12 MB`** / `415` files net `-2.43 MB`, including all 10 new photos) with zero broken links or lost historical/research evidence. |
| **13 Microservices & 6 Core Business Flows** | **PASS** | Closed Flow 5 (Seller Accept/Decline + Listing `SOLD` + Seller Review), Flow 6 (live `community.knowledge-published.v1` -> AI KB auto-ingestion), Admin Sandbox Payments/Refunds, Community Q&A posting, and enriched canonical KG (`16` entities / `25` relations). Jest **`8/8` suites / `38/38` tests PASS** (incl. `v11-six-flows.spec.ts`). |
| **AI & Research Honesty** | **PARTIAL (Honest)** | Recommender (`4/4` synthetic strategies) & KG (`16` entities / `25` relations) live-verified; Flow 6 RAG auto-indexing verified in E2E; real-world benchmarks & ONNX deep-learning CV strictly retained as **`NOT_EVALUATED`**. |
| **Web & Flutter Customer Parity** | **PASS (Web & Host APK)** | Web Vitest **`6/6` / `45/45`**, Playwright **`10/10`**, `0px` overflow (`360px`–`1920px`); Flutter added hero WebP banner, Lab Detail + Quick Book, Lab Compare, Order Timeline/Cancel, AI Recommender, Payments/Delivery (`4/4` tests, `0` analyzer issues, `app-debug.apk` built). Physical device & iOS remain `NOT TESTED` / `BLOCKED`. |
| **Security & Container Runtime** | **PASS (Local)** | `17/17` Docker containers `Up (healthy)`; `npm audit --omit=dev` **`0`**; Trivy **`0` HIGH/Crit** on all 3 rebuilt images (`frontend`, `ai`, `marketplace`); Gitleaks **`0` leaks**; Semgrep **`131` rules / `168` files / `0` findings**. |
| **External Cloud, Legal & Research Gates** | **BLOCKED / PENDING** | Remote Supabase CA/migrations/Storage write probe, credential rotation, Snyk Code Org toggle, legal sign-off on `/privacy` & `/terms`, real-world AI dataset/ONNX evaluation, and Git commit/push require explicit owner action. |

---

## 2. Visual Design Improvements

- **Color & Surface Refinement ([colors.css](../../frontend/src/theme/colors.css)):** Retained FilmLab's Royal Blue (`#0052CC` Light / `#60A5FA` Dark) primary identity while introducing warm ivory editorial surfaces (`--fl-bg-ivory`: `#FAF8F5` Light / `#111827` Dark) and restrained bronze photography metadata accents (`--fl-accent-bronze`: `#9A5B13` Light / `#E0A458` Dark) without competing with primary CTAs or introducing clutter/glassmorphism.
- **Homepage Editorial Redesign ([HomePage.tsx](../../frontend/src/pages/HomePage.tsx)):**
  - **45/55 Editorial Hero:** Pairs timeless VI/EN messaging (`Mỗi cuộn phim, một câu chuyện.` / `Every roll tells a story.`), live search, HCMC/Hanoi jump links, and `Ask FilmLab AI` action alongside a full-bleed `1440×960` analog SLR + 35mm canister hero photograph (`fetchPriority="high"`).
  - **4-Card Service Discovery:** Visual darkroom photography cards for **Film Developing**, **Film Scanning**, **Photo Printing**, and **Digital Film Archive**, each routing to its functional destination.
  - **Featured Film Labs:** Live approved directory entries with neutral category photography explicitly disclosed as non-premises imagery and clear `[Demo]` / `Partner` / `Directory-Only` distinction.
  - **Consumer-Friendly FilmLab AI Section:** Light-table negative inspection photography paired with 6 photographer-oriented capabilities (zero customer-facing `768d`, `pgvector`, `ONNX pipeline`, or `RAG architecture` jargon).
  - **Marketplace & Community Showcases:** Curated analog camera and editorial photography introducing real backend listings and guides with explicit category-photo captions.
- **Layout Rhythm & Consumer Page Polish:** Tightened `MainLayout.tsx` spacing before the Footer, widened Lab Discovery filter columns (`minmax(185px, 1fr)`) to prevent `<select>` text truncation, added warm ivory editorial banners to Marketplace and Community, and added a welcoming film-roll visual to the empty Digital Film Archive state while keeping operational portals (`Admin`, `Lab`, `Delivery`, `Expert`) clean and data-driven.

---

## 3. Before-and-After Visual Verification

All screenshots were captured live from Docker (`http://127.0.0.1:5173`) via Headless Chromium Playwright:

| View | Before V11 (Archived V10) | After V11 (Current RC) | Key Visual Upgrade |
|---|---|---|---|
| **Homepage Desktop Light (VI)** | [before-v11/01-home-desktop.png](../../testing/reports/frontend/screenshots/before-v11/01-home-desktop.png) | [01-home-desktop.png](../../testing/reports/frontend/screenshots/01-home-desktop.png) | Text-heavy hero replaced by 45/55 editorial camera & film hero + 4 visual Service Discovery cards below the fold. |
| **Homepage Desktop Dark (VI)** | [before-v11/03-home-dark.png](../../testing/reports/frontend/screenshots/before-v11/03-home-dark.png) | [03-home-dark.png](../../testing/reports/frontend/screenshots/03-home-dark.png) | Midnight slate (`#0B1120`) harmonized with warm timber analog photography and bronze `35mm · 120` accent. |
| **Lab Discovery & Map** | [before-v11/04-labs-map-discovery.png](../../testing/reports/frontend/screenshots/before-v11/04-labs-map-discovery.png) | [04-labs-map-discovery.png](../../testing/reports/frontend/screenshots/04-labs-map-discovery.png) | Eliminated `<select>` label clipping (`Tất cả thành phố`, `Tất cả khổ phim`, `Mọi khoảng cách`) while preserving Leaflet split map. |
| **Homepage EN / Marketplace / Community / AI KG** | — | [02-home-en.png](../../testing/reports/frontend/screenshots/02-home-en.png), [11-marketplace.png](../../testing/reports/frontend/screenshots/11-marketplace.png), [12-community.png](../../testing/reports/frontend/screenshots/12-community.png), [09-ai-knowledge-graph.png](../../testing/reports/frontend/screenshots/09-ai-knowledge-graph.png) | Full EN hero parity, ivory camera editorial banners, and live 16-entity / 25-relation Knowledge Graph SVG. |

---

## 4. Licensed Image Sources & Asset Sizes

Full SHA-256 hashes, acquisition dates, and license terms are tracked in [IMAGE_PROVENANCE.json](../../frontend/src/assets/images/IMAGE_PROVENANCE.json) and imported statically via [frontend/src/assets/images/index.ts](../../frontend/src/assets/images/index.ts) (zero runtime third-party hotlinking):

| Local File | Provider & License | Dimensions | Size (WebP) | Verified Intended Usage |
|---|---|---|---|---|
| `hero/analog-camera-wooden-table.webp` | Pexels (`31950665`, Pexels License) | `1440×960` | `54.2 KB` | Homepage editorial hero (LCP) |
| `mobile/assets/images/hero-film-camera.webp` | Pexels (`31950665`, Pexels License) | `720×405` | `18.2 KB` | Flutter Mobile Labs hero banner |
| `archive/film-reels-wooden-surface.webp` | Pexels (`32759885`, Pexels License) | `1080×720` | `153.0 KB` | Digital Archive card & neutral lab cover |
| `services/film-developing-darkroom.webp` | Pexels (`8113997`, Pexels License) | `960×640` | `12.8 KB` | Service Card — Film Developing |
| `services/film-scanning-light-table.webp` | Pexels (`10276239`, Pexels License) | `1080×720` | `88.5 KB` | Service Card — Film Scanning & AI showcase |
| `services/photo-printing-color-film.webp` | Pexels (`7206578`, Pexels License) | `960×640` | `7.5 KB` | Service Card — Photo Printing |
| `services/digital-film-archive-negative.webp` | Unsplash (`photo-1653383195904-ec1ec92e1e0f`, Unsplash License) | `960×640` | `158.7 KB` | Digital Film Archive empty-state illustration |
| `marketplace/retro-cameras-collection.webp` | Pexels (`4993237`, Pexels License) | `1080×720` | `126.3 KB` | Marketplace showcase & page editorial banner |
| `marketplace/film-rolls-collection.webp` | Pexels (`3653770`, Pexels License) | `960×640` | `33.8 KB` | Marketplace film rolls category asset |
| `community/analog-editorial-film.webp` | Pexels (`16104735`, Pexels License) | `960×640` | `43.7 KB` | Community showcase & page editorial banner |
| `community/darkroom-monochrome-workshop.webp` | Pexels (`4372403`, Pexels License) | `960×640` | `15.6 KB` | Neutral lab category cover & workshops asset |
| **Total Web Marketing Assets (10 files)** | **Pexels + Unsplash Free Licenses** | — | **`694.1 KB` (`0.678 MB`)** | Well below `4 MB` budget; zero watermarks |

*Visual Integrity Note:* Every asset was inspected visually after download; 5 mismatched initial search candidates were rejected and replaced before bundling. None of these editorial assets are represented as actual interiors of verified Film Labs, marketplace seller items, or private customer scans.

---

## 5. Repository Cleanup Manifest & Size Comparison

### 5.1 Repository Size Comparison (Excluding `node_modules`, `.git`, `dist`, `build`, `.dart_tool`, `.gradle`, `generated`, `.env`)

| Snapshot | File Count | Total Size | Delta |
|---|---|---|---|
| **Pre-V11 Baseline** | `425` files | `16.55 MB` (`17,351,059` bytes) | — |
| **Removed / Consolidated Superseded Artifacts** | `-26` files | `-3.58 MB` (`-3,754,437` bytes) | Cleaned |
| **Added V11 Licensed WebP Assets + `before-v11` + Tests** | `+16` files | `+1.15 MB` | Visual + 6-flow coverage |
| **Post-V11 Release Candidate** | **`415` files** | **`14.12 MB`** (`14,804,822` bytes) | **Net `-2.43 MB` (`-14.7%`)** |

### 5.2 Exact Removed / Consolidated Files & Reasons

| Category | Exact Files | Action | Reason |
|---|---|---|---|
| **Database Backups (`3` files, `262.1 KB`)** | `testing/reports/database/backups/filmlab_backup_20261127-014233.dump`, `20261127-022929.dump`, `20261128-121339.dump` | **SAFE TO DELETE** | Superseded by latest verified `filmlab_backup_20261128-125949.dump` referenced in `backup-restore-report.json`. |
| **Duplicate SARIF (`1` file, `1,311.3 KB`)** | `testing/reports/security/semgrep-v10.sarif` -> `semgrep.sarif` | **CONSOLIDATED** | Eliminated duplicate 1.34 MB SARIF; refreshed canonical `semgrep.sarif` in V11. |
| **Superseded Audit JSONs (`2` files, `9.0 KB`)** | `testing/reports/security/backend-audit.json`, `frontend-audit.json` | **SAFE TO DELETE** | Superseded by `backend-audit-prod.json` and `frontend-audit-prod.json` generated by `scripts/security-scan.ps1`. |
| **Superseded V8/V9 Screenshots (`20` files, `2,172.0 KB`)** | `testing/reports/frontend/screenshots/{02-home-dark,03-labs-discovery,04-labs-compare,05-customer-orders,06-create-order,07-lab-portal,08-admin-portal,09-home-mobile-menu,10-about-vi,11-about-en,12-help-vi,13-help-en,14-privacy-vi,15-privacy-en,16-terms-vi,17-terms-en,18-community-vi,19-about-mobile-dark,20-footer-vi,21-footer-en}.png` | **SAFE TO DELETE** | Replaced by canonical 16-shot V11 suite + `before-v11/` comparison set. |
| **Historical Docs (`docs/01-requirements/`, `V7`–`V10` reports)** | Preserved intact | **KEEP** | Required for academic traceability and cross-report links; zero broken references. |

---

## 6. All 13 Business Microservices Coverage Results

| # | Service (`Port`) | Key Verified Capabilities (V11 Status) | Status |
|---|---|---|---|
| 1 | `profile` (`3001`) | Supabase Auth `ES256` JWKS, default `CUSTOMER`, zero self-elevation, `/profiles/me`, Admin role governance | **PASS (Local)** / **PARTIAL (Cloud)** |
| 2 | `lab` (`3002`) | Approved directory, WGS84 geo + Haversine straight-line filtering, `PARTNER` vs `DIRECTORY_ONLY`, service pricing, staff RBAC, Admin approval | **PASS** |
| 3 | `order` (`3003`) | Authoritative Lab price snapshot, `Idempotency-Key`, strict state machine (`PENDING` -> `CONFIRMED`/`REJECTED`/`CANCELLED` -> `COMPLETED`) | **PASS** |
| 4 | `workflow` (`3004`) | RabbitMQ Outbox/Inbox `order.confirmed.v1`, 8-stage darkroom rail (`WAITING_FOR_FILM` .. `COMPLETED`), timestamps, `workflow.completed.v1` | **PASS** |
| 5 | `media` (`3005`) | Lab signed direct upload (`50 MB`, magic bytes), owner-only 15-min signed URLs (BOLA `403`), albums CRUD, per-scan `aiConsent`, delete | **PASS** |
| 6 | `payment` (`3006`) | Integer VND Sandbox intents + `5%` platform fee, timestamped HMAC + `event_id` replay-guarded webhooks, Admin monitoring & simulated refunds (`AdminPortalPage` `payments` tab) | **PASS** |
| 7 | `logistics` (`3007`) | Pickup requests, tracking codes, 6-stage status progression guarded for `DELIVERY_PARTNER`/`LAB_OWNER`/`ADMIN`, Sandbox mode | **PASS** |
| 8 | `marketplace` (`3008`) | 5 categories incl. `DARKROOM`, listing CRUD, Sandbox offers (self-offer blocked), **V11 Seller Accept/Decline & Buyer Cancel (`PATCH /transactions/:id/status`) auto-marking listing `SOLD`**, reporting & Admin moderation | **PASS** |
| 9 | `community` (`3009`) | Tutorials, reviews, **V11 interactive Q&A/discussion submission**, workshops/photowalks RSVP, Expert publishing, Admin moderation & AI KB gate | **PASS** |
| 10 | `review` (`3010`) | Lab & **V11 Seller reviews (`targetType: 'SELLER'`)**, duplicate `409` protection, Lab Owner replies, reporting & Admin moderation | **PASS** |
| 11 | `ai` (`3011`) | RAG Assistant + **V11 live `community.knowledge-published.v1` subscriber**, 4-strategy Hard-Constraint Recommender, `768d`/64d Semantic Search, **V11 canonical 16-entity / 25-relation KG**, consent-gated Sharp Heuristic CV | **PASS (Functional)** / **PARTIAL (Research)** |
| 12 | `notification` (`3012`) | Idempotent RabbitMQ consumer inbox (`processed_events`), list, mark read, mark all read | **PASS** |
| 13 | `platform-operations` (`3013`) | Dispute submission, Admin resolution, operational summary metrics | **PASS** |

---

## 7. Six Core Business Flows Verification ([v11-six-flows.spec.ts](../../backend/test/e2e/v11-six-flows.spec.ts))

All six mandatory end-to-end journeys were executed and verified in automated multi-service integration tests (including RBAC/ownership negative assertions, EventBus pub/sub delivery, and persistence transitions):

| Flow | Verified End-to-End Path | Status |
|---|---|---|
| **Flow 1** | Lab registration -> Admin approval -> Service creation -> Geo Haversine filter -> Hard-Constraint AI Recommender (excluding incompatible lab) -> Detail | **PASS** |
| **Flow 2** | Multi-roll booking (`Idempotency-Key` + authoritative `85,000 VND` price snapshot) -> Sandbox Payment Intent (`5%` fee) & HMAC webhook (`PAID`) -> Logistics Pickup (`DELIVERED_TO_LAB`) -> Lab Confirm | **PASS** |
| **Flow 3** | Confirmed order -> Automatic `film_job` creation -> Strict 8-stage darkroom progression (`WAITING_FOR_FILM` .. `COMPLETED`) -> `workflow.completed.v1` auto-completes order | **PASS** |
| **Flow 4** | Lab authorized scan upload -> Customer notification received -> Cross-user BOLA `403` blocked -> Owner 15-min Signed URL -> Album assignment + `aiConsent` toggle -> CV `403` when false / `201` heuristic metrics when true | **PASS** |
| **Flow 5** | Marketplace listing -> Sandbox purchase offer -> Buyer forbidden (`403`) from accepting -> Seller accepts (`ACCEPTED`, listing auto-transitions to `SOLD`) -> Buyer submits verified `SELLER` review | **PASS** |
| **Flow 6** | Expert publishes ECN-2 guide -> Admin approves for AI KB -> Live `community.knowledge-published.v1` event -> `AiOrchestratorService` automatically ingests chunk -> RAG Assistant cites newly published Expert article | **PASS** |

---

## 8. Five AI Modules Classification & Research Limitations

| # | Module | Classification | Verified Evidence & Honest Scope Boundary |
|---|---|---|---|
| 1 | **RAG Photography Assistant** | **PASS (Functional) / NOT_EVALUATED (Real Accuracy)** | Live Flow 6 auto-indexing + prompt-injection defense + bilingual `lang` verified; Gemini Free Tier (`gemini-3.5-flash-lite`, `AI_DISABLE_PAID_FALLBACK=true`); auth-gated eval `BLOCKED_AUTH_REQUIRED` under hardened `403` dev-token. |
| 2 | **Hard-Constraint Lab Recommender** | **PASS (Synthetic Fixture) / NOT_EVALUATED (Real Benchmark)** | `4/4` strategies (`popularity`, `rule`, `content`, `hybrid`) scored `precisionAt1=1`, `excludedIncompatibleCount=2` on [synthetic-eval-results.json](../../testing/reports/ai/synthetic-eval-results.json). Synthetic fixture scores do **not** claim real-world ranking accuracy. |
| 3 | **Hybrid Semantic Search** | **PASS (Functional) / NOT_EVALUATED (Real Benchmark)** | `gemini-embedding-2` (`768d` `pgvector`) cleanly separated from `local-hashed-64d-cosine` fallback (zero silent dimension mixing). |
| 4 | **Photography Knowledge Graph** | **PASS (Live PostgreSQL)** | Expanded with canonical datasheet facts (Kodak, Ilford, CineStill, Noritsu, Frontier): **`16` entities / `25` relations** (`portraNeighborsCount=3`, `hp5NeighborsCount=4`, `portraProcessedByC41=true`, `hp5ProcessedByBw=true`). |
| 5 | **Computer Vision Scan Quality** | **PARTIAL (`HEURISTIC` PASS / `ONNX` NOT_EVALUATED)** | Strict `aiConsent=true` gate (`403` when false) + classical luminance/contrast/sharpness heuristics verified. Inspected [SCAN_QUALITY_MODEL_CARD.md](../../research/ai/model-card/SCAN_QUALITY_MODEL_CARD.md) and [manifest.json](../../research/ai/datasets/manifest.json): no labeled real film-scan defect dataset or trained `.onnx` weights exist yet, so learned defect inference remains honestly **`NOT_EVALUATED`**. |

---

## 9. Web / Mobile Parity, Accessibility, Localization & Performance

- **Web / Flutter Mobile Parity:** Flutter (`mobile/`) now covers Lab discovery with bundled `18.2 KB` WebP hero banner, HCMC/Hanoi chips, Lab Detail + Quick Book (`POST /orders`), 2-Lab Comparison modal, Order Timeline (`GET /workflows/orders/:id`) + Cancel (`PATCH /orders/:id/cancel`), Private Archive, Notifications, Sandbox Payments & Logistics views, Marketplace Sandbox & Community feeds, AI RAG + Live Lab Recommender + Knowledge Graph chips, and VI/EN + Light/Dark/System persistence (`4/4` tests PASS, `0` analyzer issues, `app-debug.apk` built cleanly). Physical device deep-link launch & iOS remain `NOT TESTED` / `BLOCKED_ON_WINDOWS`.
- **Localization & Accessibility:** **`18/18`** VI/EN namespaces verified recursively (`19/19` parity tests), localized `document.title` & `<html lang>`, descriptive VI/EN `alt` text on every photograph, WCAG 2.2 AA contrast in Light & Dark modes, keyboard-accessible FAQ accordions/tabs/modals, and **`0px`** horizontal overflow across `360px`, `390px`, `768px`, `1024px`, `1440px`, and `1920px`.
- **Performance & Asset Evidence:** Vite production build completed in **`1.29s`** (`0` warnings) with route-level code splitting (`AiWorkspacePage` `24.19 KB`, `MarketplacePage` `16.95 KB`, `AdminPortalPage` `14.40 KB`, `leaflet-map` `148.47 KB` lazy chunk, `locales-vi`/`locales-en` split), LCP hero WebP is **`54.2 KB`** (`fetchPriority="high"`, explicit `width`/`height` for zero CLS), and all 10 editorial images total **`0.678 MB`** with **`0`** broken images in live Playwright.

---

## 10. Final Verification, Security & Runtime Evidence

| Check | Outcome | Exact Measured Result |
|---|---|---|
| **Backend Build & Lint** | **PASS** | `tsc --noEmit` `0`, `eslint --max-warnings=0` `0`, `build:all` **`14/14` apps** |
| **Backend Jest Suite** | **PASS** | **`8/8` suites / `38/38` tests PASS** (incl. `v11-six-flows.spec.ts`) |
| **Frontend Build & Vitest** | **PASS** | `tsc` `0`, `eslint` `0`, `vite build` `0` warnings (`1.29s`), **`6/6` files / `45/45` tests PASS** |
| **Flutter Mobile (Host)** | **PASS** | `dart format` `0`, `flutter analyze` `0`, **`4/4` tests PASS**, `app-debug.apk` (`EXIT 0`) |
| **Live Docker Stack** | **PASS** | Targeted 3-service rebuild (`frontend`, `ai`, `marketplace`) with BuildKit cache; **`17/17` containers `Up (healthy)`** (`pgdata`/`rmqdata` preserved) |
| **Live Playwright V11 E2E** | **PASS** | **`10/10 PASS`**, **`10`** verified homepage images (**`0`** broken), **`0`** console/page/`5xx` errors, **`0px`** overflow across 6 viewports |
| **`npm audit --omit=dev`** | **PASS** | **`0` vulnerabilities** (backend & frontend) |
| **Trivy Container Scans (`HIGH,CRITICAL`)** | **PASS** | Rebuilt `film-lab-frontend:latest`, `film-lab-ai:latest`, `film-lab-marketplace:latest`: **`0` HIGH/CRITICAL CVEs** (`16/17` containers at `0`; internal `filmlab-postgres:pg16-patched` carries `38` unique unfixed Debian Bookworm OS CVEs) |
| **Gitleaks (`v8.30.1`, `--redact`)** | **PASS** | **`0` leaks** across all V11 modified source directories |
| **Semgrep (`1.187.0` SAST)** | **PASS** | **`5/5`** custom rule tests PASS; **`131` rules / `168` files / `0` findings** ([semgrep.sarif](../../testing/reports/security/semgrep.sarif)) |

---

## 11. Remaining Owner Actions, Release Decision & Rollback

### 11.1 Remaining Owner Approval Gates (Not Executed Autonomously)
1. **Supabase Cloud Activation:** Place official `prod-ca-2021.crt` into `infrastructure/certs/`, execute reviewed migrations `001`–`007` remotely, and run live Supabase Auth & private Storage write probes.
2. **External Credentials & Snyk Code:** Rotate external secrets as planned and enable Snyk Code (`SNYK-CODE-0005`) in Snyk Org settings; verify remote GitHub Actions CI run.
3. **Legal & Commercial Approval:** Populate legal entity details, support contacts, refund/SLA rules, and secure legal review on `/privacy` & `/terms`.
4. **Scientific Research & Physical Mobile Testing:** Collect labeled real analog-photography datasets & trained ONNX weights (`NOT_EVALUATED`), and test Android `filmlab://auth-callback` on a physical device plus iOS on macOS.
5. **Repository Publication:** Review working tree and authorize initial `git commit` / `git push` to `DatPhanNexor/FilmLab`.

### 11.2 Release-Candidate Decision
- **Local Release Candidate (`v1.8.0-rc1`):** **PASS — APPROVED FOR LOCAL DEMO, ACADEMIC DEFENSE & OWNER PRE-RELEASE REVIEW.**
- **Public Commercial Production Launch:** **CONDITIONAL / BLOCKED** until the owner gates in Section 11.1 are completed.

### 11.3 Rollback Instructions
A secret-free pre-V11 recovery checkpoint was created prior to any V11 file modification (`filmlab-pre-v11-recovery.zip`, `5.42 MB`, stored outside the repository in the workspace artifact scratch directory). To roll back without affecting persistent PostgreSQL (`filmlab_pgdata`) or RabbitMQ (`filmlab_rmqdata`) Docker volumes:
1. Extract `filmlab-pre-v11-recovery.zip` into `D:\Project\FilmLab` (preserving local `.env`).
2. Rebuild the three V11-modified services only:
   ```powershell
   docker compose --project-directory D:\Project\FilmLab -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml up -d --build --no-deps --wait frontend ai marketplace
   ```
