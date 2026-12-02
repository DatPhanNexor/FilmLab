# FilmLab Security Validation & DevSecOps Closure Report (VNext)

**Audit Date:** 2026-12-02
**Target Scope:** `13` Business Microservices (`:3001`–`:3013`) + `1` API Gateway (`:3000`) + `frontend` (`:5173`) + `postgres:pg16-patched` + **`apache/kafka:4.4.0` KRaft (`filmlab-kafka:4.4.0-patched`)**
**Evidence Artifacts:** [security-scan-summary.json](../../testing/reports/security/security-scan-summary.json) · [SECURITY_TEST_REPORT.md](SECURITY_TEST_REPORT.md) · [OWASP_ASVS_MATRIX.md](OWASP_ASVS_MATRIX.md) · [THREAT_MODEL.md](THREAT_MODEL.md)

---

## 1. Zero-Suppression DevSecOps Policy Verification

All local and CI DevSecOps gates operate **without suppression or gate-bypass flags**:
- Zero occurrences of `# nosemgrep`, `// snyk-ignore`, `// ggignore`, `@ts-nocheck`, `continue-on-error: true`, or Trivy `--ignore-unfixed`.
- Live test scripts requiring temporary dev tokens (`ALLOW_DEV_JWT_FALLBACK=true`) restore `ALLOW_DEV_JWT_FALLBACK=false` inside `try/finally` and assert `RESTORED_DEV_TOKEN_HTTP_CODE=403`.

---

## 2. Container & Infrastructure Vulnerability Closure (`Trivy` Image + IaC)

Latest live container & CI security sweep in [security-scan-summary.json](../../testing/reports/security/security-scan-summary.json) (`2026-12-02T14:01:37+07:00`) and rebuilt `film-lab-frontend` image scan ([trivy-img-film-lab-frontend.json](../../testing/reports/security/trivy-img-film-lab-frontend.json), `2026-12-02T13:59:01+07:00`):

| Image / Target | Status | `HIGH/CRITICAL` | Hardening Applied & Evidence |
|---|---|---|---|
| **`trivy-iac-config`** (`infrastructure/`) | **PASS** | **`0`** (`exit=0`) | Read-only rootfs (`frontend` + services + read-only `/maps:ro` bind), `cap_drop: ALL`, `no-new-privileges:true`, loopbacks only |
| **`film-lab-api-gateway` + `13` Business Services (`14` images)** | **PASS** | **`0`** | `node:24.18.0-alpine` (`backend.Dockerfile` LF normalized via `.gitattributes`), `apk update && apk upgrade --no-cache`, pruned devDeps, stripped `npm`/`corepack`/`yarn`, non-root `USER filmlab` |
| **`film-lab-frontend`** (`nginx` on `alpine:3.23`) | **PASS** | **`0`** | Minimal `alpine:3.23.8` Nginx, non-root `USER nginx`, `read_only: true`, hardened CSP (`script-src 'self'`, `worker-src 'self' blob:`, `child-src 'self' blob:`, `font-src 'self' data:`, removed external Google Fonts & `tile.openstreetmap.org`), `COOP`/`CORP`/`COEP` |
| **`filmlab-kafka:4.4.0-patched`** (`apache/kafka:4.4.0`) | **PASS** | **`0`** | `apk update && apk upgrade --no-cache`, replaced upstream `lz4-java-1.11.2.jar` -> `1.11.4.jar` and `snappy-java-1.11.10.7.jar` -> `1.11.10.9.jar` with SHA-256 verification, non-root `USER appuser` (LF normalized via `.gitattributes`) |
| **`filmlab-postgres:pg16-patched`** (`pgvector/pgvector:pg16`) | **WARN** (`0` fixable) | **`113`** | Rebuilt `gosu` (`26` CVEs eliminated) + upgraded Debian pkgs (`145 -> 113`); `113` upstream unfixed Debian `12.15` OS CVEs (`FixedVersion = NONE`), non-root `USER postgres`, zero exposed host port in Core/Full modes |

