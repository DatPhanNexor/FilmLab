# Apache Kafka Migration Report — FilmLab Event Backbone

**Migration Date:** 2026-12-02
**Architect & Systems Scope:** Complete replacement of legacy RabbitMQ `3.13` (`amqplib`) with **Apache Kafka `4.4.0` (KRaft mode)** via `kafkajs@2.2.4` behind `@filmlab/messaging` without breaking the 13-microservice topology (`3001`–`3013` + API Gateway `3000`) or losing PostgreSQL data.

---

## 1. Executive Migration Summary

1. **Zero Business-Logic Coupling:** All messaging transitions were encapsulated behind `EventBusPort` / `createServiceEventBus` in [backend/libs/messaging/src/index.ts](../../backend/libs/messaging/src/index.ts) and typed contracts in [backend/libs/contracts/src/index.ts](../../backend/libs/contracts/src/index.ts). `InMemoryEventBus` remains strictly for unit tests (`MESSAGING_MODE=memory`).
2. **Legacy Broker Fully Decommissioned:**
   - Removed `amqplib` and `@types/amqplib` from [backend/package.json](../../backend/package.json) & `package-lock.json`.
   - Removed `infrastructure/docker/rabbitmq.Dockerfile` and replaced with hardened Alpine `apache/kafka:4.4.0` KRaft image ([infrastructure/docker/kafka.Dockerfile](../../infrastructure/docker/kafka.Dockerfile), non-root `appuser`, zero ZooKeeper).
   - Replaced `testing/scripts/verify-rabbitmq-resilience.mjs` with [testing/scripts/verify-kafka-resilience.mjs](../../testing/scripts/verify-kafka-resilience.mjs).
3. **Resolved Baseline AI Ingestion Gap:** During migration audit, `ai` service lacked broker env vars in `infrastructure/compose/full.yml`. Wired `MESSAGING_MODE` & `KAFKA_BROKERS` to all Compose services and added durable `ai.processed_events` inbox table in [008_vnext_kafka_and_idempotency.sql](../../backend/database/migrations/008_vnext_kafka_and_idempotency.sql), enabling live async ingestion of Admin-approved community articles (`community.knowledge-published.v1` -> `filmlab.ai.knowledge.events.v1` -> `filmlab.ai.cg`).

---

## 2. Broker, Topic & Consumer Topology Mapping

| Component | Legacy (RabbitMQ 3.13) | Target (Apache Kafka 4.4.0 KRaft) |
|---|---|---|
| **Broker Image** | `rabbitmq:3.13-management-alpine` | `apache/kafka:4.4.0` (Alpine KRaft, zero ZooKeeper) |
| **Client Library** | `amqplib@0.10.x` | `kafkajs@2.2.4` |
| **Container Identity** | `film-lab-rabbitmq-1` (`5672` / `15672`) | `film-lab-kafka-1` (`29092` internal, `9092` debug loopback only) |
| **Routing Model** | 1 Topic Exchange (`filmlab.events`) + per-queue DLX bindings | **7 Domain Topics (`3` partitions each)** + **7 `.dlq` Topics (`1` partition)** = **14 app topics** |
| **Key Ordering** | FIFO per queue (not partition-sharded) | Key-hashed partition affinity (`Partitioners.DefaultPartitioner`, e.g., `orderId` key keeps `order.confirmed` / stage / completion ordered) |
| **Producer Safety** | Publisher Confirms (`ConfirmChannel`) + `persistent: true` | `idempotent: true` producer + `acks: -1` (`all`) |
| **Consumer Semantics** | `prefetch(20)`, manual `channel.ack()`, `x-dead-letter-exchange` | Single debounced consumer group per service (`filmlab.<service>.cg`), `autoCommit: false`, manual `commitOffsets`, bounded 3 retries + `heartbeat()`, redacted `.dlq` |
| **Database Schema** | `orders.outbox_events`, `workflows.outbox_events`, `orders/workflows/notifications.processed_events` | Added `ai.processed_events`, `platform_operations.kafka_dlq_events`, and partial pending indexes (`008_vnext_kafka_and_idempotency.sql`) |

---

## 3. Code & Infrastructure Verification

- **Compile & Lint (`backend/`):** `tsc --noEmit` (`0` errors), `eslint . --max-warnings=0` (`0` warnings), `npm run build:all` (`14/14` NestJS apps built cleanly).
- **Jest Messaging & Integration Tests:** `9/9` suites (`43/43` tests PASS) including [kafka-messaging.spec.ts](../../backend/test/unit/kafka-messaging.spec.ts) (`5/5` tests covering topic resolution, envelope validation, key partitioning, retries & secret-scrubbed DLQ, and duplicate suppression).
- **4 Compose Topologies Validated (`config --quiet` PASS):** Default Core (`docker-compose.yml`), Full (`full.yml`), Debug (`debug.yml`), and Cloud Hybrid (`cloud.yml`).
- **Production Scaling Note:** Local Docker runs single-node KRaft (`KAFKA_REPLICATION_FACTOR=1`). Multi-broker production/staging clusters should run >= 3 Kafka KRaft nodes (`replicationFactor >= 3`, `min.insync.replicas = 2`, SASL/SCRAM-SHA-512 + TLS).
