# DOMAIN EVENT CATALOG — FILMLAB

**Broker:** RabbitMQ (AMQP 0-9-1)
**Primary Exchange:** `filmlab.events` (type: `topic`, `durable: true`)
**Dead Letter Exchange:** `filmlab.events.dlx` (type: `topic`, `durable: true`)
**Delivery Guarantee:** At-least-once via Transactional Outbox + Publisher Confirms + Persistent Messages (`deliveryMode: 2`) + Consumer Inbox Deduplication + Manual `ack` after DB commit.

---

## 1. Standard Event Envelope (v1)

Every message published to `filmlab.events` conforms to this JSON schema:

```json
{
  "eventId": "uuid-v4",
  "eventType": "order.confirmed.v1",
  "schemaVersion": "1.0",
  "timestamp": "2026-11-26T12:00:00.000Z",
  "producer": "order-service",
  "correlationId": "req-or-trace-uuid",
  "aggregateId": "order-uuid",
  "payload": {}
}
```

---

## 2. Phase 1 Core Domain Events

| Event Type (Routing Key) | Producer | Consumers | Trigger | Key Payload Fields |
|---|---|---|---|---|
| `order.created.v1` | `order` | `notification` (P2), `platform-operations` (P2) | Customer creates a new `PENDING` order | `orderId`, `customerId`, `labId`, `totalAmount`, `currency`, `itemCount` |
| `order.confirmed.v1` | `order` | `workflow` (P1), `notification` (P2) | Lab Owner/Staff confirms a `PENDING` order | `orderId`, `orderCode`, `customerId`, `labId`, `confirmedBy`, `items: [{ orderItemId, serviceId, serviceNameSnapshot, filmStock, filmFormat, processingType, quantity }]` |
| `order.cancelled.v1` | `order` | `notification` (P2), `payment` (P2) | Customer/Lab cancels or rejects an order | `orderId`, `customerId`, `labId`, `reason`, `cancelledBy`, `finalStatus` |
| `workflow.stage-changed.v1` | `workflow` | `notification` (P2) | Lab Staff advances a `film_job` stage | `jobId`, `orderId`, `orderItemId`, `labId`, `customerId`, `fromStage`, `toStage`, `updatedBy`, `note` |
| `workflow.completed.v1` | `workflow` | `order` (P1), `notification` (P2) | All `film_jobs` belonging to `orderId` reach `COMPLETED` | `orderId`, `labId`, `customerId`, `completedJobIds[]`, `completedAt` |

---

## 3. Phase 2 Extended Domain Events (Planned Contracts)

| Event Type (Routing Key) | Producer | Consumers | Trigger |
|---|---|---|---|
| `media.uploaded.v1` | `media` | `ai` (scan CV if consented), `notification` | Lab uploads scan batch for a job |
| `media.ready.v1` | `media` | `order`, `notification` | Thumbnails generated & archive album ready |
| `payment.completed.v1` | `payment` | `order`, `notification`, `platform-operations` | Payment webhook verified & settled |
| `payment.failed.v1` | `payment` | `order`, `notification` | Payment authorization/capture failed |
| `logistics.status-changed.v1` | `logistics` | `order`, `workflow`, `notification` | Courier updates pickup/delivery milestone |
| `review.created.v1` | `review` | `lab`, `marketplace`, `ai` | Customer submits verified review |
| `community.knowledge-published.v1` | `community` | `ai` (RAG ingestion pipeline) | Admin approves article/tutorial for KB |
| `ai.scan-quality-checked.v1` | `ai` | `media`, `notification` | CV pipeline finishes quality assessment |

---

## 4. Queue & Retry Topology

```mermaid
flowchart LR
    OrderOutbox["Order Service Outbox"] -->|"order.confirmed.v1"| Exchange["filmlab.events (topic)"]
    WorkflowOutbox["Workflow Service Outbox"] -->|"workflow.completed.v1"| Exchange

    Exchange -->|"order.confirmed.v1"| Q1["workflow.order-confirmed.q\n(durable, x-dead-letter-exchange)"]
    Exchange -->|"workflow.completed.v1"| Q2["order.workflow-completed.q\n(durable, x-dead-letter-exchange)"]

    Q1 --> WConsumer["Workflow Inbox Consumer"]
    Q2 --> OConsumer["Order Inbox Consumer"]

    Q1 -->|"max retries exceeded"| DLX["filmlab.events.dlx"]
    Q2 -->|"max retries exceeded"| DLX
    DLX --> DLQ1["workflow.order-confirmed.dlq"]
    DLX --> DLQ2["order.workflow-completed.dlq"]
```

### Consumer Idempotency & Retry Rules
1. Validate incoming JSON against schema before processing; malformed messages are rejected (`nack(requeue=false)`) straight to DLQ.
2. Check `processed_events` table for `eventId`. If already processed, log duplicate and `ack` immediately.
3. Apply domain mutation + insert `eventId` into `processed_events` in a single atomic transaction.
4. `ack` message **only after** transaction commits.
5. Transient failures retry up to `3` attempts with bounded exponential backoff before dead-lettering to `*.dlq`.
