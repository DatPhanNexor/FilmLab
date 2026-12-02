# FilmLab — Enterprise AI Platform Connecting Film Photographers with Film Processing Labs

**Nền tảng kết nối cộng đồng nhiếp ảnh phim và các Film Lab (MiniLab) tích hợp AI.**

[![CI Pipeline](https://github.com/DatPhanNexor/FilmLab/actions/workflows/ci.yml/badge.svg)](https://github.com/DatPhanNexor/FilmLab/actions/workflows/ci.yml)
[![DevSecOps 2026](https://github.com/DatPhanNexor/FilmLab/actions/workflows/devsecops-2026.yml/badge.svg)](https://github.com/DatPhanNexor/FilmLab/actions/workflows/devsecops-2026.yml)

FilmLab unifies **film lab discovery on self-hosted MapLibre + Protomaps PMTiles ocean-blue vector maps (HCMC, Hanoi & Da Nang)**, **roll-by-roll darkroom booking & live workflow tracking**, **private signed digital film archives**, **curated analog marketplace & community tutorials**, and a **5-module FilmLab AI Studio** backed by a 13-microservice NestJS backend, schema-isolated PostgreSQL 16 + `pgvector`, **Apache Kafka 4.4.0 (KRaft)** event backbone, React 19 Web portal (autoplay 5-slide editorial Hero, `VI | EN`, `Light | Dark | System`), and Flutter mobile companion.

---

## Repository Architecture (13 Business Microservices + 1 API Gateway)

```text
FilmLab/
├── .github/          # GitHub Actions CI & DevSecOps pipelines (Backend, Frontend, Flutter, Kafka, Trivy, Semgrep, Snyk, Gitleaks)
├── .vscode/          # Standardized VS Code settings, ESLint/TS SDK, launch & debug tasks
├── backend/          # NestJS 12 Monorepo: 1 API Gateway (:3000) + 13 Business Microservices (:3001-:3013) + KafkaJS bus
├── frontend/         # React 19 + Vite 8 + TypeScript + MapLibre GL JS (Ocean Blue tokens, autoplay 5-slide Hero, VI|EN, Light/Dark)
├── mobile/           # Independent Flutter 3.38.5 Android/iOS companion app (Riverpod + Dio + Secure Storage + VI|EN)
├── infrastructure/   # Hardened multi-stage Dockerfiles (`docker/`), Compose overrides (`compose/`), & PMTiles map assets (`maps/`)
├── research/         # Reproducible AI evaluation harness, dataset manifests & model cards
├── testing/          # Postman/Newman, Playwright E2E, k6 performance, Apache Kafka fault-injection & asset audits
├── scripts/          # PowerShell ops, map extract setup, config checks, DB migrations, seeding & verification scripts
├── ASSET_LICENSES.md # Complete licensing, SHA-256 & perceptual dHash ledger for all 18 Web/Mobile photos
├── CODE_OF_CONDUCT.md
├── CONTRIBUTING.md
└── SECURITY.md
```

## Four Docker Compose Operating Modes (`name: film-lab`)

```powershell
# Mode 1 — CORE (8 containers: Gateway, Web, Postgres, Apache Kafka KRaft, Profile, Lab, Order, Workflow)
docker compose --project-directory . -p film-lab -f docker-compose.yml up -d --wait

# Mode 2 — FULL (17 containers: all 13 Business Microservices + Gateway + Web + Postgres + Apache Kafka KRaft)
docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml up -d --wait

# Mode 3 — DEBUG (adds 127.0.0.1 loopback host ports for Postgres 5432 & Kafka 9092)
docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/debug.yml up -d --wait

# Mode 4 — CLOUD HYBRID (Supabase Postgres + Supabase Auth JWKS + Gemini API; ALLOW_DEV_JWT_FALLBACK=false)
docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml up -d --no-deps api-gateway frontend profile lab order workflow media payment logistics marketplace community review ai notification platform-operations kafka
```

## Quick Start & Verification (Windows PowerShell)

```powershell
# Inspect live 17-container status, health, CPU & RAM
powershell -ExecutionPolicy Bypass -File .\scripts\status.ps1

# Audit .env & Cloud secret readiness safely (redacted output)
powershell -ExecutionPolicy Bypass -File .\scripts\check-config.ps1

# Run full Enterprise DevSecOps security scan (npm audit, Gitleaks, Semgrep SAST, Trivy FS/IaC/Image, SBOM)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Quick
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Full

# Provision local self-hosted regional PMTiles map archive & OFL Noto Sans fonts (once before first Docker startup)
powershell -ExecutionPolicy Bypass -File .\scripts\setup-map-assets.ps1

# Run PostgreSQL migrations & idempotent demo data seed
powershell -ExecutionPolicy Bypass -File .\scripts\migrate.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\seed.ps1

# Run full automated quality, asset, Playwright & Apache Kafka resilience suites
powershell -ExecutionPolicy Bypass -File .\scripts\verify-all.ps1
node testing\scripts\audit-image-assets.mjs
node testing\scripts\verify-kafka-resilience.mjs
node testing\playwright\e2e.mjs
powershell -ExecutionPolicy Bypass -File .\testing\scripts\run-newman.ps1
powershell -ExecutionPolicy Bypass -File .\testing\scripts\verify-db-backup-restore.ps1
```

## Default Local Endpoints

- **React Web Portal:** `http://localhost:5173`
- **API Gateway Health:** `http://localhost:3000/health`
- **Unified OpenAPI / Swagger:** `http://localhost:3000/docs`
- **Apache Kafka Bootstrap (Mode 3 DEBUG only):** `127.0.0.1:9092` (internal cluster listener: `kafka:29092`)

## AI Capabilities & Scientific Honesty

- **5 FilmLab AI Modules (`ai` service `:3011`):** Grounded RAG Photography Assistant (Gemini Free Tier + extractive offline fallback + prompt-injection defense), Hard-Constraint Lab Recommender, Hybrid Semantic Search (`768d pgvector` + `64d` cosine fallback + lexical token coverage), Photography Knowledge Graph (`16` entities / `25` canonical relations), and consent-gated Scan Quality Assessment (`403` when unconsented).
- **Explicit Scope Boundaries:** Scan quality evaluation executes deterministic sharpness/exposure heuristics (`HEURISTIC_IMAGE_PROCESSING`); deep-learning `ONNX_MODEL_INFERENCE` and real-world human-labeled accuracy benchmarks remain **`NOT_EVALUATED`**. Payments and pickup logistics run explicitly labeled **Sandbox** simulations.

## Continuous Integration, Security & Known External Gates

- **Workflows:** [ci.yml](.github/workflows/ci.yml) (`backend`, `frontend` + `audit-image-assets.mjs`, `mobile`, `docker-validate`) and [devsecops-2026.yml](.github/workflows/devsecops-2026.yml) (`secrets-audit`, `sast-semgrep`, `sca-and-sbom`, `iac-and-container-security` across `api-gateway`, `frontend`, `kafka`, `security-regression-tests`).
- **Governance:** See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md), and [ASSET_LICENSES.md](ASSET_LICENSES.md). Repository license terms remain to be assigned explicitly by the owner.
- **Honest External Boundaries:** Remote Supabase schema parity vs local Docker Postgres migrations, Snyk Code org enablement, residual upstream OS CVEs inside the PostgreSQL base image, legal sign-off on `/privacy` & `/terms`, and physical Android/iOS runs are tracked explicitly in [RELEASE_READINESS_REPORT.md](docs/09-testing/RELEASE_READINESS_REPORT.md).

## Key Documentation & Engineering Reports

- Final Engineering Summary: [FINAL_ENGINEERING_REPORT.md](docs/06-project-management/FINAL_ENGINEERING_REPORT.md)
- Release Readiness Assessment: [RELEASE_READINESS_REPORT.md](docs/09-testing/RELEASE_READINESS_REPORT.md)
- Apache Kafka Migration Report: [KAFKA_MIGRATION_REPORT.md](docs/02-architecture/KAFKA_MIGRATION_REPORT.md)
- Kafka Failure & Recovery Report: [KAFKA_FAILURE_RECOVERY_REPORT.md](docs/02-architecture/KAFKA_FAILURE_RECOVERY_REPORT.md)
- Event Catalog & AsyncAPI Spec: [EVENT_CATALOG.md](docs/02-architecture/EVENT_CATALOG.md) & [asyncapi-filmlab.yaml](docs/02-architecture/asyncapi-filmlab.yaml)
- UI/UX Design System & Asset Licenses: [DESIGN.md](DESIGN.md), [UI_UX_DESIGN_SYSTEM.md](docs/03-system-design/UI_UX_DESIGN_SYSTEM.md), [ASSET_LICENSES.md](ASSET_LICENSES.md)
- AI/ML Validation Report: [AI_VALIDATION_REPORT.md](docs/10-ai-research/AI_VALIDATION_REPORT.md)
- Full Business Flow Test Report: [FULL_BUSINESS_FLOW_TEST_REPORT.md](docs/09-testing/FULL_BUSINESS_FLOW_TEST_REPORT.md)
- Security Validation Report: [SECURITY_VALIDATION_REPORT.md](docs/08-security/SECURITY_VALIDATION_REPORT.md)
- Performance Comparison Report: [PERFORMANCE_COMPARISON_REPORT.md](docs/09-testing/PERFORMANCE_COMPARISON_REPORT.md)
- Architecture Decisions (`ADR-001..ADR-012`): [ARCHITECTURE_DECISIONS.md](docs/02-architecture/ARCHITECTURE_DECISIONS.md)
- Project Status & Repository Tree: [PROJECT_STATUS.md](docs/06-project-management/PROJECT_STATUS.md), [PROJECT_TREE.txt](docs/06-project-management/PROJECT_TREE.txt)
