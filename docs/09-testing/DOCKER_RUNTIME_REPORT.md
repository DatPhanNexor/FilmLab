# FilmLab — Docker Runtime, Operating Modes & Resilience Report

**Verification Date:** 2026-11-26
**Single Docker Desktop Compose Project:** `film-lab` (`17/17` containers `Up (healthy)`)
**Host Isolation Verification:** Pre-existing host projects (`sdnflowguard-netsec`, `minecraft-extensions`, `parking-tttn-dev`) verified untouched via `docker compose ls`.

---

## 1. Consolidated 4 Operating Modes

| Mode | Command | Containers | Purpose |
|---|---|---|---|
| **Mode 1: CORE** | `docker compose --project-directory . -p film-lab up -d --wait` | 8 (`frontend`, `api-gateway`, `profile`, `lab`, `order`, `workflow`, `postgres`, `rabbitmq`) | Phase 1 Core demo & low-RAM dev |
| **Mode 2: FULL (Default Demo)** | `docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml up -d --wait` | **17** (`13` business + `1` gateway + `1` frontend + `2` infra) | Complete 13-service local enterprise runtime |
| **Mode 3: DEBUG** | `docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/debug.yml up -d --wait` | 17 (+ `127.0.0.1` loopback bindings for `5432`, `5672`, `15672`) | Local DBeaver, Prisma Studio, RabbitMQ UI |
| **Mode 4: CLOUD HYBRID** | `docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml up -d --no-deps ...` | 16 (uses external Supabase Postgres + Supabase Auth + Gemini API; `PG_POOL_MAX=3`, `ALLOW_DEV_JWT_FALLBACK=false`) | Staging / Cloud Hybrid without local DB |

All 4 modes validated via `docker compose config -q` (exit code `0`).

---

## 2. Docker Optimization & Engineering Hardening Applied in V3

- **BuildKit Layer Deduplication (`infrastructure/docker/backend.Dockerfile`):** Moved `ARG SERVICE_NAME` below `npm ci` and `prisma:generate:core`, eliminating 14× duplicate package installations and cutting multi-service rebuild times dramatically.
- **Production Dependency Pruning:** Added `npm prune --omit=dev` in the builder stage, stripping **463 dev packages** from every backend image (`593 MB` per backend image; `49.2 MB` for unprivileged Nginx frontend; **0 production runtime CVEs**).
- **Logical Layer Labels & Log Rotation:** Added `com.filmlab.{layer,service-id,component,phase}` labels and `json-file` log rotation (`max-size: 10m`, `max-file: 3`) across all 17 services.
- **PostgreSQL Connection Pool Budgeting:** Added `PG_POOL_MAX` (`Math.max(1, Number(process.env.PG_POOL_MAX) || 5)`) across all 13 business services (`13 × 5 = 65 <= 100` local Postgres ceiling; `13 × 3 = 39` in Cloud Hybrid).
- **Internal-Only Infrastructure Ports:** Removed default host port bindings for Postgres (`5432`) and RabbitMQ (`5672`/`15672`) from base `docker-compose.yml`, confining them to `infrastructure/compose/debug.yml` (`127.0.0.1`). Updated `scripts/seed.ps1` to seed seamlessly inside `film-lab-postgres-1` when port `5432` is closed on host.
- **Prior Live Runtime Fixes Consolidated (from V2):** Added `backend/register-paths.js` for NestJS non-webpack dist resolution, anchored Prisma 7 client loading via `process.cwd()`, switched Web frontend to `nginxinc/nginx-unprivileged:1.27-alpine` with IPv4/IPv6 dual-stack `:8080`, aligned PostgreSQL enum casting (`003_align_prisma_enums.sql`), and forwarded `x-filmlab-signature` headers across Gateway webhook proxy.
- **Live Observability CLI:** Added `scripts/status.ps1` (live container health, CPU/RAM totals, explicit `13/13` Business Services, `14/14` App Processes, `17/17` Containers, Cloud status) and `scripts/check-config.ps1` (secret-safe redacted env audit).

---

## 3. Live Runtime Footprint (`scripts/status.ps1`)

- **Business Services:** `13/13` HEALTHY
- **Application Processes:** `14/14` HEALTHY (13 Business + 1 API Gateway)
- **Running Containers:** `17/17` HEALTHY
- **Steady-State Resource Usage:** `0.36%` total CPU, **`1,084.5 MiB` (`1.06 GiB`)** total RAM across all 17 containers (measured right after 30-VU burst stress test).

---

## 4. Database Backup/Restore Drill & RabbitMQ Fault Recovery

### PostgreSQL Backup & Restore (`testing/reports/database/backup-restore-report.json`)
- Executed `pg_dump --format=custom` (`64,973 bytes`) -> created isolated `filmlab_restore_test` -> `pg_restore` -> compared total row counts across all 13 schemas -> dropped ONLY `filmlab_restore_test`.
- **Result:** **`PASS` (`13/13` schemas matched with exact row-count parity)**:
  - `ai: 14`, `community: 1`, `labs: 11`, `logistics: 1`, `marketplace: 2`, `media: 2`, `notifications: 10`, `orders: 25`, `payments: 3`, `platform_operations: 1`, `profiles: 5`, `reviews: 1`, `workflows: 73`.

### RabbitMQ Fault Recovery (`testing/reports/messaging/rabbitmq-resilience-report.json`)
- **Hardening Fix Discovered & Applied:** Live restart testing caught that `RabbitMqEventBus` did not automatically reconnect consumers after broker restart and `rabbitmq-diagnostics ping` succeeded slightly before AMQP `:5672` opened. Fixed `backend/libs/messaging/src/index.ts` with exponential-backoff auto-reconnect + consumer re-attachment, and hardened RabbitMQ healthcheck to `rabbitmq-diagnostics -q check_port_connectivity`.
- **Re-Verified Result:** **`PASS`**:
  - `4` durable work queues + `4` durable `.dlq` dead-letter queues verified.
  - Malformed non-JSON AMQP payload routed cleanly to `workflow.order-confirmed.q.dlq` without crashing consumers.
  - Restarted ONLY `film-lab-rabbitmq-1`: consumers automatically reconnected in **`13,871 ms`**, and a fresh post-restart `order.confirmed.v1` event delivered end-to-end creating a live film workflow job (`ac385795-d39c-42ff-aaa4-ee560e6e44c5`), while duplicate confirm returned `409 Conflict`.
