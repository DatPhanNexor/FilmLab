# FilmLab Final Engineering Report (VNext + Final UI/Map Polish & Repository Hardening)

**Completion Date:** 2026-12-02
**Workspace:** `D:\Project\FilmLab` (`DatPhanNexor/FilmLab`)
**Architecture Preserved:** `13` Business Microservices (`:3001`–`:3013`) + `1` API Gateway (`:3000`), `17` Docker Containers (`film-lab`), Schema-Isolated PostgreSQL `16` + `pgvector`, **Apache Kafka `4.4.0` KRaft**, React `19` + Vite `8` Web Portal, Flutter `3.38.5` Mobile App.

---

## 1. Executive Summary Across Workstreams

1. **Apache Kafka `4.4.0` KRaft Migration (`ADR-012`):** Decommissioned RabbitMQ (`amqplib` + `rabbitmq.Dockerfile`) cleanly in favor of `apache/kafka:4.4.0` KRaft (`kafkajs@2.2.4`) behind `@filmlab/messaging`. Provisioned `7` partitioned domain topics (`3` partitions each) + `7` secret-scrubbed `.dlq` topics (`EVENT_CATALOG.md`, `asyncapi-filmlab.yaml`), added `ai.processed_events` and `platform_operations.kafka_dlq_events` (`008_vnext_kafka_and_idempotency.sql`), enabled live AI Kafka ingestion (`ai.community-kb-indexer`), and passed live fault-injection and broker-restart rebalance drills (`63,382 ms`, `postRestartRoundTrip: true`). Live broker check confirms all `4` consumer groups (`filmlab.{order,workflow,notification,ai}.cg`) and `15` topics online.
2. **Water × Ocean Blue Design System, Cinematic 5-Slide Autoplay Hero & 18 Unique Assets:** Refined CSS tokens and synced Flutter `FilmLabTheme` (`#0369A1` AA Primary, `#0284C7` Ocean, `#0EA5E9` Azure, `#38BDF8` Sky, `#F8FBFF` Light, `#071421` Dark Ocean Midnight). Upgraded `HeroCarousel.tsx` to a clean `5500ms` infinite autoplay crossfade carousel (`1 → 2 → 3 → 4 → 5 → 1`, Pause/Play toggle, hover/focus/hidden-tab & `prefers-reduced-motion` safety, auth-aware Slide 03 CTA, zero visible `"Slide 01"` / `"1 / 5"` / arrows), upgraded 5 darkroom/studio WebP assets (honestly disclosing `aiGenerated: true` for `HERO-03` & `SVC-01`), and verified `18/18` unique `.webp` assets (`17` Web + `1` Mobile `2.051 MiB`, min pairwise 64-bit dHash distance `17`) via `audit-image-assets.mjs`.
3. **Real Self-Hosted Vector Map (`MapLibre GL JS + Protomaps PMTiles`):** Replaced Leaflet + offline-failing OSM tiles and CSS checkerboard grid lines with MapLibre GL JS `v5` + `pmtiles` + `@protomaps/basemaps` served locally via Nginx HTTP `206` Byte-Range requests from `filmlab-vn-metro.pmtiles` (`33,104,602 B`, zooms `0–15` over `Ho Chi Minh City`, `Hanoi`, and `Da Nang`), local OFL `Noto Sans` `.pbf` glyphs, and Protomaps v4 sprites (`scripts/setup-map-assets.ps1`). Includes Light/Dark Ocean Blue basemaps, 3D building extrusion, clustered lab pins, denied-geolocation handling, explicit civic distance reference centers (zero fake `0.0 km`), and honest unconfigured OSRM routing fallback alongside optional `VITE_ROUTING_SERVICE_URL`.
4. **Repository Cleanup, DevSecOps Hardening & Multi-Stack Verification:** Safely removed `19` superseded historical/redundant reports, duplicate screenshots, and `3` empty directories while preserving all requirements/RBAC matrices, schemas, migrations, seeds, `research/`, and security evidence. Normalized CRLF Dockerfiles via `.gitattributes` and hardened Nginx CSP (`web.Dockerfile`, removing Google Fonts & external map tile origins). Verified `npm audit --omit=dev` (`0`), Semgrep (`5/5` rule tests + `131` rules / `946` targets / `0` findings), `trivy-iac-config` (`0`), `trivy-fs` (`0`), `trivy image film-lab-frontend` (`0` HIGH/CRITICAL), CycloneDX SBOM, `gitleaks git` (`0` leaks), Frontend (`8/8` Vitest / `55/55` PASS, `0` TS/ESLint), Backend (`14/14` NestJS builds, `9/9` Jest / `43/43` PASS), Flutter (`dart format` `0`, `flutter analyze` `0`, `flutter test` `4/4` PASS), and Live Playwright E2E (`10/10 PASS`, `41` PMTiles `206` reads, `21` `.pbf` glyph responses, `0` external requests, `0px` overflow `360px`–`1920px`).

