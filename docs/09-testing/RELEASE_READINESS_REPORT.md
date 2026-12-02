# FilmLab Release Readiness Assessment (Candidate v2.1.0 — Demo vs Production Boundaries)

**Evaluation Date:** 2026-12-02
**Target Branch:** `release/filmlab-polish-maps-cleanup` (follow-up after merged PR `#19` on `main`)
**Strict Verification Rule:** Every readiness dimension below separates observed local verification (`PASS`) from external, unmeasured (`NOT_EVALUATED` / `NOT_TESTED`), or blocked (`BLOCKED`) production prerequisites.

---

## 1. Multi-Domain Release Readiness Matrix

| # | Readiness Dimension | Classification | Direct Verified Evidence & Honest Caveat |
|---|---|---|---|
| 1 | **13-Microservice Core & API Gateway (`:3000`, `:3001`–`:3013`)** | **PASS (Local)** | `14/14` NestJS apps build (`npm run build:all`), `tsc --noEmit` (`0`), `eslint . --max-warnings=0` (`0`), Jest **`9/9` suites / `43/43` tests PASS**, live `7/7` E2E baseline (`FL-261202-7D03` -> `COMPLETED`, cross-tenant `403`), `/api/v1/labs?includeServices=true` `200`, `/auth/dev-token` fail-closed (`HTTP 403`). |
| 2 | **Apache Kafka `4.4.0` KRaft Event Backbone** | **PASS (Local)** | Complete decommission of `amqplib`/RabbitMQ; `7` partitioned domain topics (`3` partitions each) + `7` `.dlq` topics active (`15` broker topics, `4` consumer groups verified live); fault-injection + live broker restart (`63,382 ms`, `postRestartRoundTrip: true`) **PASS**. Production requires `>= 3` Kafka brokers (`replicationFactor >= 3`, `min.insync.replicas = 2`, TLS + SASL/SCRAM-SHA-512). |
| 3 | **Ocean Blue Design, 5-Slide Autoplay Hero & 18 Unique Assets** | **PASS** | `HeroCarousel.tsx` (`5` unique slides with `5500ms` autoplay loop, Pause/Play, hover/focus/tab/`prefers-reduced-motion`, zero visible counters/arrows), Water × Ocean Blue theme (`#0369A1`/`#0284C7`/`#38BDF8`/`#F8FBFF`/`#071421`), `18/18` unique verified `.webp` assets (`17` Web + `1` Mobile `2.051 MiB`, min 64-bit dHash distance `17`), `audit-image-assets.mjs` **PASS**, Vitest **`8/8` / `55/55` PASS**, Live Playwright **`10/10 PASS`**. |
| 4 | **Real Geographic Map (`MapLibre GL JS + Self-Hosted PMTiles`)** | **PASS (Offline & Local Hosted)** | Self-hosted Protomaps `20261201.pmtiles` (`33,104,602 B` regional extract via `scripts/setup-map-assets.ps1`), Light & Dark vector basemaps, 3D building extrusion, `41` HTTP `206` PMTiles reads & `21` HTTP `200` `.pbf` glyph responses with **`0` external requests**, denied-geo warning banner, zero fake `0.0 km`, isolated missing-archive fallback, and honest OSRM unconfigured disclosure. Interactive turn-by-turn routing requires configuring `VITE_ROUTING_SERVICE_URL`. |
| 5 | **Frontend Web Vitals & Gateway Performance (`k6`)** | **PASS (Chromium Metrics & k6)** | Live FCP `482 ms` on rebuilt `frontend` (`0px` overflow across `360px`–`1920px`); baseline Chromium Web Vitals LCP `621 ms` Desktop / `647 ms` Mobile; k6 baseline (`74` reqs, `0%` err, `p95=21.61 ms`); k6 30-VU burst (`4,686` reqs, `116.45 RPS`, `0` 5xx, `p95=8.06 ms`). Lighthouse CLI breakdown not separately executed (`NOT_RUN_CHROMIUM_WEB_VITALS_EXECUTED`). |
| 6 | **AI/ML Modules & Scientific Honesty** | **PASS (Synthetic) / `NOT_EVALUATED` (Real-World & ONNX)** | Fixed `embedding IS NULL` semantic search fallback (`meanPrecisionAt1: 1`, `MRR: 1` on `SYNTHETIC_TECHNICAL_FIXTURE`); grounded RAG (`providerMode: "gemini"`, `groundedCitationsCount: 3`, `promptInjectionBlocked: true`); 4-baseline Recommender (`precisionAt1: 1`); KG `16` entities / `25` relations; consent-gated CV (`403`/`201`, `HEURISTIC_IMAGE_PROCESSING`). `ONNX_MODEL_INFERENCE` & real-world benchmarks remain **`NOT_EVALUATED`**. |
| 7 | **Flutter Mobile Companion (`mobile/`)** | **PASS (Host Static & Unit) / `NOT_TESTED` (Physical Devices)** | Synced Ocean Blue `FilmLabTheme` (`#0369A1`/`#38BDF8`/`#F8FBFF`/`#071421`) & dedicated `hero-film-camera.webp` (`MOB-01`); `dart format` (`0` changes), `flutter analyze` (`0` issues), `flutter test` (`4/4` PASS). Prior debug APK built cleanly at V11 RC; real Android hardware (`NOT_TESTED`) & macOS/Xcode iOS builds (`BLOCKED_ON_WINDOWS`). |
| 8 | **Supply Chain & Container DevSecOps** | **PASS (`16/17` 0-CVE Containers) / `BLOCKED` (Snyk Code Org)** | Rebuilt `film-lab-frontend` (`HIGH/CRITICAL=0`); alongside unmodified `backend` (`14`) & `filmlab-kafka:4.4.0-patched`, **`16/17` containers carry `HIGH/CRITICAL=0`** (`postgres:pg16-patched` carries `113` upstream unfixed Debian CVEs). `trivy-iac-config` `0`; `trivy-fs` `0`; Semgrep `5/5` rules & `131` rules / `946` targets **`0` findings** (LF Dockerfiles pinned in `.gitattributes`); `npm audit --omit=dev` `0`; `gitleaks git` `0` leaks. Snyk Code Org scan requires external Snyk Org enablement (`BLOCKED`). |

---

## 2. Explicit Verdict: Demo Ready vs Production Ready

- **DEMO READY (`PASS` / GO):** Ready for live local/academic demonstrations, portfolio showcase, architecture reviews, offline map/carousel UX demos, synthetic AI evaluation walkthroughs, and GitHub CI validation once `.\scripts\setup-map-assets.ps1` populates local `infrastructure/maps/{data,fonts}`.
- **PRODUCTION READY (`NO-GO` / Explicit External & Legal Blockers):** Public unattended production deployment requires completing external prerequisites:
  1. Apply Supabase cloud PostgreSQL migrations (`001`–`008`), verify remote Storage upload/download (`BLOCKED_EXTERNAL_OBJECT_NOT_UPLOADED`), and provision multi-broker TLS+SASL Apache Kafka (`>= 3` brokers).
  2. Replace Sandbox payment/logistics mocks with licensed payment gateways (VNPay/MoMo/Stripe) and production webhooks, plus SMTP/push notifications and optional OSRM routing backend (`VITE_ROUTING_SERVICE_URL`).
  3. Complete formal legal/operator compliance sign-off on `/privacy` and `/terms`, enable Snyk Code Org on GitHub/Snyk SaaS, execute physical Android & iOS Xcode QA, and run human-annotated benchmarks if production SLA metrics or ONNX models are claimed.
