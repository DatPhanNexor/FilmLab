# ROLE & PERMISSION MATRIX — FILMLAB V10

**Version:** 2.0 (Aligned with [docs/01-requirements/ROLE_PERMISSION_MATRIX.md](../01-requirements/ROLE_PERMISSION_MATRIX.md))
**Architecture Enforcement:** Every endpoint is protected independently at **API Gateway (`3000`)** AND inside the owning **Business Microservice (`3001`–`3013`)** via verified JWT (`ES256` JWKS / `HS256`) + HMAC-signed internal actor headers + RBAC (`@Roles`) + resource ownership & `labId` tenant checks.

---

## 1. Six Platform Roles + Restricted System Capability

| Role | Default Entry Route | Acquisition Rule | Isolation Scope |
|---|---|---|---|
| `CUSTOMER` | `/customer/orders` | Assigned automatically on registration; self-elevation forbidden (`400`/`403`) | Own `userId` (`sub`) |
| `LAB_OWNER` | `/lab-portal` | Assigned by `ADMIN` | Owned `labId`(s) via `labs.labs.owner_id` / `labs.lab_staff` |
| `STAFF` | `/lab-portal` | Assigned to a Lab by `LAB_OWNER` or `ADMIN` | Assigned `labId`(s) only; **blocked from Lab pricing & staff management** |
| `EXPERT` | `/expert` | Approved by `ADMIN` | Own articles/events; cannot self-approve AI Knowledge Base |
| `DELIVERY_PARTNER` | `/delivery` | Approved by `ADMIN` | Assigned pickup/delivery shipments |
| `ADMIN` | `/admin` | Bootstrapped / assigned by existing `ADMIN` | Platform governance (audit logged) |
| `AI_ASSISTANT` *(capability)* | `/ai` | Restricted system service (never a user role) | Read-only vetted KB + deterministic ranking; zero order/role mutations |

---

## 2. V10 Complete Frontend & Backend Permission Matrix