**Total Clean Container Ratio:** **`16/17` containers (`100%` of Node microservices, API Gateway, Web Frontend, and Apache Kafka KRaft) have `0` `HIGH/CRITICAL` CVEs.**

---

## 3. SAST, Secret Scanning, Dependency SCA, Workflow & SBOM Gates

| Gate | Command / Tool | Result | Notes & Scope |
|---|---|---|---|
| **Backend SCA** | `npm audit --omit=dev` | **PASS (`0` CVEs)** | Includes `kafkajs@2.2.4`; legacy `amqplib` + `@types/amqplib` removed |
| **Frontend SCA** | `npm audit --omit=dev` | **PASS (`0` CVEs)** | Replaced `leaflet` with `maplibre-gl` + `pmtiles` + `@protomaps/basemaps`; clean production graph |
| **SAST Rules & Scan** | `semgrep --test` & Semgrep SAST | **PASS (`5/5`, `0` findings)** | Custom FilmLab rules (`5/5`) + `131` SAST rules across `946` targets (`findings=0` after `.gitattributes` LF Dockerfile normalization) |
| **Filesystem Scan** | `trivy fs .` | **PASS (`exit=0`)** | Zero unignored CRITICAL/HIGH vulns or misconfigs |
| **CycloneDX SBOM** | Trivy CycloneDX export | **PASS** | Software Bill of Materials generated under `testing/reports/security/sbom/` |
| **GitHub Actions Lint** | `actionlint` | **PASS (`0` errors/warnings)** | Verified `.github/workflows/ci.yml` and `.github/workflows/devsecops-2026.yml` on PR `#19` |
| **Secret Scanning (Git)** | `gitleaks git` | **PASS (`0` leaks)** | `27` commits scanned; zero committed secrets across git history |
| **Secret Scanning (Dir)** | `gitleaks dir` | **LOCAL `.env` ONLY (`8` keys)** | All `8` detections reside strictly inside gitignored local `.env` (`0` in tracked repository files; `.env` is absent in CI runners) |

---

## 4. Runtime Authorization, Tenancy & Privacy Controls Verified Live

Live gateway probes ([live-runtime-report.json](../../testing/reports/docker/live-runtime-report.json), [playwright-report.json](../../testing/reports/frontend/playwright-report.json), [synthetic-eval-results.json](../../testing/reports/ai/synthetic-eval-results.json)):
1. **Dev-Token Endpoint Fail-Closed:** `POST /api/v1/auth/dev-token` returns **`HTTP 403`** by default when `ALLOW_DEV_JWT_FALLBACK=false`.
2. **RBAC & BFLA Enforcement:** Customer self-elevation attempt -> `HTTP 400`; non-admin accessing admin endpoints -> `HTTP 403`; role-gated Playwright portal routes redirect/block unauthorized actors across `5` tested roles.
3. **BOLA / Cross-Tenant Lab Isolation & Authoritative Pricing:** Tenant B (`EXPERT` owning Hanoi lab) attempting to confirm Tenant A's Saigon order -> `HTTP 403`; tampered client prices rejected `HTTP 400`.
4. **AI Privacy & Prompt Injection Defense:** `POST /api/v1/ai/cv/scan-quality` enforces `aiConsent: true` (`HTTP 403` when `false`, `201` when `true`); RAG assistant wraps retrieved documents in `<UNTRUSTED_RETRIEVED_CONTEXT>` and passed prompt-injection probe (`promptInjectionBlocked: true`).
5. **Kafka DLQ Redaction:** Fault-injection probe verified `pickupAddress` and `password` are scrubbed (`[REDACTED]`) before writing dead-letter records to `.dlq` topics (`dlqScrubbedSecrets: true`).
6. **PostgreSQL Least Privilege:** All `13` runtime `svc_<schema>` roles remain isolated without superuser (`usesuper = f`) and cross-schema SQL denied (`permission denied`).
