# Full Business Flow End-to-End Test Report (13 Microservices + Apache Kafka)

**Execution Timestamp:** `2026-12-02T04:14:36.660Z`
**Target Stack:** Live `film-lab` (`17/17` healthy containers: API Gateway `:3000`, Frontend `:5173`, `13` Business Microservices `:3001`–`:3013`, PostgreSQL 16 + `pgvector`, Apache Kafka `4.4.0` KRaft)
**Test Mode:** Isolated temporary `ALLOW_DEV_JWT_FALLBACK=true` test session strictly restored back to fail-closed `403` (`RESTORED_DEV_TOKEN_HTTP_CODE=403`) immediately inside PowerShell `try/finally`.
**Raw Evidence:** [live-runtime-report.json](../../testing/reports/docker/live-runtime-report.json) · [playwright-report.json](../../testing/reports/frontend/playwright-report.json)

---

## 1. End-to-End Business Flows Matrix (`7/7` Checks `PASS`)

| Flow / Check | Microservices & Kafka Exercised | Key Measured Assertions | Status |
|---|---|---|---|
| **Gateway & Discovery Surface** | `api-gateway` (`:3000`), `frontend` (`:5173`) | Gateway `/health` `200`, OpenAPI `/docs` (`38` documented paths), Frontend `/healthz` `200` | **PASS** |
| **Role JWT Provisioning** | `profile` (`:3001`), `api-gateway` | Signed JWTs verified for `CUSTOMER`, `STAFF` (Lab), `EXPERT` (Hanoi owner), and `ADMIN` | **PASS** |
| **Flow 1 — Lab Discovery** | `lab` (`:3002`) + Postgres `labs` | `2` approved labs (`Saigon Silver Darkroom`, `Hanoi Analog House`), `servicePriceVnd: 75000` | **PASS** |
| **Negative Security Controls** | `api-gateway`, `profile`, `lab`, `order` | Self-elevation `400`, Admin BFLA `403`, Client price-tamper `400` | **PASS** |
| **Flows 2 & 3 — 2-Roll Order -> Kafka -> Workflow -> Order `COMPLETED`** | `order` (`:3003`), `workflow` (`:3004`), `notification` (`:3012`), `kafka` | Order `FL-261202-7D03` created & confirmed; cross-tenant confirm blocked `403`; Kafka `filmlab.order.events.v1` triggered `2` film jobs; advanced `8` stages (`WAITING_FOR_FILM -> COMPLETED`); `workflow.completed.v1` closed order `COMPLETED`; `86` notifications stored | **PASS** |
| **Flows 4, 5 & 6 — Media, Payment HMAC, Logistics, Marketplace, Community, Review, AI, Platform Ops** | Services `3005`–`3013`, `kafka`, `postgres` | Media upload session & BOLA checks PASS (remote Supabase signed download reported honestly as `BLOCKED_EXTERNAL_OBJECT_NOT_UPLOADED` since no sample bytes uploaded remotely); Payment HMAC verified; Community guide approved -> published over Kafka -> indexed in `ai.knowledge_chunks` (`aiKafkaKbIngested: true`); Postgres outbox pending = `0` | **PASS** |
| **Gateway Smoke Performance** | `api-gateway` -> `lab` | `60` live requests, `0` errors (`0.00%`), `54 RPS`, `p50: 15.59 ms`, `p95: 40.04 ms`, `p99: 44.57 ms` | **PASS** |

---

## 2. Additional Unit, Integration, Browser & Mobile Verification

- **Backend Jest (`9/9` Suites, `43/43` Tests PASS):** `phase1-core-lifecycle`, `phase2-extended-services`, `security-hardening`, `db-least-privilege`, `v11-six-flows`, `domain-rules`, `v6-cloud-integration`, `v10-product-extensions`, `kafka-messaging` (re-verified post-final changes).
- **Frontend Vitest (`8/8` Suites, `55/55` Tests PASS):** `geo-utils` (`3`), `i18n-parity` (`19`), `hero-carousel` (`7`), `navigation-active` (`12`), `ui-bilingual-and-theme` (`3`), `auth-supabase` (`2`), `v9-product-and-i18n` (`4`), `v10-enterprise-product` (`5`).
- **Live Playwright Browser E2E (`10/10` Checks PASS):** Autoplay 5 Hero Slides (`5.5s` loop, Pause/Play, reduced-motion, 5 unique images, `14` verified homepage images with `0` broken), Light/Dark & VI/EN reload persistence, self-hosted **MapLibre GL JS + PMTiles** vector map (`41` HTTP `206` reads, `21` `.pbf` glyph responses, `0` external requests, Light & Dark HCMC/Hanoi, denied geo, missing-archive fallback) & Compare tabs, 5 AI Workspace modules, 5 RBAC route guards, fail-closed `403` probe, `0px` horizontal overflow across `1920`, `1280`, `1024`, `768`, `430`, `390`, `360` viewports, `0` console/page/5xx errors.
- **Flutter Mobile (`mobile/`):** `dart format --output=none --set-exit-if-changed lib test` (`0` changes), `flutter analyze` (`0` issues), `flutter test` (`4/4` tests PASS).
