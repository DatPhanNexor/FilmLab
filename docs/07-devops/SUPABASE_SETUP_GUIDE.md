# FilmLab — Supabase Cloud Integration Guide (Auth, PostgreSQL & Storage)

**Document Status:** V7 Hardened & Partially Verified (Live ECC P-256/`ES256` JWKS & private bucket `film-scans-private` verified HTTP `200`; Session Pooler PostgreSQL `17.12` verified via strict CA TLS verification; remote SQL migrations `001`–`006` pending explicit owner approval).

---

## 1. Architecture Overview

FilmLab uses **Supabase** for three managed cloud capabilities while preserving strict 13-schema microservice isolation:

| Capability | Local Docker Default | Supabase Cloud Hybrid (`infrastructure/compose/cloud.yml`) |
|---|---|---|
| **Authentication (JWT/JWKS)** | Signed Dev HS256 JWT (`ALLOW_DEV_JWT_FALLBACK=true` in dev only) | Supabase Auth (ECC P-256 / `ES256` via `SUPABASE_JWKS_URL`, `ALLOW_DEV_JWT_FALLBACK=false`) |
| **PostgreSQL + pgvector** | Local `filmlab-postgres:pg16-patched` (`film-lab-postgres-1`) | Supabase Managed PostgreSQL (`17.x`) + `pgvector` (13 isolated schemas) |
| **Private Scan Storage** | Signed direct upload sessions (`POST /api/v1/media/scans/upload-session`) | Supabase Storage private bucket `film-scans-private` (`50 MB`, JPEG/PNG/WebP/TIFF, short-lived signed URLs) |

---

## 2. Provisioning & TLS Configuration Checklist

### Step 1 — Collect Credentials (Backend vs Public Clients)
From **Supabase Project Settings → API**:
- `SUPABASE_URL` = `https://<PROJECT_REF>.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`, safe for `VITE_SUPABASE_PUBLISHABLE_KEY` / `--dart-define`)
- `SUPABASE_JWKS_URL` = `https://<PROJECT_REF>.supabase.co/auth/v1/.well-known/jwks.json`
- `SUPABASE_AUDIENCE` = `authenticated`
- `SUPABASE_STORAGE_BUCKET_SCANS` = `film-scans-private`
- `SUPABASE_SECRET_KEY` (`sb_secret_...` — **BACKEND ONLY — NEVER expose in `VITE_*` or Flutter!**)

### Step 2 — Strict CA TLS & Session Pooler Connection Budget
From **Project Settings → Database → SSL Configuration**:
1. Download `prod-ca-2021.crt` (`CN=Supabase Root 2021 CA`, SHA-256 fingerprint `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`) into `infrastructure/certs/prod-ca-2021.crt` (gitignored via `*.crt`).
2. Configure `SUPABASE_DATABASE_URL` (Session Pooler `:5432`) and `PG_SSL_CA_PATH` cleanly:
   ```env
   SUPABASE_DATABASE_URL=postgresql://postgres.<PROJECT_REF>:<URL_ENCODED_PASSWORD>@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full
   PG_SSL_CA_PATH=./infrastructure/certs/prod-ca-2021.crt
   PG_POOL_MAX=1
   ```
   > **Free Tier Connection Guardrail:** `13 services × PG_POOL_MAX=1 = 13` active session pooler connections (+1 temporary migration session = `14`), fitting inside Supabase Free Tier Nano Session Pooler limits without extra replicas. Never disable certificate validation (`NODE_TLS_REJECT_UNAUTHORIZED=0` and `rejectUnauthorized: false` are prohibited).

### Step 3 — Enable Extensions & Apply Additive Migrations (`001`–`006`)
Only after explicit owner approval, run non-destructive migrations in exact order:
1. Ensure `pgcrypto` & `vector` extensions (`006` includes `CREATE EXTENSION IF NOT EXISTS`).
2. `backend/database/migrations/001_init_core_schemas.sql`
3. `backend/database/migrations/002_init_phase2_schemas.sql`
4. `backend/database/migrations/003_align_prisma_enums.sql`
5. `backend/database/migrations/004_security_least_privilege.sql`
6. `backend/database/migrations/005_service_runtime_users.sql`
7. `backend/database/migrations/006_supabase_cloud_least_privilege.sql`

Verify all 13 schemas exist (`profiles`, `labs`, `orders`, `workflows`, `media`, `payments`, `logistics`, `marketplace`, `community`, `reviews`, `ai`, `notifications`, `platform_operations`).

### Step 4 — Redirect URLs & Private Storage Bucket (`film-scans-private`)
- Add `http://localhost:5173/auth/callback` (and production domain) plus `filmlab://auth-callback` (Flutter Android deep link) in **Authentication → URL Configuration → Redirect URLs**.
- Keep `film-scans-private` **Private (Public OFF)** with max file size `50 MB` and MIME types `image/jpeg`, `image/png`, `image/webp`, `image/tiff`.
- New accounts always default to `CUSTOMER` in `profiles.profiles`; API Gateway resolves authoritative DB roles server-side without trusting client-editable `user_metadata`.
