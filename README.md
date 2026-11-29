# FilmLab — Enterprise AI Platform Connecting Film Photographers with Film Processing Labs

**Nền tảng kết nối cộng đồng nhiếp ảnh phim và các Film Lab (MiniLab) tích hợp AI.**

## Repository Architecture (13 Business Microservices + 1 API Gateway)
```text
FilmLab/
├── .github/          # GitHub Actions CI pipeline (Backend, Frontend, Flutter, 4 Compose modes)
├── .vscode/          # Standardized VS Code workspace settings, ESLint/TS SDK, launch & tasks
├── backend/          # NestJS 12 Monorepo: 1 API Gateway (:3000) + 13 Business Microservices (:3001-:3013)
├── frontend/         # React 19 + Vite 8 + TypeScript + Tailwind v4 (Water & Metal, VI|EN, Light/Dark/System)
├── mobile/           # Independent Flutter 3.38.5 Android/iOS App (Riverpod + Dio + Secure Storage + VI|EN)
├── infrastructure/   # Multi-stage Dockerfiles (`docker/`) + Compose overrides (`compose/{full,debug,cloud}.yml`)
├── research/         # Reproducible AI evaluation harness, dataset manifests & model cards
├── testing/          # Postman/Newman (47 reqs / 68 assertions), Playwright E2E, k6 performance, DB/RMQ drills
├── scripts/          # PowerShell ops & verification scripts (`status.ps1`, `check-config.ps1`, `seed.ps1`, ...)
└── docs/             # Architecture, Database, API, Security, Cloud Guides, Project Management & Certification Reports
```

## Four Docker Compose Operating Modes (`name: film-lab`)
```powershell
# Mode 1 — CORE (8 containers: Gateway, Web, Postgres, RabbitMQ, Profile, Lab, Order, Workflow)
docker compose --project-directory . -p film-lab -f docker-compose.yml up -d --wait

# Mode 2 — FULL (17 containers: all 13 Business Microservices + Gateway + Web + Postgres + RabbitMQ)
docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml up -d --wait

# Mode 3 — DEBUG (adds 127.0.0.1 loopback host ports for Postgres 5432 & RabbitMQ 5672/15672)
docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/debug.yml up -d --wait

# Mode 4 — CLOUD HYBRID (Supabase Postgres + Supabase Auth JWKS + Gemini API; ALLOW_DEV_JWT_FALLBACK=false)
docker compose --project-directory . -p film-lab -f docker-compose.yml -f infrastructure/compose/full.yml -f infrastructure/compose/cloud.yml up -d --no-deps api-gateway frontend profile lab order workflow media payment logistics marketplace community review ai notification platform-operations rabbitmq
```

## Quick Start & Operations (Windows PowerShell)
```powershell
# Inspect live 13-service status, health, CPU & RAM
powershell -ExecutionPolicy Bypass -File .\scripts\status.ps1

# Audit .env & Cloud secret readiness safely (redacted output)
powershell -ExecutionPolicy Bypass -File .\scripts\check-config.ps1

# Run full Enterprise DevSecOps security scan (npm audit, Gitleaks, Semgrep SAST, Trivy FS/IaC/Image, SBOM)
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Quick
powershell -ExecutionPolicy Bypass -File .\scripts\security-scan.ps1 -Mode Full

# Idempotently seed demo data (works in both internal-only and DEBUG modes)
powershell -ExecutionPolicy Bypass -File .\scripts\seed.ps1

# Run full automated quality & runtime suites
powershell -ExecutionPolicy Bypass -File .\scripts\verify-all.ps1
powershell -ExecutionPolicy Bypass -File .\testing\scripts\run-newman.ps1
node testing\playwright\e2e.mjs
powershell -ExecutionPolicy Bypass -File .\testing\scripts\verify-db-backup-restore.ps1
node testing\scripts\verify-rabbitmq-resilience.mjs
node research\ai\evaluation\run-eval.mjs
```

## Default Local Endpoints
- **React Web Portal:** `http://localhost:5173`
- **API Gateway Health:** `http://localhost:3000/health`
- **Unified OpenAPI / Swagger:** `http://localhost:3000/docs`
- **RabbitMQ Management UI (Mode 3 DEBUG only):** `http://127.0.0.1:15672`

## Key Documentation & Certification Reports
- Release Acceptance & Audit: [RELEASE_ACCEPTANCE_REPORT.md](docs/09-testing/RELEASE_ACCEPTANCE_REPORT.md)
- Cleanup & Zero-Diagnostics Report: [REPOSITORY_CLEANUP_REPORT.md](docs/06-project-management/REPOSITORY_CLEANUP_REPORT.md)
- 13-Service Matrix: [MICROSERVICES_VERIFICATION_MATRIX.md](docs/09-testing/MICROSERVICES_VERIFICATION_MATRIX.md)
- Cloud & External Accounts: [EXTERNAL_ACCOUNTS_AND_CREDENTIALS.md](docs/07-devops/EXTERNAL_ACCOUNTS_AND_CREDENTIALS.md)
- Supabase Setup: [SUPABASE_SETUP_GUIDE.md](docs/07-devops/SUPABASE_SETUP_GUIDE.md)
- Gemini API Setup: [GEMINI_SETUP_GUIDE.md](docs/07-devops/GEMINI_SETUP_GUIDE.md)
- Security Report: [SECURITY_TEST_REPORT.md](docs/08-security/SECURITY_TEST_REPORT.md)
- OWASP ASVS 5.0.0 Matrix: [OWASP_ASVS_MATRIX.md](docs/08-security/OWASP_ASVS_MATRIX.md)
- DevSecOps Guide: [DEVSECOPS_GUIDE.md](docs/08-security/DEVSECOPS_GUIDE.md)
- Security Policy: [SECURITY.md](SECURITY.md)
- Performance Report (k6): [PERFORMANCE_REPORT.md](docs/09-testing/PERFORMANCE_REPORT.md)
- Browser E2E Report (Playwright): [BROWSER_TEST_REPORT.md](docs/09-testing/BROWSER_TEST_REPORT.md)
- Design System: [DESIGN.md](DESIGN.md)
- Project Status: [PROJECT_STATUS.md](docs/06-project-management/PROJECT_STATUS.md)
- Project Tree: [PROJECT_TREE.txt](docs/06-project-management/PROJECT_TREE.txt)
