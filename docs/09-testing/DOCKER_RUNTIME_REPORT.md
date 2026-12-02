# FilmLab — Docker Runtime, Operating Modes & Resilience Report

**Verification Date:** 2026-12-02
**Single Docker Desktop Compose Project:** `film-lab` (`17/17` containers `Up (healthy)`)
**Host Isolation Verification:** Pre-existing host projects preserved untouched; persistent PostgreSQL volume `film-lab_filmlab_pgdata` preserved with zero data loss across Apache Kafka migration and container rebuilds.

---

## 1. Consolidated 4 Operating Modes

| Mode | Command | Containers | Purpose |
|---|---|---|---|
| **Mode 1: CORE** | `docker compose --project-directory . -p film-lab up -d --wait` | 8 (`frontend`, `api-gateway`, `profile`, `lab`, `order`, `workflow`, `postgres`, `kafka`) | Phase 1 Core demo & low-RAM dev |
| **Mode 2: FULL (Default Demo)** | `docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml up -d --wait` | **17** (`13` business + `1` gateway + `1` frontend + `2` infra) | Complete 13-service local enterprise runtime |
| **Mode 3: DEBUG** | `docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/debug.yml up -d --wait` | 17 (+ `127.0.0.1` loopback bindings for Postgres `5432` & Kafka `9092`) | Local DBeaver, Prisma Studio, Kafka CLI debugging |
| **Mode 4: CLOUD HYBRID** | `docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml up -d --no-deps ...` | 16 (uses external Supabase Postgres + Supabase Auth + Gemini API; `PG_POOL_MAX=3`, `ALLOW_DEV_JWT_FALLBACK=false`) | Staging / Cloud Hybrid without local DB |

All `4` Compose configurations pass `docker compose config --quiet` (`EXIT 0`).

---

## 2. Container Hardening Summary

- **Apache Kafka KRaft (`infrastructure/docker/kafka.Dockerfile`):** Non-root `USER appuser` (`uid=1000`), `read_only: true` + tmpfs/volume separation, `cap_drop: [ALL]`, `no-new-privileges:true`, `apk update && apk upgrade --no-cache`, and SHA-256-verified upgrades of `lz4-java` (`1.11.4`) and `snappy-java` (`1.1.10.9`) replacing upstream vulnerable compression JARs.
- **14 Backend Containers (`infrastructure/docker/backend.Dockerfile`):** Non-root `USER filmlab`, `read_only: true`, `noexec,nosuid` `/tmp` tmpfs, `cap_drop: [ALL]`, `apk update && apk upgrade --no-cache` (`libcrypto3`/`libssl3 3.5.10-r0`), pruned dev dependencies, stripped `npm`/`corepack`/`yarn`.
- **Web Frontend (`infrastructure/docker/web.Dockerfile`):** `alpine:3.23` Nginx (`USER nginx`), strict CSP/COOP/CORP/COEP headers, `12.82 MiB` steady RAM.
- **PostgreSQL 16 + `pgvector` (`infrastructure/docker/postgres.Dockerfile`):** Rebuilt `gosu`, non-root `USER postgres`, `13` least-privilege `svc_<schema>` runtime roles (`005` & `008` migrations).

---

## 3. Live Runtime Footprint (`docker stats`)

- **Business Services:** `13/13` HEALTHY
- **Application Processes:** `14/14` HEALTHY (13 Business + 1 API Gateway)
- **Running Containers:** `17/17` HEALTHY
- **Steady-State Resource Usage:** **`1,200.5 MiB` (`1.17 GiB`)** total RAM across all `17` containers (`50–55 MiB` per NestJS app, `12.82 MiB` Web Nginx, `49.94 MiB` PostgreSQL, `413.3 MiB` Apache Kafka KRaft).

---

## 4. Apache Kafka Fault Recovery (`testing/reports/messaging/kafka-resilience-report.json`)

- **Topics & Groups Verified:** `7` domain topics (`3` partitions each) + `7` `.dlq` dead-letter topics (`1` partition each); `4` consumer groups (`filmlab.order.cg`, `filmlab.workflow.cg`, `filmlab.notification.cg`, `filmlab.ai.cg`).
- **Partition Key Ordering, Retry, DLQ Redaction & Idempotency:** Strict `orderId` partition ordering (`[1,2,3,4,5]` on `1` partition), `3` transient retry attempts before sanitized `.dlq` publish (`dlqScrubbedSecrets: true`), duplicate suppression (`dupSideEffects: 1`).
- **Broker Restart Recovery:** Hard `docker restart film-lab-kafka-1` completed broker restart + consumer group rebalance in `46.09 s` – `54.20 s`, followed by passing post-restart produce/consume round-trip (`postRestartRoundTrip: true`).
