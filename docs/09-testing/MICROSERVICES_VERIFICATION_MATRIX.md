# FilmLab — 13 Business Microservices + 1 API Gateway Verification Matrix

**Verification Date:** 2026-12-02
**Compose Project:** `film-lab` (`17/17` containers `Up (healthy)`)
**Rule Enforcement:** Strictly **13 Business Microservices (`3001`–`3013`) + 1 API Gateway (`3000`)**. API Gateway is never counted as service #14.

---

## End-to-End Verification Matrix

| ID | Service / Component | Port | Phase | Schema (`pg_pool_max=5`) | Apache Kafka (`kafkajs`) | Build | Jest | Live Health | Live Runtime / Flows | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| 00 | **API Gateway** | `3000` | Phase 1 | N/A (Stateless Proxy) | N/A | PASS | PASS | HEALTHY | PASS (`/health`, `/docs` 38 paths, RBAC, 429 burst `0` 5xx) | **VERIFIED** |
| 01 | **Profile Service** | `3001` | Phase 1 | `profiles` | No | PASS | PASS | HEALTHY | PASS (Auth profiles, 400 self-elev blocked) | **VERIFIED** |
| 02 | **Lab Service** | `3002` | Phase 1 | `labs` | No | PASS | PASS | HEALTHY | PASS (Public approved labs, services, 403 BFLA) | **VERIFIED** |
| 03 | **Order Service** | `3003` | Phase 1 | `orders` | Producer + Consumer (`filmlab.order.cg`) | PASS | PASS | HEALTHY | PASS (400 tamper, 201, 403 x-tenant, 200 confirm, outbox pending `0`, inbox `8`) | **VERIFIED** |
| 04 | **Workflow Service** | `3004` | Phase 1 | `workflows` | Consumer (`filmlab.workflow.cg`) + Producer | PASS | PASS | HEALTHY | PASS (Kafka-triggered 2 jobs, 8 stages -> Order `COMPLETED`, inbox `19`) | **VERIFIED** |
| 05 | **Media Service** | `3005` | Phase 2 | `media` | Producer | PASS | PASS | HEALTHY | PASS (Upload session, BOLA `403`; remote un-uploaded sign returns `502` / `BLOCKED_EXTERNAL_OBJECT_NOT_UPLOADED`) | **VERIFIED** |
| 06 | **Payment Service** | `3006` | Phase 2 | `payments` | Producer | PASS | PASS | HEALTHY | PASS (Sandbox intent, forged HMAC `401`, valid HMAC `201`) | **VERIFIED** |
| 07 | **Logistics Service** | `3007` | Phase 2 | `logistics` | Producer | PASS | PASS | HEALTHY | PASS (Pickup creation & milestone tracking) | **VERIFIED** |
| 08 | **Marketplace Service** | `3008` | Phase 2 | `marketplace` | No | PASS | PASS | HEALTHY | PASS (Sandbox gear listings, search, moderation) | **VERIFIED** |
| 09 | **Community Service** | `3009` | Phase 2 | `community` | Producer (`filmlab.ai.knowledge.events.v1`) | PASS | PASS | HEALTHY | PASS (Article creation, non-admin KB `403`, admin approve -> Kafka event) | **VERIFIED** |
| 10 | **Review Service** | `3010` | Phase 2 | `reviews` | Producer | PASS | PASS | HEALTHY | PASS (Review submission & rating summary) | **VERIFIED** |
| 11 | **AI Service (5 Modules)** | `3011` | Phase 2 | `ai` (`pgvector`) | Consumer (`filmlab.ai.cg`) + Producer | PASS | PASS | HEALTHY | PASS (Live Gemini RAG, Rec `4/4`, Search `1.0` synthetic, KG `16/25`, CV `403` no-consent; live Kafka KB ingest `2` events) | **VERIFIED** (`HEURISTIC` CV / `ONNX: NOT_EVALUATED`) |
| 12 | **Notification Service** | `3012` | Phase 2 | `notifications` | Consumer (`filmlab.notification.cg`) | PASS | PASS | HEALTHY | PASS (`87` deduplicated inbox notifications across live flows) | **VERIFIED** |
| 13 | **Platform Operations** | `3013` | Phase 2 | `platform_operations` | Planned DLQ store | PASS | PASS | HEALTHY | PASS (Disputes & admin governance summary) | **VERIFIED** |

---

## Infrastructure & Client Surfaces

| Component | Port / Artifact | Verification Result |
|---|---|---|
| **Web Frontend (`frontend/`)** | `5173` (Nginx `8080`, `12.82 MiB` RAM) | Vitest `52/52 PASS`, ESLint `0`, `tsc` `0`, `vite build` `PASS`, `audit-image-assets` `18/18 PASS` (`dHash >= 17`), Playwright `10/10 PASS` (`0px` overflow across `360–1920`) |
| **Mobile App (`mobile/`)** | `mobile/` (`HERO MOB-01` `79.9 KB` WebP) | `dart format` `0` changes, `flutter analyze` `0` issues, `flutter test` `4/4 PASS`; iOS `BLOCKED_ON_WINDOWS` |
| **PostgreSQL 16 + pgvector** | Internal `5432` (host port only in `infrastructure/compose/debug.yml`) | `13/13` isolated schemas, migration `008_vnext_kafka_and_idempotency.sql` applied, `49.94 MiB` steady RAM |
| **Apache Kafka `4.4.0` KRaft** | Internal `29092` (debug `127.0.0.1:9092` only in `debug.yml`) | `7` domain topics (`3` partitions each) + `7` `.dlq` topics (`1` partition), `4` active consumer groups, ordering/retry/DLQ/idempotency/restart recovery **PASS** (`413.3 MiB` steady RAM) |
