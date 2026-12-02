# DOMAIN EVENT CATALOG — FILMLAB

**Broker:** Apache Kafka `4.4.0` (KRaft mode, single-node local controller+broker, zero ZooKeeper)
**Client Adapter:** `kafkajs@2.2.4` inside `@filmlab/messaging` ([backend/libs/contracts/src/index.ts](../../backend/libs/contracts/src/index.ts))
**Topic Topology:** `7` Domain Topics (`3` partitions each, keyed by `partitionKey` / `aggregateId` such as `orderId`) + `7` Dead-Letter Topics (`<topic>.dlq`, `1` partition each) (`14` application Kafka topics total)
**Delivery Guarantee:** At-least-once via PostgreSQL Transactional Outbox (`orders.outbox_events`, `workflows.outbox_events`) + Kafka idempotent producer (`acks: -1` / `all`) + Idempotent Consumer Inbox (`orders.processed_events`, `workflows.processed_events`, `notifications.processed_events`, `ai.processed_events`) + Manual post-commit offset commit (`autoCommit: false`) + Bounded Retry (`3` attempts exponential backoff + jitter calling `heartbeat()`) + Redacted `.dlq` publish.

AsyncAPI specification: [asyncapi-filmlab.yaml](../../docs/02-architecture/asyncapi-filmlab.yaml)

---

## 1. Standard Event Envelope (v1 / Extended Kafka Metadata)

Every record published to Apache Kafka conforms to the JSON payload below (with key metadata mirrored in Kafka record headers `eventType`, `producer`, `correlationId`, `eventVersion`, `tenantId`, `traceId`):

```json
{
  "eventId": "uuid-v4",
  "eventType": "order.confirmed.v1",
  "schemaVersion": "1.0",
  "eventVersion": "1.0",
  "timestamp": "2026-12-02T03:56:00.000Z",
  "occurredAt": "2026-12-02T03:56:00.000Z",
  "producer": "order-service",
  "correlationId": "req-or-trace-uuid",
  "causationId": "command-or-parent-event-uuid",
  "traceId": "trace-uuid",
  "tenantId": "lab-uuid",
  "partitionKey": "order-uuid",
  "aggregateId": "order-uuid",
  "payload": {}
}
```

---

## 2. Kafka Topic Inventory (`7` Domain Topics + `7` DLQ Topics)

| Kafka Topic | DLQ Topic | Partitions | Retention | Partition Key | Domain Events Carried | Consumer Groups (`autoCommit: false`) |
|---|---|---:|---:|---|---|---|
| `filmlab.order.events.v1` | `filmlab.order.events.v1.dlq` | `3` | `7d` | `orderId` | `order.created.v1`, `order.confirmed.v1`, `order.cancelled.v1` | `filmlab.workflow.cg`, `filmlab.notification.cg` |
| `filmlab.workflow.events.v1` | `filmlab.workflow.events.v1.dlq` | `3` | `7d` | `orderId` | `workflow.stage-changed.v1`, `workflow.completed.v1` | `filmlab.order.cg`, `filmlab.notification.cg` |
| `filmlab.media.events.v1` | `filmlab.media.events.v1.dlq` | `3` | `7d` | `orderId_or_assetId` | `media.uploaded.v1`, `media.ready.v1` | `filmlab.notification.cg` |
| `filmlab.payment.events.v1` | `filmlab.payment.events.v1.dlq` | `3` | `14d` | `orderId_or_paymentId` | `payment.completed.v1`, `payment.failed.v1` | `filmlab.notification.cg` |
| `filmlab.logistics.events.v1` | `filmlab.logistics.events.v1.dlq` | `3` | `7d` | `orderId_or_shipmentId` | `logistics.status-changed.v1` | `filmlab.notification.cg` |
| `filmlab.review.events.v1` | `filmlab.review.events.v1.dlq` | `3` | `7d` | `targetId` | `review.created.v1` | Future analytics / reputation consumers |
| `filmlab.ai.knowledge.events.v1` | `filmlab.ai.knowledge.events.v1.dlq` | `3` | `14d` | `sourceId_or_assetId` | `community.knowledge-published.v1`, `ai.scan-quality-checked.v1` | `filmlab.ai.cg` (`ai.community-kb-indexer`) |

---

## 3. Event Contracts

