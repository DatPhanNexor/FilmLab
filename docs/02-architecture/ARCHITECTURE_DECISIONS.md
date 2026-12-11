# ARCHITECTURE DECISION RECORDS (ADR) — FILMLAB

Every significant architectural, technology, security, and standardization decision is recorded here.

---

## ADR-001: Official 13 Business Microservices + 1 API Gateway Topology
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Legacy documentation variants sometimes counted API Gateway as a 14th service or split Auth, Scan, Archive, Search, and Analytics into separate services.
- **Decision:** Lock strictly to **13 independent business Microservices** (`3001`–`3013`) plus **1 API Gateway** (`3000`). Consolidate Auth (Supabase + Profile), Scan/Archive (Media), Search (Domain FTS + AI Semantic), Analytics/Admin (Platform Operations), and Delivery (Logistics).
- **Consequences:** Clear DDD bounded contexts, controlled operational footprint, and full alignment with both Capstone Phase 1 (4 core services) and Phase 2 (13 services).

---

## ADR-002: NestJS Monorepo with Independent Deployable Applications
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Deploying 13 repositories prematurely adds heavy boilerplate, whereas putting 13 modules inside one NestJS app violates microservice independence.
- **Decision:** Use a single NestJS Monorepo (`backend/`) where each service in `backend/apps/<name>` has its own `main.ts`, `app.module.ts`, `Dockerfile`, Prisma schema, and port. Shared code in `backend/libs/*` is strictly technical infrastructure and event/API contracts — **never** shared business logic.
- **Consequences:** Each service builds, starts, tests, and scales independently while keeping developer onboarding simple.

---

## ADR-003: Prisma 7.10.1 Stable + PostgreSQL Schema-per-Service Isolation
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Registry inspection on 2026-11-26 showed `prisma@latest` is `8.0.0-rc.36` (release candidate) while stable `@prisma/client` and `@prisma/adapter-pg` are `7.10.1`. Single PostgreSQL instance saves infrastructure cost during startup/capstone phases.
- **Decision:** Pin `prisma`, `@prisma/client`, and `@prisma/adapter-pg` to **`7.10.1`** with `pg` (`8.23.1`). Isolate each microservice into its own PostgreSQL schema (`profiles`, `labs`, `orders`, `workflows`, etc.) with its own Prisma schema (`backend/prisma/<schema>/schema.prisma`) and generated Prisma Client. Zero cross-schema foreign keys or direct table reads across services.
- **Consequences:** Logical database-per-service ownership today; trivial split to physical instances later when scaling demands it.

---

## ADR-004: Integer Minor Currency Units (VND) & Authoritative Price Snapshots
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Floating-point arithmetic causes rounding bugs in financial calculations, and trusting client-submitted prices enables price-tampering attacks.
- **Decision:** Represent all monetary amounts as integer minor units (`priceVnd` / `unitPrice` / `totalAmount` as `Int` or `BigInt`). Order Service must always query Lab Service over internal REST to validate active services and fetch authoritative prices, storing `unit_price_snapshot` and `service_name_snapshot` on `orders.order_items`.
- **Consequences:** Immune to client price tampering and immune to historical order distortion when Labs update prices.

---

## ADR-005: Transactional Outbox + RabbitMQ Topic Exchange + Idempotent Inbox
- **Date:** 2026-11-26
- **Status:** Superseded by ADR-012 & ADR-013 (Apache Kafka KRaft Cutover)
- **Context:** RabbitMQ provides at-least-once delivery, not exactly-once. Dual-writing DB and RabbitMQ risks lost or phantom events on crash.
- **Decision:** Write domain events (`order.confirmed.v1`, `workflow.completed.v1`, etc.) to a service-local `outbox_events` table in the same database transaction as the state change. An Outbox Relay publishes to RabbitMQ topic exchange `filmlab.events` with publisher confirms and persistent messages. Consumers record `event_id` in `processed_events` (Inbox) inside the same transaction before issuing manual `ack`, with bounded retries and Dead Letter Queues (`*.dlq`).
- **Consequences:** Crash-safe, idempotent eventual consistency without fragile 2PC distributed transactions.

---

## ADR-006: Defense-in-Depth Authentication & Internal Trust Boundary
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Relying solely on API Gateway auth or assuming Prisma bypasses/enforces Supabase RLS creates privilege escalation risks.
- **Decision:** Validate Supabase JWT (JWKS / HS256 with issuer/audience/exp verification) at API Gateway AND validate either the JWT or an HMAC-signed internal gateway assertion (`x-internal-service-token` + `x-actor-*`) inside every microservice. Every endpoint enforces RBAC, resource ownership, and Lab tenant membership in backend code.
- **Consequences:** Protects against BOLA, BFLA, direct internal port access, and Prisma-bypasses-RLS pitfalls.

