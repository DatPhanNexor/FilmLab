# Security Policy — FilmLab Enterprise AI Platform

## Architecture & Threat Model Scope

FilmLab consists of **1 API Gateway (`:3000`)** and **13 Business Microservices (`:3001`–`:3013`)** backed by **PostgreSQL 16 (`pgvector`)** with 13 isolated schemas, **Apache Kafka 4.4.0 (KRaft)** event streaming, **React 19** web portal, and **Flutter** mobile application. We target **OWASP ASVS 5.0.0 Level 2** and **OWASP API Security Top 10 (2023)**.

## Mandatory Security Controls

### 1. Authentication, Tokens & Session Boundaries
- **Default Least Privilege:** Newly registered accounts always default to `CUSTOMER`. Self-elevation via profile updates or client claims is rejected (`400 Bad Request` / `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`).
- **JWT Algorithm & Claims Allowlist (`backend/libs/auth`):**
  - Symmetric secrets (`SUPABASE_JWT_SECRET` / dev secret): `algorithms: ['HS256']`.
  - Asymmetric JWKS (`SUPABASE_JWKS_URL`): `algorithms: ['RS256', 'ES256']`.
  - Issuer/audience validation supported; `alg=none` and malformed claims are strictly rejected.
- **Production Fail-Closed (`backend/libs/configuration`):** `NODE_ENV=production` refuses to boot if `ALLOW_DEV_JWT_FALLBACK=true` or if `INTERNAL_SERVICE_SECRET` uses any default/placeholder value or `< 32` characters.
- **Inter-Service Trust:** Gateway -> Microservice calls authenticate actor context with HMAC-SHA256 timestamped headers (`x-internal-actor`, `x-internal-ts`, `x-internal-sig`) with `60s` replay window and constant-time comparison (`timingSafeEqual`).

### 2. Authorization & Multi-Tenant Isolation
- Every protected endpoint independently enforces authentication (`JwtAuthGuard`), RBAC (`RolesGuard`), ownership checks (customer scan signed URLs, orders, notifications), and Lab tenant membership (`LAB_OWNER`/`STAFF` isolated to assigned labs).
- Money calculations use integer minor units (VND `Int`) sourced authoritatively from Lab Service with persisted snapshots.

### 3. Input Validation, SQL Injection & File Upload Defense
- **100% Static Parameterized SQL:** Database queries use Prisma ORM or static SQL strings with `$1..$N` bind parameters (zero template-literal SQL interpolation).
- **Upload Validation (`media` service):** File names reject path separators/traversal (`..`, `/`, `\`) via `sanitizeSafeFileName`, require matching allowed raster extensions (`.jpg`, `.jpeg`, `.png`, `.tif`, `.tiff`) and MIME types, enforce a `50 MB` limit, and verify magic-byte file signatures (`verifyImageMagicBytes`) plus bounded image dimensions (`<= 25000px`).

### 4. API Gateway, Web Frontend & Mobile Transport Hardening
- HTTP apps disable `x-powered-by`, default `trust proxy` to `false` (configurable via `TRUST_PROXY_HOPS`), bound JSON payloads (`1mb`) and socket timeouts (`30s` request / `10s` headers), apply Helmet headers, and mask internal exception stacks behind RFC 9457 Problem Details (`application/problem+json`).
- Web portal enforces externalized script loading (`/theme-init.js`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and strict `Content-Security-Policy` (`script-src 'self'`), with `build.sourcemap: false`.
- Android Mobile enforces `android:allowBackup="false"` and `@xml/network_security_config` denying cleartext HTTP except explicit emulator/local loopback dev hosts (`10.0.2.2`, `127.0.0.1`, `localhost`).

### 5. AI Privacy & Prompt-Injection Defense
- Private scan analysis (`POST /api/v1/ai/cv/scan-quality`) fails closed (`403 Forbidden`) unless `aiConsent: true`.
- RAG pipeline neutralizes zero-width control obfuscation, filters prompt-injection payloads and retrieved chunks, isolates `<UNTRUSTED_RETRIEVED_CONTEXT>` from `systemInstruction`, transmits Gemini credentials solely via `x-goog-api-key` HTTP header (never query string), caps tokens (`maxOutputTokens: 1024`), and scrubs token patterns from responses.

### 6. Container & Database Defense-in-Depth
- All 14 NestJS services run non-root (`USER filmlab`), `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, `/tmp` `noexec,nosuid` tmpfs, and bounded CPU/RAM/PID limits (`infrastructure/compose/` + `docker-compose.yml`).
- PostgreSQL runs additive least-privilege schema role isolation (`004_security_least_privilege.sql`) and internal-only Docker networking by default.

## Prohibited Practices (CI Enforced)
- Never commit `.env`, API keys, private keys, or customer scan assets.
- Never add `# nosemgrep`, `// snyk-ignore`, `// ggignore`, `@ts-nocheck`, `continue-on-error: true`, or `--ignore-unfixed` to hide vulnerabilities.

## Vulnerability Reporting
Do not open public GitHub issues for sensitive security vulnerabilities. Report suspected vulnerabilities directly to the project maintainers with reproduction details and impact scope.