| Event Type | Kafka Topic | Producer | Consumers | Trigger & Key Payload Fields |
|---|---|---|---|---|
| `order.created.v1` | `filmlab.order.events.v1` | `order` | `notification` | Customer places `PENDING` order (`orderId`, `orderCode`, `customerId`, `labId`, `totalAmount`, `itemCount`) |
| `order.confirmed.v1` | `filmlab.order.events.v1` | `order` | `workflow`, `notification` | Lab Owner/Staff confirms order (`orderId`, `orderCode`, `customerId`, `labId`, `confirmedBy`, `items[]`) |
| `order.cancelled.v1` | `filmlab.order.events.v1` | `order` | `notification` | Customer/Lab cancels/rejects order (`orderId`, `customerId`, `labId`, `reason`, `finalStatus`) |
| `workflow.stage-changed.v1` | `filmlab.workflow.events.v1` | `workflow` | `notification` | Lab Staff advances roll stage (`jobId`, `orderId`, `orderItemId`, `labId`, `customerId`, `fromStage`, `toStage`) |
| `workflow.completed.v1` | `filmlab.workflow.events.v1` | `workflow` | `order`, `notification` | All `film_jobs` for `orderId` complete QC (`orderId`, `labId`, `customerId`, `completedJobIds[]`, `completedAt`) |
| `media.uploaded.v1` | `filmlab.media.events.v1` | `media` | `notification` | Lab uploads scan metadata (`scanId`, `orderId`, `jobId`, `customerId`, `labId`, `aiConsent`) |
| `media.ready.v1` | `filmlab.media.events.v1` | `media` | `notification` | Scan asset ready for customer archive (`scanId`, `orderId`, `customerId`) |
| `payment.completed.v1` | `filmlab.payment.events.v1` | `payment` | `notification` | Sandbox payment / HMAC webhook settled (`paymentId`, `orderId`, `customerId`, `amountVnd`, `status`) |
| `payment.failed.v1` | `filmlab.payment.events.v1` | `payment` | `notification` | Sandbox payment authorization/webhook failed (`paymentId`, `orderId`, `customerId`, `reason`) |
| `logistics.status-changed.v1` | `filmlab.logistics.events.v1` | `logistics` | `notification` | Courier/Sandbox logistics milestone updated (`shipmentId`, `orderId`, `customerId`, `status`) |
| `review.created.v1` | `filmlab.review.events.v1` | `review` | Domain consumers | Customer submits review (`reviewId`, `targetType`, `targetId`, `rating`, `reviewerId`) |
| `community.knowledge-published.v1` | `filmlab.ai.knowledge.events.v1` | `community` | `ai` (`filmlab.ai.cg`) | Admin approves article (`sourceId`, `title`, `category`, `content`) -> indexed into `ai.knowledge_chunks` |
| `ai.scan-quality-checked.v1` | `filmlab.ai.knowledge.events.v1` | `ai` | Domain consumers | Consent-gated CV heuristic scan analysis finishes (`assetId`, `sharpnessScore`, `methodology`) |

---

## 4. Kafka Outbox, Consumer Group & DLQ Flow

```mermaid
flowchart LR
    OrderOutbox["Order Outbox (`orders.outbox_events`)"] -->|"orderId key (acks=-1)"| TopicOrder["Kafka: filmlab.order.events.v1 (3 partitions)"]
    WorkflowOutbox["Workflow Outbox (`workflows.outbox_events`)"] -->|"orderId key (acks=-1)"| TopicWorkflow["Kafka: filmlab.workflow.events.v1 (3 partitions)"]
    CommunitySvc["Community Service (`:3009`)"] -->|"sourceId key"| TopicAiKb["Kafka: filmlab.ai.knowledge.events.v1 (3 partitions)"]

    TopicOrder -->|"filmlab.workflow.cg"| WConsumer["Workflow Inbox (`workflows.processed_events`)"]
    TopicOrder -->|"filmlab.notification.cg"| NConsumer["Notification Inbox (`notifications.processed_events`)"]
    TopicWorkflow -->|"filmlab.order.cg"| OConsumer["Order Inbox (`orders.processed_events`)"]
    TopicWorkflow -->|"filmlab.notification.cg"| NConsumer
    TopicAiKb -->|"filmlab.ai.cg"| AConsumer["AI RAG Indexer (`ai.processed_events`)"]

    WConsumer -->|"malformed or >3 failures"| DLQOrder["Kafka: filmlab.order.events.v1.dlq (Secrets Scrubbed)"]
    OConsumer -->|"malformed or >3 failures"| DLQWorkflow["Kafka: filmlab.workflow.events.v1.dlq (Secrets Scrubbed)"]
    AConsumer -->|"malformed or >3 failures"| DLQAiKb["Kafka: filmlab.ai.knowledge.events.v1.dlq (Secrets Scrubbed)"]
```

### Consumer Idempotency & Retry Rules
1. Validate incoming JSON envelope (`eventId`, `eventType`, `aggregateId`, `payload`) before invoking handler; malformed records are scrubbed (`redactSensitiveData`) and published immediately to `<topic>.dlq`, then offset-committed so consumers never poison-loop.
2. Handlers check `processed_events` (`orders`, `workflows`, `notifications`, `ai`) before mutating state; duplicate deliveries log and commit offset cleanly with zero duplicate side effects.
3. Transient handler exceptions retry `3` times with bounded exponential backoff + jitter while sending periodic `heartbeat()` to keep the consumer session healthy.
4. Exhausted failures redact tokens/secrets/passwords, publish dead-letter envelope to `<topic>.dlq`, and then advance the committed offset by `+1`.
5. Offsets commit strictly via manual `consumer.commitOffsets([{ topic, partition, offset: nextOffset }])` **only after** processing or DLQ handoff completes.
