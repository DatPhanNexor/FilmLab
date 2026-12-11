# FilmLab — Cloud, Production Deployment & Incident Runbook Guide

**Target Platform:** FilmLab Enterprise AI Platform (`13` Business Microservices + `1` API Gateway + React Web + Flutter Mobile + Apache Kafka `4.4.0` KRaft)

---

## 1. Deployment Topologies

### Topology 1 — Cloud Hybrid (`infrastructure/compose/cloud.yml`)
- **Launch Command (after configuring `.env` with Supabase & Gemini credentials):**
  ```powershell
  docker compose --project-directory . -p film-lab `
    -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml `
    up -d --no-deps api-gateway frontend profile lab order workflow media payment logistics marketplace community review ai notification platform-operations kafka
  ```
- **Managed Data & Auth:** Supabase Cloud (PostgreSQL 16 + `pgvector` + Auth `ES256` JWKS + Private Storage `film-scans-private`); `ALLOW_DEV_JWT_FALLBACK=false` enforced in production mode.
- **Managed AI:** Google Gemini API (`GEMINI_MODEL_ID` and `GEMINI_EMBEDDING_MODEL_ID` configured via environment variables).
- **Connection Budget:** `PG_POOL_MAX=3` × `13` business services = `39` max connections.

### Topology 2 — Render.com Blueprint Online Demo (`render.yaml`)
- **Blueprint Spec:** Root `render.yaml` provisions two Render services:
  1. `filmlab-web` — Render Static Site (`frontend/dist`, SPA rewrite `/* -> /index.html`).
  2. `filmlab-api-gateway` — Render Docker Web Service built with `infrastructure/docker/backend.Dockerfile` (Node 24 LTS multi-stage, `healthCheckPath: /health`, secrets marked `sync: false`).
- **Deploy Steps:**
  1. Connect repository in Render Dashboard -> **New +** -> **Blueprint** and select `render.yaml`.
  2. Fill required `sync: false` secrets on `filmlab-api-gateway` (`SUPABASE_URL`, `SUPABASE_JWKS_URL`, `SUPABASE_JWT_SECRET`, `DATABASE_URL`, `KAFKA_BROKERS`, `GEMINI_API_KEY`, `VNP_TMN_CODE`, `VNP_HASH_SECRET`) and set `CORS_ALLOWED_ORIGINS` to the deployed `filmlab-web` HTTPS origin.
  3. Set `VITE_API_BASE_URL` on `filmlab-web` to `https://<filmlab-api-gateway>.onrender.com/api/v1`, plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- **Render Free Tier Honesty Constraints:**
  - **Spin-down & Cold Starts:** Render Free web services sleep after ~15 minutes without inbound traffic (`30–60s` first-request wake delay) and do not persist ephemeral container filesystems.
  - **Memory / Compute Budget (`512 MB RAM`, `0.1 CPU`):** Render Free Tier cannot co-host Apache Kafka KRaft, PostgreSQL 16, and all `13` independent NestJS microservices (`3001–3013`) inside one free instance without exceeding RAM/port limits.
  - **Demo Split:** Use Render (`filmlab-web` + `filmlab-api-gateway` `/health` & `/docs`) for public online UI/gateway availability backed by Supabase, and run local **Docker Compose Mode 2 (`full.yml`) / Mode 4 (`cloud.yml`)** to prove all `13` live NestJS microservices + Apache Kafka KRaft end-to-end during technical defense.

### Topology 3 — Full Cloud Production & Scaling Roadmap
- **Edge Routing & TLS:** Cloudflare / AWS ALB / Azure Front Door routing `/` -> React SPA CDN and `/api/v1/*` -> `api-gateway` (`:3000`) over TLS 1.3.
- **Compute Tier:** Kubernetes / Azure Container Apps / Cloud Run running the `13` NestJS microservices (`:3001`–`:3013`) in an internal VPC/mesh with zero public IPs.
- **Data Tier:** Managed Supabase PostgreSQL / Azure Flexible Server with `pgvector`, PITR backups, and Supavisor/PgBouncer pooling.
- **Streaming Tier:** Managed Apache Kafka cluster (`>= 3` KRaft brokers, `replicationFactor >= 3`, `min.insync.replicas = 2`, TLS + SASL/SCRAM-SHA-512) preserving the `7` domain topics (`filmlab.*.events.v1`) and `.dlq` dead-letter topics.
- **Observability:** Structured JSON logs (`pino`/JSON redaction with `correlationId`, `traceId`, `requestId`), `/health` + `/ready` probes, OpenTelemetry collectors, and alerts on Kafka consumer lag & `.dlq` message rate.