---

## 2. Authoritative Evidence & Reports Index

| Report Domain | Artifact Path |
|---|---|
| **Release Readiness & Honest Boundaries** | [RELEASE_READINESS_REPORT.md](../09-testing/RELEASE_READINESS_REPORT.md) |
| **Apache Kafka Migration & Failure Drills** | [KAFKA_MIGRATION_REPORT.md](../02-architecture/KAFKA_MIGRATION_REPORT.md) · [KAFKA_FAILURE_RECOVERY_REPORT.md](../02-architecture/KAFKA_FAILURE_RECOVERY_REPORT.md) · [EVENT_CATALOG.md](../02-architecture/EVENT_CATALOG.md) · [asyncapi-filmlab.yaml](../02-architecture/asyncapi-filmlab.yaml) |
| **Design System & Asset Provenance** | [UI_UX_DESIGN_SYSTEM.md](../03-system-design/UI_UX_DESIGN_SYSTEM.md) · [ASSET_LICENSES.md](../../ASSET_LICENSES.md) · [IMAGE_PROVENANCE.json](../../frontend/src/assets/images/IMAGE_PROVENANCE.json) |
| **Browser, Business Flows & Performance** | [BROWSER_TEST_REPORT.md](../09-testing/BROWSER_TEST_REPORT.md) · [FULL_BUSINESS_FLOW_TEST_REPORT.md](../09-testing/FULL_BUSINESS_FLOW_TEST_REPORT.md) · [PERFORMANCE_COMPARISON_REPORT.md](../09-testing/PERFORMANCE_COMPARISON_REPORT.md) · [web-vitals-report.json](../../testing/reports/frontend/web-vitals-report.json) |
| **Self-Hosted Maps Setup & Attribution** | [scripts/setup-map-assets.ps1](../../scripts/setup-map-assets.ps1) · [infrastructure/maps/MANIFEST.json](../../infrastructure/maps/MANIFEST.json) · [infrastructure/maps/LICENSE.md](../../infrastructure/maps/LICENSE.md) |
| **AI/ML Validation & Honesty** | [AI_VALIDATION_REPORT.md](../10-ai-research/AI_VALIDATION_REPORT.md) · [synthetic-eval-results.json](../../testing/reports/ai/synthetic-eval-results.json) |
| **Security & DevSecOps Closure** | [SECURITY_VALIDATION_REPORT.md](../08-security/SECURITY_VALIDATION_REPORT.md) · [security-scan-summary.json](../../testing/reports/security/security-scan-summary.json) |

---

## 3. Explicit Unverified / External Boundaries

- **AI Research & Deep Learning:** Synthetic retrieval, recommendation, prompt-injection defense, and consent gating are verified; **real-world human-labeled evaluations (`Precision@K`, `MRR`, RAG Faithfulness) and `ONNX_MODEL_INFERENCE` remain `NOT_EVALUATED`**.
- **Web Performance Breakdown:** Real Chrome Web Vitals (`621 ms` Desktop LCP, `647 ms` Mobile LCP prior to map upgrade; `482 ms` Desktop FCP on rebuilt container) were measured directly; standalone Lighthouse CLI score breakdown was not run (`NOT_RUN_CHROMIUM_WEB_VITALS_EXECUTED`).
- **Routing Service & Live Geo:** Turn-by-turn route geometry is honestly unavailable until a self-hosted OSRM URL (`VITE_ROUTING_SERVICE_URL`) is configured (falls back cleanly to validated Haversine distance & external Google Maps link).
- **Cloud & Device Parity:** Remote Supabase private scan upload/download (`BLOCKED_EXTERNAL_OBJECT_NOT_UPLOADED`), Android physical hardware (`NOT_TESTED`; `app-debug.apk` was not rebuilt after theme-only Dart token updates), and iOS builds (`BLOCKED_ON_WINDOWS`) remain external to this Windows verification.
