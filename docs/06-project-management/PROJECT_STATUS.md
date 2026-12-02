# PROJECT STATUS — FILMLAB ENTERPRISE AI PLATFORM (v2.1.0 — Ocean Blue Design, Real PMTiles Map, Apache Kafka KRaft & Hardened Release)

**Last Updated:** 2026-12-02 (Final UI/Map Polish, Safe Repo Cleanup & Multi-Stack Regression Closure)
**Workspace:** `D:\Project\FilmLab`
**Docker Compose Project:** **`film-lab`** (`13/13` Business Services, `14/14` App Processes, **`17/17` Containers `HEALTHY`**, `1,540.3 MiB` / `1.50 GiB` live RAM)

---

## Acceptance Certification Matrix (Evidence-Based)

| # | Tier | Status | Verified Evidence |
|---|---|---|---|
| 1 | **`APACHE_KAFKA_KRAFT_MIGRATION`** | **PASS** | Replaced RabbitMQ `3.13` / `amqplib` cleanly with **Apache Kafka `4.4.0` KRaft** (`kafkajs@2.2.4`) behind `@filmlab/messaging` (`7` domain topics x `3` partitions + `7` `.dlq` topics); added `ai.processed_events` & `platform_operations.kafka_dlq_events` (`008_vnext_kafka_and_idempotency.sql`); `14/14` NestJS builds, `4` Compose modes `config --quiet` valid, Jest **`9/9` suites / `43/43` tests PASS**, live broker check confirmed `4` active consumer groups & `15` topics; broker restart recovery drill (`63,382 ms`) **PASS**. |
| 2 | **`OCEAN_BLUE_AUTOPLAY_HERO_AND_ASSETS`** | **PASS** | Refined Water × Ocean Blue palette (`#0369A1` AA Primary, `#F8FBFF` Light, `#071421` Dark) across Web & Flutter `FilmLabTheme`; upgraded `HeroCarousel.tsx` to `5500ms` infinite autoplay crossfade (Pause/Play, hover/focus/tab/`prefers-reduced-motion`, zero visible counters/arrows); upgraded `18/18` unique `.webp` assets (`17` Web + `1` Mobile `2.051 MiB`, min Hamming distance `17`) verified via `audit-image-assets.mjs`; Vitest **`8/8` / `55/55` PASS**, Live Playwright **`10/10 PASS`** (`482 ms` FCP, `0px` overflow across `360px`–`1920px`). |
| 3 | **`REAL_MAP_LIBRE_SELF_HOSTED_PMTILES`** | **PASS** | Replaced Leaflet + offline OSM grid with **MapLibre GL JS `v5` + Protomaps `20261201.pmtiles`** (`filmlab-vn-metro.pmtiles`, `33.1 MB`, zooms `0–15` over HCMC/Hanoi/Da Nang) + local OFL `Noto Sans` `.pbf` glyphs + v4 sprites (`scripts/setup-map-assets.ps1`). Nginx served **`41` HTTP `206` Byte-Range responses** & **`21` HTTP `200` `.pbf` glyphs** with **`0` external CDN/tile requests**, Light/Dark ocean styling, 3D building extrusion, denied-geo banner, zero fake `0.0 km`, honest OSRM unavailable banner, and isolated missing-archive fallback. |
| 4 | **`LIVE_MICROSERVICES_AND_PERFORMANCE`** | **PASS** | Live `7/7` E2E verification (`orderCode: FL-261202-7D03` -> `COMPLETED`, cross-tenant `403`, `86` notifications, `aiKafkaKbIngested: true`, outbox pending `0`), sustained k6 baseline (`74` reqs, `0%` err, `p95=21.61 ms`), 30-VU burst (`4,686` reqs, `116.45 RPS`, `0` 5xx, `p95=8.06 ms`), and live `/health` `200`, `/api/v1/labs?includeServices=true` `200`, `/api/v1/auth/dev-token` fail-closed `403`. |
| 5 | **`AI_VALIDATION_AND_RESEARCH_HONESTY`** | **PASS (Synthetic) / `NOT_EVALUATED` (Real-World & ONNX)** | Fixed mixed `embedding IS NULL` hybrid semantic search bug (`backend/apps/ai/src/app.module.ts`, verified by unit test + live eval `meanPrecisionAt1: 1`, `MRR: 1`, grounded RAG `gemini` citations `3`, prompt-injection guard PASS, 4-strategy Lab Recommender `precisionAt1: 1`, KG `16` entities / `25` relations, CV consent `403`/`201`). ONNX deep learning inference & human-annotated benchmarks remain strictly **`NOT_EVALUATED`**. |
| 6 | **`FLUTTER_MOBILE_CUSTOMER_PARITY`** | **PASS (Host Static/Unit)** | Synced Ocean Blue `FilmLabTheme` (`#0369A1`/`#38BDF8`/`#F8FBFF`/`#071421`, `CardThemeData`) & dedicated `MOB-01` `hero-film-camera.webp`; `dart format` (`0` changed), `flutter analyze` (`0` issues), **`flutter test` (`4/4` PASS)**. Android physical device (`NOT_TESTED`) & iOS (`BLOCKED_ON_WINDOWS`). |
| 7 | **`DEVSECOPS_AND_CONTAINER_SECURITY`** | **PASS (`16/17` 0-CVE Containers)** | Normalized Dockerfiles to LF (`.gitattributes`), hardened Nginx CSP (`web.Dockerfile`, removed Google Fonts & external tile origins), and scanned rebuilt `film-lab-frontend` (`HIGH/CRITICAL=0`). Alongside unmodified `backend` (`14`) & `filmlab-kafka:4.4.0-patched`, **`16/17` containers carry `HIGH/CRITICAL=0`** (`postgres:pg16-patched` carries `113` upstream unfixed Debian CVEs with `0` fixable). `npm audit --omit=dev` `0` (BE+FE), Semgrep `5/5` rule tests & `131` rules / `946` targets **`0` findings**, `trivy-iac-config` `0`, `trivy-fs` `0`, CycloneDX SBOM generated, `gitleaks git` `0` leaks. |
| 8 | **`RELEASE_AND_CLOUD_BOUNDARIES`** | **HONESTLY SEPARATED** | Safe repository cleanup removed `19` superseded docs/PNGs + `3` empty dirs cleanly. Full classification (`DEMO READY` vs `PRODUCTION READY`) is maintained in [RELEASE_READINESS_REPORT.md](../09-testing/RELEASE_READINESS_REPORT.md). |

