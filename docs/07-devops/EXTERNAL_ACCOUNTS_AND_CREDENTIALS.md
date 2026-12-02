# FilmLab — External Accounts, Credentials & Environment Matrix (V6)

This document enumerates every external platform, credential, and secret required across **Local Development**, **GitHub CI**, **Cloud Hybrid (`cloud.yml`)**, and **Full Production** deployments.

> **Security & Honesty Rule:** NEVER commit `.env`, API keys, service-role keys, JWT secrets, or payment secrets to Git. NEVER auto-create accounts, sign in, or fabricate cloud readiness. Verify local readiness safely (masked values only) via:
> ```powershell
> powershell -ExecutionPolicy Bypass -File .\scripts\check-config.ps1
> ```

---

## Group A — Core 6 External Platforms (Code Hosting, Cloud Hybrid & DevSecOps)

| Platform | Purpose | Env Vars / Secrets | Required When | Free Tier / Paid Risk | Safe Configuration Steps | Current Status (`2026-11-28`) |
|---|---|---|---|---|---|---|
| **1. GitHub** | Private source repo, DevSecOps 2026 Actions CI/CD, SARIF Security Alerts, Dependabot | Repository Secrets (`SNYK_TOKEN`, `SEMGREP_APP_TOKEN`, `GITGUARDIAN_API_KEY`) | Repo Backup & CI/CD (Local dev works without push) | **Free Tier** (Private repos + 2,000 CI mins/mo on Free; monitor minute overages on frequent full container builds) | Keep repo **Private**; push via SSH/PAT; store tokens strictly in **Settings -> Secrets and variables -> Actions**; branch protection enabled | `READY_FOR_INITIAL_COMMIT` (Local unborn `main` branch, `0` remotes, `0` tracked secrets) |
| **2. Supabase** | Managed PostgreSQL 16 + `pgvector` (`13` schemas), RS256/ES256 Auth JWKS, Private Scan Storage | `DATABASE_URL`, `PG_POOL_MAX=3`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWKS_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_AUDIENCE=authenticated`, `SUPABASE_STORAGE_BUCKET_SCANS=film-scans-private` | **Cloud Hybrid** & **Production** (Optional locally — Docker Postgres + Dev JWT active) | **Free Tier** (`500 MB` DB, `50,000` MAU, `1 GB` Storage — sleeps after 7 days idle; Pro \$25/mo avoids pause & enlarges connection pooler) | Apply SQL `001`–`005` (non-superuser `svc_*` runtime roles); set `ALLOW_DEV_JWT_FALLBACK=false` in `cloud.yml`; never put `SERVICE_ROLE_KEY` in `VITE_*` or `mobile/` | `BLOCKED` (Missing `.env` & Supabase credentials; `cloud.yml` & migrations ready) |
| **3. Google AI Studio / Gemini** | Live grounded RAG LLM generation & dense semantic embeddings (`pgvector`) | `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL_ID` (env-configured), `GEMINI_EMBEDDING_MODEL_ID` (env-configured) | **Cloud Hybrid** & **Production** AI (Offline extractive fallback works locally) | **Free Tier** available with RPM/TPM rate caps (`AI_DISABLE_PAID_FALLBACK=true` enforced); **Paid Tier** billed per token | Add `GEMINI_API_KEY` strictly in root `.env` (`ai` container only); sent only via `x-goog-api-key` header (never URL `?key=`); strict `aiConsent=true` gate on scans | `CONFIGURED` (`GEMINI_API_KEY` active locally; free-tier probe `HTTP 200` + `768d pgvector` live) |
| **4. Snyk** | Continuous SCA + IaC vulnerability triage (`app.snyk.io`), PR gating & IDE advisories | `SNYK_TOKEN` (CI/CLI) / IDE OAuth login | **Cloud Security Dashboard** & optional CI gate (`npm audit` + Trivy run free offline) | **Free Tier** for open-source / limited private tests per month (paid Team plans per developer) | Sign in manually via VS Code Snyk extension (`snyk-security.snyk-vulnerability-scanner`) or `snyk auth`; add `SNYK_TOKEN` to GitHub Secrets | `BLOCKED` (`SNYK_TOKEN` unset; VS Code extension in `.vscode/extensions.json` but `NOT_INSTALLED` / `NOT_SIGNED_IN`) |
| **5. Semgrep** | Cloud AppSec rule management & PR findings dashboard (`semgrep.dev`) | `SEMGREP_APP_TOKEN` (Cloud AppSec) | **Cloud Security Dashboard** (Offline Semgrep OSS + custom rules run free with no token) | **Free Community / Team Starter** (paid AppSec Pro rules/seat licenses) | Sign in manually in VS Code (`Semgrep.semgrep`) or generate token in Semgrep Cloud and save `SEMGREP_APP_TOKEN` in GitHub Secrets | `LOCAL_OSS_ACTIVE` / `CLOUD_BLOCKED` (`SEMGREP_APP_TOKEN` unset; VS Code ext `NOT_INSTALLED`; offline container SAST + custom rules verified) |
| **6. GitGuardian (`ggshield`)** | Workspace & CI continuous secret incident tracking (`dashboard.gitguardian.com`) | `GITGUARDIAN_API_KEY` (PAT with `scan` scope) | **Cloud Secret Dashboard** & `ggshield` pre-commit/CI (Offline Gitleaks runs free with no token) | **Free Personal** tier (`<= 25` devs public/private workspace limits; Business plan paid) | Sign in manually in VS Code (`gitguardian-secret-security.gitguardian`) or run `ggshield auth login`; add `GITGUARDIAN_API_KEY` to shell/GitHub Secrets | `BLOCKED` (`GITGUARDIAN_API_KEY` unset; `ggshield v1.57.0` CLI installed in Python; VS Code ext `NOT_INSTALLED`) |

---

## Group B — Internal Security Secrets & Full Production Infrastructure

| Service / Secret | Purpose | Environment Variable(s) | Scope | Required Local | Required Prod | Current Status |
|---|---|---|---|---|---|---|
| **Internal Service & Webhook Secret** | Inter-service trust headers (`x-internal-actor`) + HMAC-SHA256 payment webhook signing | `INTERNAL_SERVICE_SECRET` (>= 32 random chars) | Gateway + 13 services | Local dev default | **Yes (Rotate >= 64 hex!)** | `CONFIGURED (Local Default — Rotate for Cloud/Prod)` |
| **Media Upload & Download Signing Secret** | HMAC-SHA256 signed upload-sessions (`<= 50 MB`) & private scan signed URLs | `MEDIA_SIGNING_SECRET` (>= 32 random chars) | `media` service (`:3005`) | Local fallback / `.env` | **Yes (Rotate separately!)** | `OPTIONAL_LOCAL (Fallback to INTERNAL_SERVICE_SECRET if unset)` |
| **Managed Apache Kafka Cluster** | Partitioned KRaft / MSK / Confluent Cloud event backbone (`filmlab.*.events.v1`, `RF >= 3`, `min.insync.replicas = 2`, TLS + SASL) | `KAFKA_BROKERS`, `KAFKA_SSL`, `KAFKA_SASL_MECHANISM`, `KAFKA_SASL_USERNAME`, `KAFKA_SASL_PASSWORD`, `KAFKA_REPLICATION_FACTOR` | Event-driven services (`9` services) | No (Local `apache/kafka:4.4.0` KRaft) | **Yes** | `NOT_CONFIGURED` |
| **Payment Gateway (VNPay / MoMo / Stripe)** | Live VND payments with signed webhook replay & idempotency adapters | `PAYMENT_PROVIDER`, `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_API_KEY` | `payment` service (`:3006`) | No (Sandbox HMAC adapter) | **Yes** | `NOT_CONFIGURED` |
| **Cloud Compute, Domain TLS, Email/Push, SIEM** | Cloud hosting, HTTPS edge termination (`TRUST_PROXY_HOPS>=1`), notifications, OTLP/Sentry | `CORS_ALLOWED_ORIGINS`, `TRUST_PROXY_HOPS`, `RESEND_API_KEY`/`FCM_*`, `SENTRY_DSN` | Edge + Gateway + `notification` + Observability | No | **Yes** | `NOT_CONFIGURED` |

---

## Group C — Mobile Release & Academic Research

| Requirement | Purpose | Location / Scope | Current Status |
|---|---|---|---|
| **Google Play Release Keystore** | Signed Android AAB/APK (`mobile/`) | Local debug APK verified; keystore intentionally excluded from Git | `NOT_CONFIGURED` |
| **macOS + Xcode + Apple Developer** | iOS IPA / TestFlight build (`mobile/`) | Requires macOS build runner | `BLOCKED_ON_WINDOWS` |
| **Human-Annotated Dataset & ONNX Weights** | Measure real-world AI Accuracy / Precision@K / NDCG@K / Rag Faithfulness / CV F1 | `research/ai/datasets/` & `research/ai/evaluation/` | `NOT_EVALUATED` |
