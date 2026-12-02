# REQUIREMENTS TRACEABILITY MATRIX (RTM) — FILMLAB

**Version:** 1.1
**Last Updated:** 2026-11-26
**Legend:** `PASS` | `FAIL` | `NOT_RUN` | `BLOCKED` | `PLANNED` | `NOT_EVALUATED`

---

## 1. Phase 1 — Core Business Requirements (4 Microservices + API Gateway)

| Req ID | Domain | Requirement Summary | Implementing Service(s) | Verification | Status |
|---|---|---|---|---|---|
| REQ-P1-01 | Architecture | 1 API Gateway (`3000`) + 4 independent Core NestJS apps (`3001`–`3004`) | `api-gateway`, `profile`, `lab`, `order`, `workflow` | `npm run build:core` + 5-service HTTP boot E2E | **PASS** |
| REQ-P1-02 | Auth & Profile | Supabase Auth JWT verification (`jose`), default `CUSTOMER` role, blocked self-elevation, Admin role governance + audit log | `api-gateway`, `profile`, `libs/auth` | Jest E2E + negative tests (`400`/`401`/`403`) | **PASS** (offline JWT); Live Supabase Auth: **BLOCKED** (missing credentials) |
| REQ-P1-03 | Lab Discovery | Public discovery of **APPROVED** labs only; filters for city, name, `35mm`/`120`, `C-41`/`B&W`/`ECN-2`/`E-6`, pickup, comparison | `lab`, `frontend/` | Jest E2E + React Web UI | **PASS** |
| REQ-P1-04 | Lab Management | Lab creation (`PENDING_APPROVAL`), owner update, staff assignment, integer VND service pricing, Admin approval | `lab` | Jest E2E + cross-tenant tests | **PASS** |
| REQ-P1-05 | Order Booking | Multi-roll booking; server-side price validation from Lab Service; immutable `unitPriceVnd` & `serviceNameSnapshot`; `Idempotency-Key` | `order`, `lab` | Jest Unit + E2E + tampered-price `400` test | **PASS** |
| REQ-P1-06 | Order State Machine | `PENDING -> CONFIRMED/REJECTED/CANCELLED`, `CONFIRMED -> COMPLETED`; duplicate confirm blocked (`409`); `order_history` | `order` | Jest Unit + E2E | **PASS** |
| REQ-P1-07 | Eventing & Outbox/Inbox | Apache Kafka `4.4.0` KRaft (`kafkajs`) 7 domain topics × 3 partitions + Outbox + Inbox deduplication + `.dlq` + consumer rebalance recovery | `order`, `workflow`, `libs/messaging`, `kafka` | Jest (`kafka-messaging.spec.ts`) + live Kafka fault-injection & restart recovery drill (**PASS**) | **PASS** |
| REQ-P1-08 | Film Workflow | 1 `film_job` per roll on `order.confirmed.v1`; strict 8-stage state machine; `job_history`; emits `workflow.completed.v1` -> completes order | `workflow` | Jest Unit + Full 2-roll E2E + live Newman/Docker | **PASS** |
| REQ-P1-09 | Design System | Imported Al Jazeera `DESIGN.md` (`getdesign@0.6.26`) -> `ALJAZEERA_REFERENCE.md`; FilmLab Water & Metal `DESIGN.md`, tokens, original SVG logo | `frontend/src/theme` | Vite build + token architecture + Playwright | **PASS** |
| REQ-P1-10 | Bilingual VI\|EN | Instant `[ VI \| EN ]` header switch without reload or form state loss; 8 `react-i18next` namespaces; `Intl` formatting | `frontend/src/i18n` | Vitest 9 key-parity tests + live Playwright reload persistence | **PASS** |
| REQ-P1-11 | Theme 3-Mode | Segmented `[ ☀ \| ☾ \| ◐ ]` Light / Dark / System switcher, `localStorage`, `prefers-color-scheme`, zero-FOUC script | `frontend/src/theme` | Vitest DOM + live Playwright reload persistence | **PASS** |
| REQ-P1-12 | Role Portals (P1) | Public, Customer, Film Lab (Kanban + Recharts), Admin (Approval + RBAC) | `frontend/` | Vite build + Vitest + live Playwright E2E (`9/9`) | **PASS** |
| REQ-P1-13 | API & Postman | Swagger `/docs`, RFC 9457 error filter, Postman Core/Full/Security collections | `api-gateway`, `testing/postman` | Live Newman (`47/47` reqs, `68/68` assertions) | **PASS** |
| REQ-P1-14 | DevOps & Scripts | Multi-stage Dockerfiles, `docker-compose.yml` + `infrastructure/compose/*`, PowerShell scripts (`scripts/*.ps1`), GitHub Actions CI | `infrastructure/`, `scripts/`, `.github/` | 4 Compose modes validated + `17/17` live containers HEALTHY | **PASS** |

---

## 2. Phase 2 — Extended Platform, AI Research & Mobile

| Req ID | Domain | Implementing Service(s) | Status |
|---|---|---|---|
| REQ-P2-01 | Media & Private Digital Film Archive | `media` (`3005`) | **PASS** (File size, private ownership BOLA `403`, signed URLs) |
| REQ-P2-02 | Notifications (Event-driven) | `notification` (`3012`) | **PASS** (Consumes `order.confirmed.v1`, `workflow.completed.v1`) |
| REQ-P2-03 | Reviews | `review` (`3010`) | **PASS** (Build + duplicate prevention + `review.created.v1`) |
| REQ-P2-04 | Logistics (Pickup & Delivery) | `logistics` (`3007`) | **PASS** (Build + shipment progression + event emission) |
| REQ-P2-05 | Payments (Sandbox HMAC Webhooks) | `payment` (`3006`) | **PASS** (Forged HMAC `401`, idempotent settlement, integer fee) |
| REQ-P2-06 | Marketplace | `marketplace` (`3008`) | **PASS** (Build + listings, search, reporting, admin moderation) |
| REQ-P2-07 | Community & KB Gate | `community` (`3009`) | **PASS** (Admin-only KB approval gate -> `community.knowledge-published.v1`) |
| REQ-P2-08 | AI — RAG Assistant | `ai` (`3011`) | **PASS** (Grounded fallback + prompt-injection defense); Live Gemini: **BLOCKED** (no key) |
| REQ-P2-09 | AI — Recommendation Engine | `ai` (`3011`) | **PASS** (Hard-constraint filter + 4 baselines); Offline benchmark: **NOT_EVALUATED** |
| REQ-P2-10 | AI — Semantic Search | `ai` (`3011`) | **PASS** (Hybrid filter/ranking code); Benchmark: **NOT_EVALUATED** |
| REQ-P2-11 | AI — Knowledge Graph | `ai` (`3011`) | **PASS** (Entity-relation neighbor queries verified) |
| REQ-P2-12 | AI — Scan Quality CV | `ai` (`3011`) | **PASS** (Privacy `aiConsent` gate `403` + heuristic metrics); ONNX DL model: **NOT_EVALUATED** |
| REQ-P2-13 | Platform Operations | `platform-operations` (`3013`) | **PASS** (Disputes + admin resolution guard `403`) |
| REQ-P2-14 | Flutter Mobile App | `mobile/` | **PASS** (`flutter analyze`: 0 issues, `flutter test`: 1/1 PASS, Android debug APK built; iOS `BLOCKED_ON_WINDOWS`) |
| REQ-P2-15 | Performance Testing (`k6`) | `testing/performance/` | **PASS** (`baseline-load-test.js` `0%` err, `p95=14.92ms` + `full-load-test.js` 30-VU burst `0` 5xx) |
