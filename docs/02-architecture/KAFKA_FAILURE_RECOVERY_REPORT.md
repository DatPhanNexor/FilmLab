# Apache Kafka Failure Injection & Recovery Report

**Execution Timestamp:** `2026-12-02T04:37:26.196Z` (verified directly against hardened `filmlab-kafka:4.4.0-patched` + `17/17` live container stack)
**Target Cluster:** Live `film-lab-kafka-1` (`apache/kafka:4.4.0`, Alpine KRaft) attached to live 17-container stack (`film-lab`)
**Verification Script:** [verify-kafka-resilience.mjs](../../testing/scripts/verify-kafka-resilience.mjs)
**Raw JSON Evidence:** [kafka-resilience-report.json](../../testing/reports/messaging/kafka-resilience-report.json)

---

## 1. Fault-Injection Drill Results (`EXIT 0` PASS)

| Drill Scenario | Assertion | Observed Result | Status |
|---|---|---|---|
| **1. Topic & Partition Provisioning** | `allowAutoTopicCreation: false`; all 7 domain topics (`3` partitions each) + 7 `.dlq` topics (`1` partition) exist | `domainTopicCount: 7`, `dlqTopicCount: 7` (plus `__consumer_offsets` 50) | **PASS** |
| **2. Service Consumer Groups Active** | Every subscribing microservice joins its dedicated group (`filmlab.<service>.cg`) | `filmlab.order.cg` (`3` partition rows), `filmlab.workflow.cg` (`3`), `filmlab.notification.cg` (`12`), `filmlab.ai.cg` (`3`) | **PASS** |
| **3. Partition Ordering Guarantee** | 5 sequential events sharing the same `partitionKey` (`orderId`) arrive on a single partition in exact order | `orderedPartitionCount: 1`, `receivedOrder: [1, 2, 3, 4, 5]` | **PASS** |
| **4. Bounded Retries -> Scrubbed DLQ** | Transient exception triggers `3` attempts (`backoff + jitter`) before routing to `.dlq` with secrets redacted | `transientAttempts: 3`, `dlqPublished: 2`, `dlqReadBackCount: 2`, `dlqScrubbedSecrets: true` | **PASS** |
| **5. Poison / Malformed Record Rejection** | Unparseable payload routed directly to `<topic>.dlq` and offset committed without consumer crash-loop | Verified inside `dlqReadBackCount: 2` (`poison` + transient exhaustion) | **PASS** |
| **6. At-Least-Once Idempotent Delivery** | Replaying identical `eventId` causes zero duplicate state mutation (`processed_events`) | `dupSideEffects: 1` (second delivery ignored cleanly) | **PASS** |
| **7. Live Broker Restart & Consumer Rebalance** | Hard `docker restart film-lab-kafka-1`; all consumer groups rejoin automatically and resume post-restart E2E flow | `recoveryMs: 63,382 ms` (`63.38 s` including old TCP session expiry, KRaft ready & group rebalance), `allGroupsRebalanced: true`, `postRestartRoundTrip: true` | **PASS** |

---

## 2. PostgreSQL Outbox & Inbox Reconciliation

Captured immediately after live multi-roll Flow 2/3 & Flow 6 execution inside [live-runtime-report.json](../../testing/reports/docker/live-runtime-report.json):
- `orders.outbox_pending`: `0` (all emitted domain events drained cleanly via Outbox Relay)
- `workflows.outbox_pending`: `0`
- `orders.processed_events`: `8` deduplicated events
- `workflows.processed_events`: `19` deduplicated events
- `notifications.processed_events`: `87` deduplicated events
- `ai.processed_events`: `2` deduplicated events (`aiKafkaKbIngested: true`)
