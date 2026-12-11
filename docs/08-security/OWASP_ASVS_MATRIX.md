# OWASP ASVS 5.0.0 Verification Matrix — FilmLab Enterprise AI Platform

**Target Baseline:** OWASP Application Security Verification Standard (ASVS) **5.0.0** — **Level 2 Target** (Web, API Microservices, Mobile, Container & DevSecOps)
**Scope:** API Gateway (`:3000`), 13 Business Microservices (`:3001`–`:3013`), React Web Portal (`frontend/`), Flutter Mobile (`mobile/`), PostgreSQL 16 (13 isolated schemas), Apache Kafka `4.4.0` KRaft, Docker Compose & GitHub Actions DevSecOps.

> **Scientific Honesty Rule:** Requirements satisfied purely by local architecture/code controls without live cloud TLS/external IdP/SMTP adapters are marked `PARTIAL` or `CLOUD_PENDING` with exact gap explanations rather than fabricated full passes. `V17` (WebRTC) is marked `N/A` because FilmLab uses synchronous REST + asynchronous Apache Kafka without WebRTC signaling/media servers.

---

## Summary by ASVS 5.0.0 Chapter (`V1`–`V17`)

| Chapter | Domain | Assessed Controls | Verified (`PASS`) | Partial / Cloud-Pending | `N/A` |
|---|---|---|---|---|---|
| **V1** | Encoding and Sanitization | 4 | 4 | 0 | 0 |
| **V2** | Validation and Business Logic | 4 | 4 | 0 | 0 |
| **V3** | Web Frontend Security | 4 | 3 | 1 | 0 |
| **V4** | API and Web Service | 3 | 3 | 0 | 0 |
| **V5** | File Handling | 4 | 3 | 1 | 0 |
| **V6** | Authentication | 3 | 1 | 2 | 0 |
| **V7** | Session Management | 3 | 1 | 2 | 0 |
| **V8** | Authorization | 4 | 4 | 0 | 0 |
| **V9** | Self-contained Tokens | 4 | 4 | 0 | 0 |
| **V10** | OAuth and OIDC | 2 | 1 | 1 | 0 |
| **V11** | Cryptography | 4 | 4 | 0 | 0 |
| **V12** | Secure Communication | 3 | 1 | 2 | 0 |
| **V13** | Configuration | 4 | 4 | 0 | 0 |
| **V14** | Data Protection | 4 | 4 | 0 | 0 |
| **V15** | Secure Coding and Architecture | 4 | 3 | 1 | 0 |
| **V16** | Security Logging and Error Handling | 4 | 3 | 1 | 0 |
| **V17** | WebRTC | 1 | 0 | 0 | 1 |

---

## Detailed Control Mapping (`V1`–`V17`)