---

## 2. Production Hardening Checklist (Go-Live Gates)

| Gate | Requirement | Verification Command / Evidence |
|---|---|---|
| **Auth Hardening** | `NODE_ENV=production`, `ALLOW_DEV_JWT_FALLBACK=false`, real `SUPABASE_JWKS_URL` | `POST /api/v1/auth/dev-token` rejected (`403`); valid Supabase `ES256` JWT accepted |
| **Secret Rotation** | Generate unique CSPRNG `INTERNAL_SERVICE_SECRET` (>= 32 chars) and live payment webhook secret | `scripts/check-config.ps1` shows zero placeholder secrets |
| **Network Exposure** | Only Gateway (`:3000`) and Frontend (`:5173`/`8080`) reachable behind HTTPS; Postgres/Kafka internal-only | Base `docker-compose.yml` exposes zero host ports for `postgres` or `kafka` |
| **Container Security** | Non-root user (`filmlab` / `nginx` / `appuser`), pruned devDependencies, `read_only: true`, `cap_drop: [ALL]` | `npm audit --omit=dev` = `0` vulnerabilities |
| **Database Safety** | Verified `pg_dump` / `pg_restore` drill across all 13 schemas + non-destructive additive migrations `001–008` | `testing/reports/database/backup-restore-report.json` = `PASS` |
| **Messaging Safety** | Verified 7 domain topics (`3` partitions), consumer groups, retry -> scrubbed `.dlq`, and broker restart rebalance | [kafka-resilience-report.json](../../testing/reports/messaging/kafka-resilience-report.json) = `PASS` |
| **Mobile Config** | Build Flutter release with HTTPS gateway (`--dart-define=API_BASE_URL=https://api.<domain>/api/v1`) and zero embedded backend/AI secrets | Release APK/AAB/IPA without cleartext HTTP |

---

## 3. Incident Response, Rollback & DLQ Replay Runbook

1. **Application Rollback:** Pin immutable digest tags (`ghcr.io/<org>/filmlab-<service>:<version>`); revert cleanly by redeploying the last verified digest tag without touching schemas.
2. **Database Recovery:** Restore custom-format dump (`pg_restore --clean --if-exists --no-owner`) or Supabase PITR onto an isolated staging branch, verify schema row counts across all `13` schemas (`001–008`), then promote.
3. **Kafka Consumer Lag or `.dlq` Alert Runbook:**
   - **Inspect DLQ Topics:** Connect via loopback debug listener (`debug.yml` -> `127.0.0.1:9092`) or internal Pod tooling using Kafka CLI tools (`kafka-console-consumer.sh --topic filmlab.order.events.v1.dlq --from-beginning`) and inspect `platform_operations.kafka_dlq_events`. Notice secrets are already scrubbed (`redactSensitiveData`) before `.dlq` write.
   - **Inspect Consumer Group Lag:** Run `kafka-consumer-groups.sh --bootstrap-server kafka:29092 --describe --group filmlab.workflow.cg` (`order.cg`, `notification.cg`, `ai.cg`) to identify stalled partitions or offline workers.
   - **Outbox Pending Backlog:** Query `orders.outbox_events` and `workflows.outbox_events` (`WHERE published_at IS NULL`); the built-in `15s` self-healing outbox sweepers automatically re-drain backlog once Kafka resumes accepting writes (`acks: -1`).
   - **Safe Replay:** Because all consuming services enforce transactional `processed_events` Inbox deduplication (`orders`, `workflows`, `notifications`, `ai`), replaying remediated messages onto the primary topic is safe and idempotent.