---

## Authoritative Reports Index
- [FINAL_ENGINEERING_REPORT.md](FINAL_ENGINEERING_REPORT.md) *(Master Engineering Summary)*
- [RELEASE_READINESS_REPORT.md](../09-testing/RELEASE_READINESS_REPORT.md) *(Truthful Release Readiness Classification & Honest Boundaries)*
- [KAFKA_MIGRATION_REPORT.md](../02-architecture/KAFKA_MIGRATION_REPORT.md) · [KAFKA_FAILURE_RECOVERY_REPORT.md](../02-architecture/KAFKA_FAILURE_RECOVERY_REPORT.md) · [EVENT_CATALOG.md](../02-architecture/EVENT_CATALOG.md) · [asyncapi-filmlab.yaml](../02-architecture/asyncapi-filmlab.yaml)
- [UI_UX_DESIGN_SYSTEM.md](../03-system-design/UI_UX_DESIGN_SYSTEM.md) · [ASSET_LICENSES.md](../../ASSET_LICENSES.md) · [IMAGE_PROVENANCE.json](../../frontend/src/assets/images/IMAGE_PROVENANCE.json)
- [FULL_BUSINESS_FLOW_TEST_REPORT.md](../09-testing/FULL_BUSINESS_FLOW_TEST_REPORT.md) · [PERFORMANCE_COMPARISON_REPORT.md](../09-testing/PERFORMANCE_COMPARISON_REPORT.md) · [BROWSER_TEST_REPORT.md](../09-testing/BROWSER_TEST_REPORT.md)
- [AI_VALIDATION_REPORT.md](../10-ai-research/AI_VALIDATION_REPORT.md) · [SECURITY_VALIDATION_REPORT.md](../08-security/SECURITY_VALIDATION_REPORT.md) · [SECURITY_TEST_REPORT.md](../08-security/SECURITY_TEST_REPORT.md)
- [PROJECT_TREE.txt](PROJECT_TREE.txt)