| ASVS 5.0.0 ID | Level | Control Requirement (Summary) | Status | FilmLab Control & Exact Code / Runtime Evidence | Gap / Production Condition |
|---|---|---|---|---|---|
| **V1.2.1** | L1 | Context-appropriate output encoding in HTML/HTTP responses | `PASS` | React 19 JSX auto-escaping; zero `dangerouslySetInnerHTML`/`innerHTML`/`eval` across `frontend/src/`; RFC 9457 `application/problem+json` error serializer in `backend/libs/common/src/index.ts`. | — |
| **V1.2.2** | L1 | Safe URL construction & disallowed `javascript:` / `data:` execution | `PASS` | React links static/encoded via `encodeURIComponent`; Nginx strict CSP `script-src 'self'` + `base-uri 'self'`; `geminiModel` encoded with `encodeURIComponent`. | — |
| **V1.2.4** | L1 | Parameterized SQL queries protecting against SQL injection | `PASS` | Prisma 7 typed ORM (`profile`, `lab`, `order`, `workflow`) + 100% static SQL strings with `$1..$N` bindings across all Phase 2 services (`media`, `marketplace`, `ai`, etc.); enforced by custom Semgrep rules `filmlab-sql-template-literal-query` & `filmlab-sql-raw-unsafe-prisma`. | — |
| **V1.3.2** | L1 | Avoid `eval()` or dynamic code execution | `PASS` | Zero `eval`, `new Function`, or shell string execution in `backend/` & `frontend/`; confirmed by Semgrep SAST + codebase pattern scan. | — |
| **V2.1.1** | L1 | Input validation rules defined and enforced | `PASS` | DTOs using `class-validator` + global `createCommonValidationPipe({ whitelist: true, forbidNonWhitelisted: true, enableImplicitConversion: false })` across all microservices (`backend/libs/common/src/index.ts`). | — |
| **V2.2.1** | L1 | Positive/range validation enforcing business expectations | `PASS` | Integer VND checks (`@IsInt()`, `@Min(1000)` / `@Min(1)`), strict `ORDER`/`JOB_STAGE` state transitions, bounded pagination (`limit <= 100`), bounded body sizes (`1mb` JSON, `64kb` URL-encoded). | — |
| **V2.2.2** | L1 | Server-side enforcement at trusted service layer | `PASS` | Authoritative Lab prices fetched server-side by `OrderService` (`unit_price_vnd` snapshot); client `totalAmountVnd: 1` tampering rejected (`400 Bad Request` verified in Newman & Jest). | — |
| **V2.2.3** | L2 | Logical consistency across combined data fields | `PASS` | `OrderService` rejects `deliveryMethod: PICKUP` without `pickupAddress`; `WorkflowService` enforces sequential 8-stage state machine; `MediaService` checks filename extension vs MIME type and magic bytes. | — |
| **V3.2.1** | L1 | Browser protections preventing unsafe MIME sniffing / framing | `PASS` | `infrastructure/docker/web.Dockerfile` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` (`frame-ancestors 'none'`). `helmet()` active across NestJS apps. | — |
| **V3.2.2** | L1 | Text rendered safely without raw HTML injection | `PASS` | Zero raw HTML sinks; externalized `/theme-init.js` enables strict `script-src 'self'` without `'unsafe-inline'` scripts. | — |
| **V3.3.1** | L1 | Cookie `Secure` flag & prefix hygiene | `PASS` | Stateless Bearer JWT architecture; no session cookies issued by Gateway or microservices. | — |
| **V3.3.4** | L2 | HttpOnly protection if cookies store session tokens | `PARTIAL` | Web client currently stores Bearer token in `localStorage` (`frontend/src/api/httpClient.ts`) for SPA local dev + cross-port `:5173 -> :3000`; mobile uses `FlutterSecureStorage` (`mobile/lib/core/network/api_client.dart`). | Migrate Web SPA auth to HttpOnly/Secure BFF cookies or short-lived memory token with PKCE refresh in public SaaS deployment. |
| **V4.1.1** | L1 | Accurate `Content-Type` header on HTTP responses | `PASS` | Express/NestJS sets `application/json` / `application/problem+json`; Gateway preserves downstream `content-type`; Nginx serves `X-Content-Type-Options: nosniff`. | — |
| **V4.1.3** | L2 | Intermediary proxy header handling hardened | `PASS` | Express `trust proxy` defaults to `false` (configurable hop count via `TRUST_PROXY_HOPS` in `backend/libs/configuration`), preventing forged `X-Forwarded-For` throttle bypass. | — |
| **V4.2.1** | L2 | HTTP request smuggling / path traversal boundary enforcement | `PASS` | `GatewayController.proxyRequest` rejects `..`, `\\`, `%2e`, CRLF/NUL in `originalUrl`; explicit upstream host allowlist via configured service URLs + 10s `AbortSignal` timeout; HTTP server `headersTimeout=10s`, `requestTimeout=30s`. | — |
| **V5.1.1** | L2 | Permitted file types, extensions, and sizes documented & bounded | `PASS` | `UploadScanDto` permits only `image/jpeg`, `image/png`, `image/tiff` up to `50 MB` (`MAX_SCAN_BYTES = 50 * 1024 * 1024`) and bounds image dimensions (`<= 25000px`). | — |
| **V5.2.1** | L1 | Reject files exceeding size threshold before resource exhaustion | `PASS` | `@Max(52428800)` DTO check + `BadRequestException` check in `MediaService`; HTTP JSON body limited to `1mb` cleanly. | — |
| **V5.2.2** | L1 | Validate uploaded content matches declared type (magic bytes) | `PASS` | `sanitizeSafeFileName` + `verifyImageMagicBytes` (`JPEG FFD8FF`, `PNG 89504E47`, `TIFF II*/MM*`) enforced in `backend/libs/common/src/index.ts` & `MediaService`. | — |
| **V5.3.2** | L1 | Never construct file storage paths from raw user filenames | `PARTIAL` | `MediaService` generates UUID key + normalized `sanitizeSafeFileName` and offers HMAC-signed `POST /api/v1/media/scans/upload-session` (up to `50 MB` bypassing Gateway `1 MB` JSON limit). | Real binary `PUT` transfer to Supabase Storage bucket `film-scans-private` awaits live `SUPABASE_SERVICE_ROLE_KEY`. |
| **V6.1.1** | L1 | Rate limiting and anti-automation on API & auth paths | `PASS` | `@nestjs/throttler` on API Gateway (`120 req/min/IP` HTTP `429` verified under k6 30-VU burst); dev token endpoint disabled cleanly in production. | Add fine-grained per-route auth rate limiting at Cloudflare/Ingress edge in cloud deployment. |
| **V6.1.3** | L2 | Document multiple auth pathways & security equivalency | `PASS` | Auth pathways documented in `.github/SECURITY.md` & `docs/07-devops/SUPABASE_SETUP_GUIDE.md`; `NODE_ENV=production` fail-closed blocks `ALLOW_DEV_JWT_FALLBACK` and rejects `dev-token` (`403`). | — |
| **V6.2.1** | L1 | User password policy (>=8 / >=15 chars) | `CLOUD_PENDING` | Passwords are managed exclusively by **Supabase Auth** (`GoTrue`); FilmLab stores zero user password hashes locally. | Enforce >=12/15-char + breached password checks in Supabase Auth dashboard settings before launch. |
| **V7.2.1** | L1 | Backend verifies session tokens authoritatively | `PASS` | Every downstream microservice independently runs `JwtAuthGuard` or verifies HMAC-signed `x-internal-actor` headers with `60s` replay window. | — |
| **V7.1.1** | L2 | Session inactivity/absolute timeout documented | `CLOUD_PENDING` | Local dev tokens issue `8h` expiry; production JWT expiry & refresh rotation governed by Supabase Auth project settings. | Configure short access JWT TTL (`<= 15m`–`1h`) + refresh token reuse detection in Supabase. |
| **V7.1.3** | L2 | Federated sign-out / revocation hygiene | `CLOUD_PENDING` | Frontend clears `localStorage`, Flutter clears `FlutterSecureStorage`; full server session revocation occurs via Supabase Auth API when configured. | — |
| **V8.1.1** | L1 | Authorization rules documented and role-restricted | `PASS` | Explicit RBAC roles (`CUSTOMER`, `LAB_OWNER`, `STAFF`, `EXPERT`, `DELIVERY_PARTNER`, `ADMIN`) documented and enforced via `@Roles(...)` + `RolesGuard`. | — |
| **V8.2.1** | L1 | Function-level access control enforced per endpoint | `PASS` | Admin endpoints (`/admin/labs/:id/approve`, `/admin/users/:id/role`, `/community/articles/:id/approve-kb`, `/payments/:id/refund`, `/platform/disputes` list/resolve) reject non-admin callers with `403`. | — |
| **V8.2.2** | L1 | Data-specific ownership & multi-tenant isolation | `PASS` | Owner-only signed scan URLs & notifications, lab-member scoping on orders/workflows, and tenant-scoped lab scan upload check (`actor.labIds`) verified by BOLA/cross-tenant tests. | — |
| **V8.3.1** | L1 | Authorization enforced on backend service layer | `PASS` | Every microservice runs `APP_GUARD: JwtAuthGuard` + `RolesGuard` independently (not solely at API Gateway). | — |
| **V9.1.1** | L1 | Self-contained tokens validated via cryptographic signature | `PASS` | `jose.jwtVerify()` validates signatures before trusting any claims (`backend/libs/auth/src/index.ts`). | — |
| **V9.1.2** | L1 | Cryptographic algorithm allowlist enforced | `PASS` | Explicit `algorithms: ['HS256']` (symmetric) and `['RS256', 'ES256']` (JWKS) enforced; `alg=none` rejected and verified by `security-hardening.spec.ts`. | — |
| **V9.1.3** | L1 | Token key material loaded strictly from pre-configured trusted sources | `PASS` | Loaded solely from env (`SUPABASE_JWT_SECRET`, `https://` `SUPABASE_JWKS_URL`, or strong `>=32`-char `INTERNAL_SERVICE_SECRET` in production). | — |
| **V9.2.1** | L1 | Validity time span (`exp` / timestamp) checked | `PASS` | `jose` enforces `exp`/`nbf`; internal HMAC headers & payment webhook timestamps enforce strict replay windows (`60s` / `300s`). | — |
| **V10.1.1** | L2 | Minimal token exposure between components | `PASS` | Only signed compact `x-internal-actor` metadata passes Gateway -> downstream services alongside caller Bearer token where required; external `GEMINI_API_KEY` stays strictly in `ai` container. | — |
| **V10.3.1** | L2 | Audience (`aud`) & Issuer (`iss`) validation support | `PARTIAL` | `SUPABASE_AUDIENCE` & `SUPABASE_URL/auth/v1` issuer wired across all 13 services + Gateway via `AuthVerifierOptions`; active once real `SUPABASE_*` env values are supplied. | Set `SUPABASE_URL`, `SUPABASE_JWKS_URL`, `SUPABASE_AUDIENCE` in cloud `.env`. |
| **V11.1.1** | L2 | Key management lifecycle & rotation policy documented | `PASS` | Cryptographic secret scopes, generation rules, and rotation requirements documented in `.github/SECURITY.md` & `EXTERNAL_ACCOUNTS_AND_CREDENTIALS.md`; fail-closed checks reject default/short keys in production. | — |
| **V11.2.1** | L2 | Industry-validated crypto libraries only (no custom crypto) | `PASS` | `node:crypto` (`createHmac('sha256')`, `timingSafeEqual`, `randomUUID`, `randomBytes`), Web Crypto (`crypto.getRandomValues`), and `jose` used exclusively; eliminated `Math.random()` in ID/slug/orderCode generation. | — |
| **V11.2.2** | L2 | CSPRNG & constant-time MAC verification | `PASS` | Timing-safe comparisons (`timingSafeEqual`) enforced for all HMAC checks (`verifyInternalActorHeaders`, `verifyInternalServiceToken`, `PaymentService.processSandboxWebhook`). | — |
| **V11.2.3** | L2 | Minimum 128-bit cryptographic strength enforced | `PASS` | SHA-256 / HS256 / RS256 / ES256 primitives; production config enforces `>= 32`-char `INTERNAL_SERVICE_SECRET`. | — |
| **V12.1.1** | L1 | Modern TLS 1.2/1.3 external connectivity | `CLOUD_PENDING` | Edge TLS 1.2/1.3 configured at cloud ingress/CDN (`docs/07-devops/CLOUD_DEPLOYMENT.md`); Android `network_security_config.xml` fails closed on non-loopback HTTP. | Local Docker stack uses `http://localhost`; public deploy MUST terminate HTTPS edge TLS. |
| **V12.2.1** | L1 | External HTTPS enforced for clients | `CLOUD_PENDING` | Mobile Android manifest disables global cleartext (`cleartextTrafficPermitted="false"`) except `10.0.2.2` / `localhost` / `127.0.0.1` loopback dev hosts; Gemini uses HTTPS. | Configure HSTS & HTTPS redirect on cloud domain ingress. |
| **V12.3.1** | L2 | Encrypted transport to external cloud services | `PASS` | External Gemini API (`https://generativelanguage.googleapis.com`) and Supabase JWKS (`https://`) enforce HTTPS-only connections. | Enable `sslmode=require` / TLS+SASL (`KAFKA_SSL=true`) for cloud PostgreSQL and managed Kafka. |
| **V13.1.1** | L2 | Service communication & dependency allowlist documented | `PASS` | 13 microservice ports (`3001`–`3013`), internal Docker bridge (`filmlab-net`), and external dependencies (Supabase/Gemini) documented & bound explicitly. | — |
| **V13.2.1** | L2 | Service-to-service trust authenticated | `PASS` | Internal calls (`order -> lab`, `workflow -> lab`, `gateway -> services`) enforce `signInternalServiceToken` / `signInternalActorHeaders` HMAC-SHA256 verification. | — |
| **V13.2.3** | L2 | No hardcoded production secrets or default credentials | `PASS` | `.env.example` placeholders only; `NODE_ENV=production` refuses boot with local/default secret; verified by Gitleaks offline history + working-tree scans. | Rotate `POSTGRES_PASSWORD`, `INTERNAL_SERVICE_SECRET`, and configure `KAFKA_SASL_PASSWORD` before cloud rollout. |
| **V13.2.5** | L2 | Host/service egress & database isolation | `PASS` | `004` + `005` SQL migrations enforce 13 isolated schemas with 13 dedicated non-superuser `svc_<schema>` runtime `LOGIN` roles (explicit cross-schema `REVOKE ALL`, verified live `permission denied`); base `docker-compose.yml` publishes zero DB/RMQ ports; all `17/17` containers run non-root. | In Cloud Hybrid (`cloud.yml`), provision corresponding per-service Supabase/Postgres least-privilege connection strings when moving beyond Session Pooler starter role. |
| **V14.2.1** | L1 | Sensitive secrets/tokens never placed in URL query strings | `PASS` | Updated `ConfigurableAiProvider` (`ai-provider.ts`) to pass `GEMINI_API_KEY` solely via `x-goog-api-key` header instead of `?key=` query string; verified by Semgrep rule `filmlab-gemini-apikey-in-url`. | Note `signed-url` returns HMAC-signed path signatures (`sig=`), not raw user secrets or JWTs. |
| **V14.2.2** | L2 | Prevent caching / backup leakage of sensitive data | `PASS` | `android:allowBackup="false"` in `AndroidManifest.xml`; Nginx sets `Cache-Control: no-store` on HTML and `COOP`/`CORP`/`COEP` headers; `vite build.sourcemap: false` prevents source leaks. | Add `Cache-Control: no-store` middleware on auth/payment JSON responses when deploying behind shared edge CDNs. |
| **V14.2.3** | L2 | Sensitive private scan data withheld from external AI without consent | `PASS` | `ScanQualityAnalyzer` (`ai-engines.ts` & `AiController`) strictly blocks unconsented scans (`403 PRIVACY_CONSENT_REQUIRED`). | — |
| **V14.1.1** | L2 | Data classification documented | `PASS` | Sensitive keys (`password`, `token`, `pickupAddress`, `scanUrl`, `paymentSecret`, `x-filmlab-signature`, `gemini_api_key`) classified & redacted in `StructuredLogger` (`backend/libs/observability/src/index.ts`); `run-newman.ps1` auto-redacts generated JWTs. | — |
| **V15.1.1** | L1 | 3rd-party dependency remediation policy & audit gates | `PASS` | Automated `npm audit --omit=dev --audit-level=high`, Trivy `CRITICAL,HIGH`, Dependabot (`npm`, `pub`, `github-actions`), `.snyk` policy, zero suppression bypasses. | — |
| **V15.1.2** | L2 | Software Bill of Materials (SBOM) inventory generated | `PASS` | CycloneDX JSON SBOMs generated for repository and container images under `testing/reports/security/sbom/` and automated in `.github/workflows/devsecops-2026.yml`. | — |
| **V15.2.1** | L1 | Production components free of unpatched High/Critical CVEs | `PARTIAL` | Backend `--omit=dev`: `0` CVEs; Frontend `--omit=dev` & `alpine:3.23`: `0` CVEs; Patched Apache Kafka `4.4.0` KRaft (`lz4-java 1.11.4` + `snappy-java 1.1.10.9`): `0` CVEs; all `16/17` app/web/broker images `0` HIGH/CRITICAL CVEs. `filmlab-postgres:pg16-patched` has `0` fixable CVEs (`gosu` rebuilt Go 1.26). | Upstream unfixed Debian `12.15` OS CVEs in `pgvector/pgvector:pg16` tracked cleanly in `SECURITY_VALIDATION_REPORT.md` (mitigated via internal-only network & non-root container; superseded by Supabase in cloud). |
| **V15.2.2** | L2 | Defenses against availability loss / resource exhaustion | `PASS` | Bounded `PG_POOL_MAX`, HTTP `1mb` JSON limit, Socket timeouts (`30s` / `10s`), `@nestjs/throttler` (`120/min/IP`), Compose per-container `mem_limit`, `cpus`, `pids_limit`, and Kafka consumer manual offset commit + `.dlq` backoff. | — |
| **V16.2.1** | L2 | Security logs include correlation & actor/event metadata | `PASS` | `StructuredLogger` attaches ISO timestamp, level, service, `requestId`, `correlationId`; `role_audit_logs` records role transitions cleanly. | — |
| **V16.2.5** | L2 | Sensitive data redacted prior to logging | `PASS` | `redactSensitiveData` recursively masks secrets, tokens, signatures, addresses, scan URLs, and API keys; `scripts/check-config.ps1` prints presence only. | — |
| **V16.2.4** | L2 | Machine-readable log format & error masking | `PASS` | JSON structured stdout/stderr logging + RFC 9457 `application/problem+json` masking raw unhandled stack traces and upstream network internals. | — |
| **V16.2.3** | L2 | Bounded container log rotation configured | `PARTIAL` | Docker `json-file` driver capped (`max-size: "10m"`, `max-file: "3"`); centralized SIEM/OTLP shipping (`SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`) pending cloud account config. | Configure log aggregation sink on cloud host. |
| **V17.1.1** | L2 | TURN / WebRTC IP & DTLS/SRTP isolation | `N/A` | FilmLab uses HTTP/REST APIs and Apache Kafka `4.4.0` KRaft; zero WebRTC media/signaling servers exist in architecture. | — |