| Feature Area | Endpoint(s) | Guest | CUSTOMER | STAFF | LAB_OWNER | EXPERT | DELIVERY_PARTNER | ADMIN | Enforcement Notes |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---|
| Discover Labs & Map | `GET /api/v1/labs`, `/labs/:id`, `/labs/:id/services` | Allow (`APPROVED`) | Allow (`APPROVED`) | Allow (+ own lab) | Allow (+ own lab) | Allow | Allow | Allow (all) | Haversine distance computed server-side; `DIRECTORY_ONLY` blocked from order validation |
| Register / Edit Lab | `POST /api/v1/labs`, `PATCH /api/v1/labs/:id` | Deny | Deny | Deny | Own Lab | Deny | Deny | Allow | Only `ADMIN` can set `DIRECTORY_ONLY` or `sourceUrl` |
| Lab Services & Pricing | `POST/PATCH /api/v1/labs/:id/services` | Deny | Deny | **Deny** | Own Lab | Deny | Deny | Allow | Hidden in UI for `STAFF` and enforced server-side (`403`) |
| Lab Staff Management | `GET/POST/DELETE /api/v1/labs/:id/staff` | Deny | Deny | Read own | Own Lab | Deny | Deny | Allow | Only `LAB_OWNER`/`ADMIN` can add/remove staff |
| Admin Lab Approval | `PATCH /api/v1/admin/labs/:id/approve` | Deny | Deny | Deny | Deny | Deny | Deny | Allow | Transitions `PENDING_APPROVAL` -> `APPROVED`/`REJECTED` |
| Create / Track Orders | `POST /api/v1/orders`, `GET /api/v1/orders/my`, `PATCH /orders/:id/cancel` | Deny | Own | Own | Own | Own | Own | Allow | Server fetches authoritative VND prices from `lab`; `Idempotency-Key` supported |
| Lab Orders & Kanban | `GET /api/v1/lab/orders`, `PATCH /orders/:id/{confirm,reject}`, `PATCH /workflows/jobs/:id/stage` | Deny | Deny | Assigned Lab | Own Lab | Deny | Deny | Allow | Strict 8-stage transition validation + `labId` tenant isolation |
| Private Digital Archive | `GET /media/archive`, `POST/GET/DELETE /media/albums`, `PATCH/DELETE /media/scans/:id`, `GET /media/scans/:id/signed-url` | Deny | Own only | Own only | Own only | Own only | Own only | Allow | Cross-owner access & cross-owner album assignment rejected (`403`) |
| Lab Scan Delivery | `POST /media/scans/upload-session`, `POST /media/scans` | Deny | Deny | Assigned Lab | Own Lab | Deny | Deny | Allow | Max `50 MB`, JPEG/PNG/WebP/TIFF magic-byte & filename sanitization |
| Sandbox Payments | `POST /payments/intents`, `GET /payments/my`, `POST /payments/:id/refund` | Deny | Own | Own | Own | Own | Own | Allow | Webhook requires HMAC + `x-filmlab-timestamp` + `x-filmlab-event-id` replay protection |
| Pickup & Delivery | `POST/GET /logistics/shipments`, `PATCH /logistics/shipments/:id/status` | Deny | Create/View Own | View Lab | View Lab | Own | Update Assigned | Allow | Strict shipment status updates restricted to `DELIVERY_PARTNER`/`ADMIN` |
| Marketplace | `GET /marketplace/listings`, `POST/PATCH /marketplace/listings`, `POST /listings/:id/transactions`, `GET /transactions/my`, `POST /report` | Browse only | Allow (own edit) | Allow (own edit) | Allow (own edit) | Allow (own edit) | Allow (own edit) | Allow + Moderate | Self-offer blocked (`400`); non-seller edit blocked (`403`); `/moderate` `ADMIN` only |
| Community & Events | `GET /community/articles`, `POST /articles`, `GET /articles/mine`, `POST /articles/:id/register`, `GET /events/my` | Browse only | Post (moderated) / Register | Post / Register | Post / Register | Auto-publish | Post / Register | Moderate + KB Approve | Only `ADMIN` can approve AI KB (`/approve-kb`) or moderate (`/moderate`) |
| Reviews | `GET /reviews`, `POST /reviews`, `PATCH /reviews/:id/reply`, `POST /reviews/:id/report`, `PATCH /reviews/:id/moderate` | Read only | Create / Report | Read / Report | Reply | Create / Report | Create / Report | Reply / Moderate | Duplicate review per target/order blocked (`409`); moderation `ADMIN` only |
| AI Recommendations & KG | `POST /ai/recommendations/labs`, `GET /ai/knowledge-graph/{graph,neighbors}` | Allow (read-only) | Allow | Allow | Allow | Allow | Allow | Allow | Deterministic CPU/DB read-only (zero external LLM cost, zero PII) |
| AI Assistant & Semantic | `POST /ai/assistant/ask`, `POST /ai/semantic-search`, `POST /ai/rag/ingest` | Deny | Ask / Search | Ask / Search | Ask / Search | Ask / Search | Ask / Search | Full + Ingest | Auth protects Gemini Free Tier quota; `/rag/ingest` `ADMIN` only |
| AI Scan Quality (CV) | `POST /ai/cv/scan-quality` | Deny | Own (`aiConsent=true`) | Allow (`aiConsent=true`) | Allow (`aiConsent=true`) | Allow (`aiConsent=true`) | Allow (`aiConsent=true`) | Allow (`aiConsent=true`) | Hard `403` block when `aiConsent !== true`; returns `HEURISTIC_IMAGE_PROCESSING` + `ONNX: NOT_EVALUATED` |
| Notifications | `GET /notifications`, `PATCH /notifications/{:id/read,read-all}` | Deny | Own only | Own only | Own only | Own only | Own only | Own only | Strictly filtered by `user_id = actor.userId` |
| Platform Operations | `POST/GET /platform/disputes`, `PATCH /platform/disputes/:id/resolve`, `GET /platform/reports/summary` | Deny | Submit/View Own | Submit/View Own | Submit/View Own | Submit/View Own | Submit/View Own | Full Governance | Dispute resolution & summary reports restricted to `ADMIN` (`403` for others) |
