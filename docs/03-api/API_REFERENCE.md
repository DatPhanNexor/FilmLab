# API REFERENCE — FILMLAB ENTERPRISE AI PLATFORM

**Public Base URL (Local):** `http://localhost:3000`
**Unified OpenAPI / Swagger UI:** `http://localhost:3000/docs`
**Error Standard:** RFC 9457 (`application/problem+json`) with `type`, `title`, `status`, `detail`, `instance`, `errorCode`, `requestId`, `timestamp`.

---

## Phase 1 Core Endpoints (Implemented & E2E Verified)

### 00. API Gateway (`:3000`)
- `GET /health` — Aggregated health across core services (`profile`, `lab`, `order`, `workflow`)
- `GET /ready` — Readiness probe
- `GET /docs` — Swagger OpenAPI UI

### 01. Profile Service (`:3001`)
- `GET /api/v1/profiles/me` — Fetch/auto-provision own profile (defaults to `CUSTOMER`)
- `PUT /api/v1/profiles/me` — Update own non-role fields (`fullName`, `phone`, `avatarUrl`, `city`, `locale`, `themePref`)
- `GET /api/v1/profiles/:id` — Fetch profile by UUID (self or `ADMIN`)
- `GET /api/v1/admin/users` — List users (`ADMIN`)
- `PATCH /api/v1/admin/users/:id/role` — Change user role with audit log (`ADMIN`)

### 02. Lab Service (`:3002`)
- `GET /api/v1/labs` — Discover approved Film Labs (`city`, `search`, `filmFormat`, `processType`, `supportsPickup`, `sortBy`, `page`, `limit`)
- `GET /api/v1/labs/:id` — Film Lab detail + active services
- `POST /api/v1/labs` — Register new Film Lab (`LAB_OWNER` / `ADMIN`, starts `PENDING_APPROVAL`)
- `PATCH /api/v1/labs/:id` — Update Lab profile (`LAB_OWNER` / `ADMIN`)
- `GET /api/v1/labs/:id/services` — List service packages & integer VND prices
- `POST /api/v1/labs/:id/services` — Create service package (`LAB_OWNER` / `ADMIN`)
- `PATCH /api/v1/labs/:id/services/:serviceId` — Update service package (`LAB_OWNER` / `ADMIN`)
- `GET/POST/DELETE /api/v1/labs/:id/staff` — Manage Lab staff membership (`LAB_OWNER` / `ADMIN`)
- `PATCH /api/v1/admin/labs/:id/approve` — Approve or reject Lab (`ADMIN`)

### 03. Order Service (`:3003`)
- `POST /api/v1/orders` — Create multi-roll order (supports `Idempotency-Key`; server-side Lab price lookup & immutable snapshot)
- `GET /api/v1/orders/my` — Customer's own orders
- `GET /api/v1/orders/:id` — Order detail + items + history (owner, assigned lab member, or `ADMIN`)
- `GET /api/v1/lab/orders` — Orders for authorized Film Lab(s) (`LAB_OWNER`, `STAFF`, `ADMIN`)
- `PATCH /api/v1/orders/:id/confirm` — Confirm `PENDING` order & emit `order.confirmed.v1`
- `PATCH /api/v1/orders/:id/reject` — Reject `PENDING` order & emit `order.cancelled.v1`
- `PATCH /api/v1/orders/:id/cancel` — Cancel `PENDING` order (customer owner, lab owner, or `ADMIN`)

### 04. Workflow Service (`:3004`)
- `GET /api/v1/workflows/orders/:orderId` — List all per-roll `film_jobs` for an order
- `GET /api/v1/workflows/jobs/:jobId/history` — Stage transition audit timeline
- `PATCH /api/v1/workflows/jobs/:jobId/stage` — Advance stage along strict 8-stage state machine (`WAITING_FOR_FILM -> RECEIVED -> DEVELOPING -> WASHING -> DRYING -> SCANNING -> QC -> COMPLETED`)
- `GET /api/v1/workflows/lab/:labId` — Lab Kanban board filtered by optional `stage`

---

## Phase 2 Extended Endpoints (Implemented & Verified)
- **Media (`:3005`)**: `POST /api/v1/media/scans`, `GET /api/v1/media/scans/:id/signed-url`, `GET /api/v1/media/archive`, `GET/POST /api/v1/media/albums`
- **Payment (`:3006`)**: `POST /api/v1/payments/intents`, `GET /api/v1/payments/my`, `POST /api/v1/payments/webhooks/sandbox` (HMAC verified), `POST /api/v1/payments/:id/refund`
- **Logistics (`:3007`)**: `GET/POST /api/v1/logistics/shipments`, `PATCH /api/v1/logistics/shipments/:id/status`
- **Marketplace (`:3008`)**: `GET/POST /api/v1/marketplace/listings`, `POST /api/v1/marketplace/listings/:id/report`, `PATCH /api/v1/marketplace/listings/:id/moderate`
- **Community (`:3009`)**: `GET/POST /api/v1/community/articles`, `PATCH /api/v1/community/articles/:id/approve-kb`
- **Review (`:3010`)**: `GET/POST /api/v1/reviews`
- **AI (`:3011`)**: `POST /api/v1/ai/assistant/ask`, `POST /api/v1/ai/rag/ingest`, `POST /api/v1/ai/recommendations/labs`, `GET /api/v1/ai/knowledge-graph/neighbors`, `POST /api/v1/ai/cv/scan-quality`
- **Notification (`:3012`)**: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`
- **Platform Ops (`:3013`)**: `GET/POST /api/v1/platform/disputes`, `PATCH /api/v1/platform/disputes/:id/resolve`, `GET /api/v1/platform/reports/summary`