---

## ADR-007: FilmLab Water & Metal Design System Derived from Al Jazeera Editorial Grid
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Directive requires importing Al Jazeera's `DESIGN.md` via `getdesign@latest add aljazeera`, archiving it, and building an original FilmLab brand in Light (Water & Metal / Kim–Thủy) and Dark modes with WCAG 2.2 AA compliance.
- **Decision:** Archived `getdesign@0.6.26` output at `docs/05-ui-ux/ALJAZEERA_REFERENCE.md`. Adopted Al Jazeera's flat hairline-ruled editorial grids, tight Roboto typographic scale, compact pill actions, section-eyebrow bar lockup, and vertical timeline rail. Replaced all orange/amber/gold brand colors with FilmLab's Royal Blue (`#0052CC`), Cobalt (`#2563EB`), Deep Navy (`#0F172A`), Sky/Cyan accents (`#0EA5E9`, `#06B6D4`), Porcelain/Ice surfaces, and Slate-dark surfaces (`#0B1120`, `#1E293B`), adding accessible muted text tokens (`#475569` on light, `#94A3B8` on dark) where `#94A3B8` on white fails AA contrast.
- **Consequences:** Editorial photography aesthetic with unmistakable original FilmLab identity and full Light/Dark/System support.

---

## ADR-008: Lightweight Local-First Observability & Offline Testability
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Running ELK/Kubernetes/Kafka locally exhausts developer RAM. Moreover, Docker Desktop and Supabase credentials may be absent during offline development or CI unit stages.
- **Decision:** Default to structured JSON logging (`pino` / JSON logger with redaction), correlation IDs, `/health` + `/ready` endpoints, and Docker Compose profiles (`core`, `full`, `monitoring`). Keep repositories and event bus behind clean NestJS DI tokens so real Prisma/RabbitMQ adapters run in production/Docker while explicitly labeled in-memory adapters power deterministic offline automated unit/integration/E2E tests.
- **Consequences:** Fast local development, repeatable CI testing, and honest separation between offline test execution and live infrastructure verification.

---

## ADR-009: NestJS 11 LTS vs 12 Compatibility Pinning
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Registry returned `@nestjs/core@12.6.3` with `@nestjs/swagger@12.1.3` and `@nestjs/config@12.1.1`. All official NestJS 12 packages are released in lockstep and support Node.js 24 LTS.
- **Decision:** Use locked `@nestjs/*` v12 packages with Express adapter (`@nestjs/platform-express`), `class-validator`, `class-transformer`, and verify full build + Jest + Supertest compatibility immediately during scaffolding.
- **Consequences:** Modern LTS runtime alignment with zero deprecated Express 4 / Node 18 workarounds.

---

## ADR-010: Root-Level Separation of `frontend/` & `mobile/` and Consolidated Docker Project `film-lab`
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Nesting `frontend/web/` and `frontend/mobile/` complicated CI path filters, VS Code tooling, and Flutter Android builds. Furthermore, hardcoded `container_name` values hindered horizontal scaling and Compose files lacked a unified project name.
- **Decision:** Relocated Flutter to root `mobile/` and promoted ReactJS Web to root `frontend/`. Standardized `name: film-lab` across `docker-compose.yml` (Core) and `docker-compose.full.yml` (Full 13-microservice extension), removed hardcoded `container_name`, routed container-to-container calls strictly via Docker DNS (`http://profile:3001`, `rabbitmq:5672`, `postgres:5432`), and isolated host ports via `.env`.
- **Consequences:** Single clean `film-lab` group in Docker Desktop isolated from other host projects, independent React & Flutter workflows, and zero path ambiguity.

---

## ADR-011: PostgreSQL Persistence Across All 13 Schemas & Zero-Dependency Runtime Alias Loader
- **Date:** 2026-11-26
- **Status:** Accepted
- **Context:** Phase 2 services initially used in-memory maps, and NestJS non-webpack monorepo builds output to `dist/apps/<svc>/apps/<svc>/src/main.js` requiring runtime resolution for `@filmlab/*` aliases and `process.cwd()`-anchored Prisma client loading.
- **Decision:** Implemented real parameterized `pg.Pool` PostgreSQL persistence across all 9 Phase 2 services (backed by `002_init_phase2_schemas.sql` alongside the 4 Prisma 7 core services) with real `SELECT 1` health checks. Added a 12-line zero-dependency `backend/register-paths.js` preload hook and `path.resolve(process.cwd(), ...)` Prisma loader.
- **Consequences:** All 13 business services persist durably to PostgreSQL in Docker/production while retaining deterministic in-memory unit/E2E testability (`PERSISTENCE_MODE=memory`).

