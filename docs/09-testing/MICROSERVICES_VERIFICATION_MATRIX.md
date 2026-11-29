# FilmLab — 13 Business Microservices + 1 API Gateway Verification Matrix

**Verification Date:** 2026-11-26
**Compose Project:** `film-lab` (`17/17` containers `Up (healthy)`)
**Rule Enforcement:** Strictly **13 Business Microservices (`3001`–`3013`) + 1 API Gateway (`3000`)**. API Gateway is never counted as service #14.

---

## End-to-End Verification Matrix

| ID | Service / Component | Port | Phase | Layer | Schema (`pg_pool_max=5`) | RabbitMQ | Build | Unit/E2E Jest | Live Docker Health | Live Newman Contract | DB Backup/Restore Parity | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 00 | **API Gateway** | `3000` | Phase 1 | Application | N/A (Stateless Proxy) | N/A | PASS | PASS | HEALTHY | PASS (`3/3` health/docs + proxy all 13) | N/A | **VERIFIED** |
| 01 | **Profile Service** | `3001` | Phase 1 | Core Business | `profiles` | No | PASS | PASS | HEALTHY | PASS (401/201/200/400 self-elev) | PASS (`5/5` rows) | **VERIFIED** |
| 02 | **Lab Service** | `3002` | Phase 1 | Core Business | `labs` | No | PASS | PASS | HEALTHY | PASS (public approved, services, 403 BFLA) | PASS (`11/11` rows) | **VERIFIED** |
| 03 | **Order Service** | `3003` | Phase 1 | Core Business | `orders` | Publisher + Consumer (`order.workflow-completed.q`) | PASS | PASS | HEALTHY | PASS (400 tamper, 201, 403 x-tenant, 200 confirm, 409 dup) | PASS (`25/25` rows) | **VERIFIED** |
| 04 | **Workflow Service** | `3004` | Phase 1 | Core Business | `workflows` | Consumer (`workflow.order-confirmed.q`) + Publisher | PASS | PASS | HEALTHY | PASS (async jobs, 409 illegal skip, 200 stage) | PASS (`73/73` rows) | **VERIFIED** |
| 05 | **Media Service** | `3005` | Phase 2 | Extended Business | `media` | Publisher | PASS | PASS | HEALTHY | PASS (201 scan, 200 signed-url, 403 BOLA) | PASS (`2/2` rows) | **VERIFIED** |
| 06 | **Payment Service** | `3006` | Phase 2 | Extended Business | `payments` | Publisher | PASS | PASS | HEALTHY | PASS (201 intent, 401 forged HMAC, 201 valid HMAC) | PASS (`3/3` rows) | **VERIFIED** |
| 07 | **Logistics Service** | `3007` | Phase 2 | Extended Business | `logistics` | Publisher | PASS | PASS | HEALTHY | PASS (201 create, 200 list) | PASS (`1/1` rows) | **VERIFIED** |
| 08 | **Marketplace Service** | `3008` | Phase 2 | Extended Business | `marketplace` | No | PASS | PASS | HEALTHY | PASS (201 create, 200 public list) | PASS (`2/2` rows) | **VERIFIED** |
| 09 | **Community Service** | `3009` | Phase 2 | Extended Business | `community` | Publisher | PASS | PASS | HEALTHY | PASS (201 article, 403 non-admin KB, 200 KB approve) | PASS (`1/1` rows) | **VERIFIED** |
| 10 | **Review Service** | `3010` | Phase 2 | Extended Business | `reviews` | Publisher | PASS | PASS | HEALTHY | PASS (201 create, 200 summary) | PASS (`1/1` rows) | **VERIFIED** |
| 11 | **AI Service (5 Modules)** | `3011` | Phase 2 | Intelligence & Platform | `ai` | No | PASS | PASS | HEALTHY | PASS (RAG, Semantic, KG PG, Rec, 403 CV no-consent, 201 CV consent) | PASS (`14/14` rows) | **VERIFIED (Local Fallback; Gemini Cloud `BLOCKED`)** |
| 12 | **Notification Service** | `3012` | Phase 2 | Intelligence & Platform | `notifications` | Consumers (`notification.order-confirmed.q`, `notification.workflow-completed.q`) | PASS | PASS | HEALTHY | PASS (200 event-driven inbox) | PASS (`10/10` rows) | **VERIFIED** |
| 13 | **Platform Operations** | `3013` | Phase 2 | Intelligence & Platform | `platform_operations` | No | PASS | PASS | HEALTHY | PASS (201 dispute, 200 resolve, 200 summary) | PASS (`1/1` rows) | **VERIFIED** |

---

## Infrastructure & Client Surfaces

| Component | Port / Artifact | Verification Result |
|---|---|---|
| **Web Frontend (`frontend/`)** | `5173` (Nginx `8080`, `49.2 MB` image) | Vitest `12/12 PASS`, ESLint `0` issues, Vite build `PASS`, Playwright live browser `9/9 PASS` |
| **Mobile App (`mobile/`)** | `mobile/build/app/outputs/flutter-apk/app-debug.apk` (`143.87 MB`) | `flutter analyze` `0` issues, `flutter test` `1/1 PASS`, Android debug APK `PASS`; iOS `BLOCKED_ON_WINDOWS` |
| **PostgreSQL 16 + pgvector** | Internal `5432` (host port only in `infrastructure/compose/debug.yml`) | `13/13` schemas isolated, `pg_dump`/`pg_restore` drill `13/13` exact row parity |
| **RabbitMQ 3.13 Management** | Internal `5672`/`15672` (host ports only in `infrastructure/compose/debug.yml`) | `4` durable work queues + `4` durable `.dlq` queues, DLQ routing `PASS`, broker restart auto-reconnect in `13.87s` `PASS` |
