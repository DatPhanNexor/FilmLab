-- 008_vnext_kafka_and_idempotency.sql
-- Additive & idempotent migration supporting Apache Kafka cutover, AI inbox deduplication,
-- DLQ operator audit trail, and indexed bounded outbox sweepers across isolated schemas.

CREATE TABLE IF NOT EXISTS ai.processed_events (
  event_id UUID PRIMARY KEY,
  event_type VARCHAR(100) NOT NULL,
  aggregate_id VARCHAR(120),
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_operations.kafka_dlq_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dlq_topic VARCHAR(160) NOT NULL,
  original_topic VARCHAR(160) NOT NULL,
  consumer_group VARCHAR(120) NOT NULL,
  event_id VARCHAR(120),
  event_type VARCHAR(100),
  aggregate_id VARCHAR(120),
  correlation_id VARCHAR(120),
  attempt_count INTEGER NOT NULL DEFAULT 0,
  failure_reason TEXT NOT NULL,
  replay_status VARCHAR(24) NOT NULL DEFAULT 'PENDING_REVIEW'
    CHECK (replay_status IN ('PENDING_REVIEW', 'REPLAYED', 'DISCARDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  replayed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_orders_outbox_pending
  ON orders.outbox_events (created_at)
  WHERE published_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_workflows_outbox_pending
  ON workflows.outbox_events (created_at)
  WHERE published_at IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_ai_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ai.processed_events TO svc_ai_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_platform_operations_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON platform_operations.kafka_dlq_events TO svc_platform_operations_role;
  END IF;
END $$;
