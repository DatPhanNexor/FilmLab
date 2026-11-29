# FilmLab — Cloud & Production Deployment Architecture Guide

**Target Platform:** FilmLab v1.0.0 (13 Business Microservices + 1 API Gateway + React Web + Flutter Mobile)

---

## 1. Deployment Topologies

### Topology 1 — Cloud Hybrid (`infrastructure/compose/cloud.yml`)
- **Launch Command (after configuring `.env` with real Supabase & Gemini secrets):**
  ```powershell
  docker compose --project-directory . -p film-lab `
    -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml `
    up -d --no-deps api-gateway frontend profile lab order workflow media payment logistics marketplace community review ai notification platform-operations rabbitmq
  ```
- **Managed Data & Auth:** Supabase Cloud (PostgreSQL 16 + `pgvector` + Auth JWKS + Private Storage); `ALLOW_DEV_JWT_FALLBACK=false` enforced in production mode.
- **Managed AI:** Google Gemini API (`gemini-2.5-flash` + `text-embedding-004`).
- **Connection Budget:** `PG_POOL_MAX=3` × `13` business services = `39` max connections.

### Topology 2 — Full Cloud Production & Scaling Roadmap
- **Demo / Capstone Tier:** Cloudflare Pages (React Web) + Render/Fly.io (selected Core services) + CloudAMQP + Supabase Free/Pro. *(Note: Free tiers sleep on idle and do NOT guarantee 24/7 uptime for all 13 microservices.)*
- **Enterprise Cloud Production (Microsoft Azure / Cloud Run / Kubernetes):**
  - Edge / TLS 1.3 reverse proxy (Cloudflare / ALB / Azure Front Door) routing `/` -> React SPA CDN and `/api/v1/*` -> `api-gateway` (`:3000`).
  - Azure Container Apps / ECS / Cloud Run running the 13 NestJS services (`:3001`–`:3013`) in a **private VPC/mesh** with zero public IP exposure.
  - Azure Database for PostgreSQL Flexible Server / Supabase Pro with `pgvector`, PITR backups, and Supavisor/PgBouncer pooling.
  - Managed RabbitMQ (CloudAMQP / Amazon MQ over `amqps://`) preserving topic exchange `filmlab.events`, publisher confirms, durable queues, and `.dlq` dead-letter queues.
  - Azure Key Vault / Cloud Secret Manager, OpenTelemetry, and Sentry / Application Insights.

---

## 2. Production Hardening Checklist (Go-Live Gates)

| Gate | Requirement | Verification Command / Evidence |
|---|---|---|
| **Auth Hardening** | `NODE_ENV=production`, `ALLOW_DEV_JWT_FALLBACK=false`, real `SUPABASE_JWKS_URL` | `POST /api/v1/auth/dev-token` rejected; valid Supabase JWT accepted |
| **Secret Rotation** | Generate unique 64-hex `INTERNAL_SERVICE_SECRET` and live payment webhook secret | `scripts/check-config.ps1` shows zero default dev secrets |
| **Network Exposure** | Only Gateway (`:3000`) and Frontend (`:8080`) reachable behind HTTPS; Postgres/RabbitMQ internal-only | Base `docker-compose.yml` has zero host bindings for DB/RMQ |
| **Container Security** | Non-root user (`filmlab` / `nginx`), pruned devDependencies (`0` prod CVEs), log rotation (`10m` × `3`) | `npm audit --omit=dev` = `0` vulnerabilities |
| **Database Safety** | Tested `pg_dump` / `pg_restore` drill + automated cloud backups | `testing/reports/database/backup-restore-report.json` = `PASS` |
| **Messaging Safety** | Verified DLQ routing + broker restart consumer reconnect | `testing/reports/messaging/rabbitmq-resilience-report.json` = `PASS` |
| **Mobile Config** | Build Flutter release with HTTPS gateway (`--dart-define=API_BASE_URL=https://api.<domain>/api/v1`) and zero embedded backend/AI secrets | Release APK/AAB/IPA without cleartext HTTP |

---

## 3. Rollback & Disaster Recovery Procedure

1. **Application Rollback:** Tag immutable Docker images (`ghcr.io/<org>/filmlab-<service>:v1.0.0`); revert by deploying the previous digest tag.
2. **Database Recovery:** Restore latest custom-format dump (`pg_restore --clean --if-exists --no-owner`) or trigger Supabase Point-in-Time Recovery (PITR) to a staging branch first, verify row counts across all 13 schemas, then promote.
3. **Message Replay:** Inspect `.dlq` queues in RabbitMQ Management UI (over VPN/Mode 3 loopback tunnel), fix poison payload or downstream bug, and shovel messages back to `filmlab.events` (safe because every consumer maintains an idempotent `processed_events` inbox).