---

## ADR-012: Migration from RabbitMQ AMQP to Apache Kafka KRaft Event Backbone
- **Date:** 2026-12-02
- **Status:** Accepted
- **Context:** FilmLab previously ran RabbitMQ `3.13` (`amqplib`) with `filmlab.events` topic exchange and queue-level retries. To establish partitioned replayable ordered streaming (`orderId` key ordering across all stages/jobs), unify domain topic partitioning (`7` domain topics x `3` partitions + paired `.dlq` topics), remove Erlang/Mnesia broker footprint in favor of official Apache Kafka `4.4.0` KRaft (no ZooKeeper), and close the missing live broker subscription gap on `ai` service (`ai.community-kb-indexer`), a full migration behind `@filmlab/messaging`'s `EventBusPort` abstraction was required without altering business domain semantics or violating the 13-microservice architecture.
- **Decision:** Replace `RabbitMqEventBus` with `KafkaEventBus` powered by `kafkajs@2.2.4` inside `@filmlab/messaging` while retaining `InMemoryEventBus` strictly for offline unit/E2E tests (`MESSAGING_MODE=memory`). Deploy `apache/kafka:4.4.0` in Alpine KRaft mode (`infrastructure/docker/kafka.Dockerfile`), non-root `uid=1000(appuser)`, internal listener `kafka:29092` (and loopback `127.0.0.1:9092` only in `debug.yml`). Enforce explicit topic creation (`allowAutoTopicCreation: false`), idempotent producer (`acks: -1` + `DefaultPartitioner`), single per-service consumer groups (`filmlab.<service>.cg`) with `autoCommit: false`, manual post-commit offset commits, `3`-attempt bounded backoff with `heartbeat()`, secret-redacted `<topic>.dlq` dead-letter routing, additive schema `ai.processed_events` & `platform_operations.kafka_dlq_events` + partial pending outbox indexes (`008_vnext_kafka_and_idempotency.sql`), and remove `amqplib` / `@types/amqplib` + RabbitMQ manifests completely.
- **Consequences:** Partition-level per-`orderId` strict event ordering, replayable compacted/retained streams, live Kafka Community->AI RAG indexing verified end-to-end, `0` AMQP runtime dependencies, `~400.6 MiB` broker memory footprint within a `~1.26 GiB` 17-container stack, and zero breaking API changes for frontend/mobile clients. Note that in single-node KRaft local Docker, replication factor is `1` and multi-broker HA (`RF >= 3`, `min.insync.replicas = 2`) belongs to staging/production cluster deployment.

---

## ADR-013: Capstone Roadmap Alignment — Apache Kafka KRaft Standards & End-to-End Health/Gateway Parity
- **Date:** 2026-12-11
- **Status:** Accepted
- **Context:** The original Capstone proposal and 2-stage roadmap referenced RabbitMQ as the asynchronous broker and deferred extended Phase 2 broker readiness checks. Following `008_vnext_kafka_and_idempotency.sql` and ADR-012, the runtime stack executes Apache Kafka `4.4.0` KRaft cleanly (`PLAINTEXT://kafka:9092` internal, `127.0.0.1:9094` debug external) without ZooKeeper or AMQP leftovers.
- **Decision:** Standardize Capstone architectural documentation and microservice wiring on Apache Kafka:
  - **KRaft & Topics:** 7 explicit domain topics (`filmlab.{order,workflow,media,payment,logistics,review,ai.knowledge}.events.v1`, 3 partitions each, `allowAutoTopicCreation: false`) keyed by `orderId` / `targetId` / entity ID (`acks: -1` idempotent producer).
  - **Consumer Groups & DLQ:** Service-isolated groups (`filmlab.<service>.cg`) with `autoCommit: false`, 3-attempt exponential backoff + `heartbeat()`, manual post-commit offset commit, and PII-redacted `<topic>.dlq` dead-letter routing tracked in `platform_operations.kafka_dlq_events`.
  - **DB Idempotency & Probes:** Atomic outbox + inbox deduplication (`orders`/`workflows` `processed_events`, `notifications.processed_events`, `ai.processed_events`) via `008_vnext_kafka_and_idempotency.sql`; all 9 Kafka-connected microservices expose live `messaging` checks on `/health` & `/ready`, and API Gateway exposes `/health/full` across all 13 services alongside explicit non-public protection for `/api/v1/labs/:id/staff`.
- **Consequences:** 100% alignment between Capstone proposal, Docker Compose runtime (`kafka:9092`), PostgreSQL schema migrations (`008`), and NestJS health/security contracts.
