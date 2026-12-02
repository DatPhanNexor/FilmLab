# SECURITY ARCHITECTURE & THREAT MODEL — FILMLAB

**Framework Alignment:** OWASP API Security Top 10 (2023) & Security-by-Design

---

## 1. OWASP API Security Top 10 Control Matrix

| OWASP Risk | FilmLab Threat Scenario | Implemented Control | Verification Status |
|---|---|---|---|
| **API1: BOLA** | Customer A reads Customer B's profile, order, or workflow timeline | Ownership check (`order.customerId === actor.userId`) + Lab membership verification in `profile`, `order`, `workflow` | **PASS** (Automated E2E negative tests) |
| **API2: Broken Auth** | Expired JWT, forged signature, missing Bearer token | `jose` cryptographic verification (`exp`, signature, issuer) in `JwtTokenVerifier`; rejects unsigned/forged/expired tokens with `401` | **PASS** (Automated E2E negative tests) |
| **API3: BOPLA / Mass Assignment** | Customer submits `{ role: "ADMIN" }` to `PUT /profiles/me` or `{ totalAmountVnd: 1 }` to `POST /orders` | Strict `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`; authoritative server-side Lab price lookup | **PASS** (Automated E2E negative tests) |
| **API4: Unrestricted Resource Consumption** | Flood/DDoS against API Gateway or oversized pagination/roll count | `@nestjs/throttler` rate limiting (`120 req/min`), max `limit=100`, max `50` rolls per order, fetch timeouts (`5s`/`10s`) | **PASS** (Config & DTO enforced) |
| **API5: BFLA** | Customer calls `PATCH /admin/labs/:id/approve` or `PATCH /admin/users/:id/role`; Staff approves Lab | `@Roles()` + `RolesGuard` enforced independently in every microservice (defense in depth) | **PASS** (Automated E2E negative tests) |
| **API6: Unrestricted Business Flow** | Duplicate order confirmation creating duplicate `film_jobs`, or skipping darkroom stages | Strict `OrderStatus` and `FilmJobStage` state machines (`409 Conflict`), `Idempotency-Key`, Inbox `processed_events` deduplication | **PASS** (Automated E2E negative tests) |
| **API7: SSRF** | User-supplied URL fetched by server | No user-supplied URLs fetched; internal service URLs configured strictly via env | **PASS** (Code audit) |
| **API8: Security Misconfiguration** | Stack trace leakage, open CORS, public DB/Kafka ports | `helmet()`, strict `CORS_ALLOWED_ORIGINS`, RFC 9457 `ProblemDetailsExceptionFilter` without stack traces, Docker binds Postgres/Kafka to `127.0.0.1` in `debug.yml` only | **PASS** (Code & Compose audit) |
| **API9: Improper Inventory** | Shadow/unversioned endpoints | Versioned `/api/v1/*` routes only; internal endpoints under `/internal/*` protected by HMAC `x-internal-service-token` | **PASS** |
| **API10: Unsafe Consumption** | Compromised downstream payload or AI prompt injection | Timeout-bounded `fetch`, JSON schema validation on Apache Kafka events (malformed -> redacted `.dlq`), AI prompt-injection (`detectPromptInjection`) & approved-KB-only controls | **PASS** |

---

## 2. Privacy & Secrets Protection
- Structured logger (`backend/libs/observability`) automatically redacts `authorization`, `password`, `token`, `secret`, `pickupAddress`, `scanUrl`, `paymentSecret`, and `x-internal-service-token`.
- Zero secrets in `VITE_*` variables or committed `.env` / Postman files.
- Phase 2 private film scans stored exclusively in private Supabase Storage buckets accessed via short-lived signed URLs, never transmitted to external AI providers without explicit user consent.
