# ROLE & PERMISSION MATRIX — FILMLAB

**Version:** 1.0
**Scope:** Phase 1 (`CUSTOMER`, `LAB_OWNER`, `STAFF`, `ADMIN`) and Phase 2 (`EXPERT`, `DELIVERY_PARTNER`)
**Non-User Capability:** `AI_ASSISTANT` is a restricted system capability, never an unrestricted user role.

---

## 1. Role Definitions & Trust Rules

| Role | Phase | Acquisition Rule | Tenant Scope |
|---|---|---|---|
| `CUSTOMER` | Phase 1 | Default role assigned automatically on signup. Cannot self-elevate. | Own user ID (`sub`) |
| `LAB_OWNER` | Phase 1 | Promoted by `ADMIN` (or granted when Admin approves lab ownership request). | Owned `labId`(s) via `labs.labs.owner_id` / `labs.lab_staff` |
| `STAFF` | Phase 1 | Assigned to specific Lab(s) by `LAB_OWNER` or `ADMIN` in `labs.lab_staff`. | Assigned `labId`(s) only |
| `ADMIN` | Phase 1 | Bootstrapped via seed or granted by existing `ADMIN`. | Platform-wide (all actions audit-logged) |
| `EXPERT` | Phase 2 | Verified photography specialist approved by `ADMIN`. | Own content, workshops, Q&A |
| `DELIVERY_PARTNER` | Phase 2 | Onboarded courier partner approved by `ADMIN`. | Assigned shipments/pickups only |

### Mandatory Authorization Invariants
1. **Default Deny:** All non-public endpoints require valid JWT verification.
2. **Never Trust Client Claims:** User ID, role, and `labId` membership are resolved from verified JWT + authoritative backend database records, never request bodies or client headers.
3. **Defense in Depth:** Both API Gateway (edge JWT check & coarse policy) and every downstream Microservice (internal signed context / JWT verification + resource ownership & tenant check) enforce authorization independently.
4. **No Self-Elevation:** `PUT /api/v1/profiles/me` strictly rejects `role` changes (DTO whitelist + `forbidNonWhitelisted`).

---

## 2. Endpoint Permission Matrix — Phase 1 Core

| Resource / Action | Endpoint | Public | CUSTOMER | STAFF | LAB_OWNER | ADMIN | Resource / Tenant Check |
|---|---|:---:|:---:|:---:|:---:|:---:|---|
| Read own profile | `GET /api/v1/profiles/me` | - | Allow | Allow | Allow | Allow | `profile.userId === auth.userId` |
| Update own profile (non-role) | `PUT /api/v1/profiles/me` | - | Allow | Allow | Allow | Allow | `profile.userId === auth.userId`; role field forbidden |
| Read profile by ID | `GET /api/v1/profiles/:id` | - | Self only | Self only | Self or Lab Staff | Allow | Non-admin restricted to self (or public safe summary) |
| Change user role | `PATCH /api/v1/admin/users/:id/role` | - | Deny | Deny | Deny | Allow | Audit logged; cannot strip last admin |
| List approved labs | `GET /api/v1/labs` | Allow | Allow | Allow | Allow | Allow | Public only sees `status = APPROVED`; Admin may filter all |
| Get lab details | `GET /api/v1/labs/:id` | Approved only | Approved only | Own Lab | Own Lab | Allow | Unapproved lab visible only to owner/staff/admin |
| Register new lab | `POST /api/v1/labs` | - | Deny* | Deny | Allow | Allow | Created in `PENDING_APPROVAL` (*Customer may apply via onboarding request in Phase 2, or Admin grants `LAB_OWNER`) |
| Update lab profile | `PATCH /api/v1/labs/:id` | - | Deny | Deny | Own Lab | Allow | `lab.ownerId === auth.userId` |
| Manage lab staff | `POST/DELETE /api/v1/labs/:id/staff` | - | Deny | Deny | Own Lab | Allow | `lab.ownerId === auth.userId` |
| List lab services | `GET /api/v1/labs/:id/services` | Approved lab | Approved lab | Own Lab | Own Lab | Allow | Public sees active services of approved labs |
| Create/update lab service | `POST/PATCH /api/v1/labs/:id/services` | - | Deny | Deny | Own Lab | Allow | `lab.ownerId === auth.userId`; integer price > 0 |
| Approve/reject lab | `PATCH /api/v1/admin/labs/:id/approve` | - | Deny | Deny | Deny | Allow | Sets `APPROVED` / `REJECTED`; audit logged |
| Create service order | `POST /api/v1/orders` | - | Allow | Allow | Allow | Allow | `customerId = auth.userId`; Lab must be `APPROVED`; price fetched server-side |
| List own orders | `GET /api/v1/orders/my` | - | Allow | Allow | Allow | Allow | Filtered by `customerId === auth.userId` |
| View order details | `GET /api/v1/orders/:id` | - | Own Order | Assigned Lab | Own Lab | Allow | `order.customerId === userId` OR user belongs to `order.labId` |
| List lab orders | `GET /api/v1/lab/orders` | - | Deny | Assigned Lab | Own Lab | Allow | Filtered strictly to authorized `labId` |
| Confirm order | `PATCH /api/v1/orders/:id/confirm` | - | Deny | Assigned Lab | Own Lab | Allow | Only from `PENDING`; tenant check on `order.labId` |
| Reject order | `PATCH /api/v1/orders/:id/reject` | - | Deny | Assigned Lab | Own Lab | Allow | Only from `PENDING`; tenant check on `order.labId` |
| Cancel order | `PATCH /api/v1/orders/:id/cancel` | - | Own (`PENDING`) | Deny | Own Lab (`PENDING`) | Allow | Customer may only cancel own `PENDING` order |
| View order workflow jobs | `GET /api/v1/workflows/orders/:orderId` | - | Own Order | Assigned Lab | Own Lab | Allow | Ownership or Lab membership verified |
| View job stage history | `GET /api/v1/workflows/jobs/:jobId/history` | - | Own Order | Assigned Lab | Own Lab | Allow | Ownership or Lab membership verified |
| Advance job stage | `PATCH /api/v1/workflows/jobs/:jobId/stage` | - | Deny | Assigned Lab | Own Lab | Allow | Strict state machine transition + `job.labId` membership |
| View lab workflow board | `GET /api/v1/workflows/lab/:labId` | - | Deny | Assigned Lab | Own Lab | Allow | User must be active member of `:labId` |

---

## 3. Endpoint Permission Matrix — Phase 2 Extended

| Domain | Action | CUSTOMER | LAB_OWNER / STAFF | EXPERT | DELIVERY_PARTNER | ADMIN |
|---|---|:---:|:---:|:---:|:---:|:---:|
| Media | Upload scan to job | Deny | Own Lab | Deny | Deny | Allow |
| Media | View/download scan (signed URL) | Own Order | Own Lab | Deny | Deny | Allow |
| Media | Manage personal albums | Own | Own | Own | Own | Allow |
| Payment | Initiate checkout / view own payments | Own | View Lab payouts | Own | Deny | Allow |
| Payment | Refund / reconciliation | Deny | Request (Own Lab) | Deny | Deny | Allow |
| Logistics | Create pickup / track own shipment | Own | Own Lab | Deny | Assigned | Allow |
| Logistics | Update pickup/delivery status | Deny | Own Lab handoff | Deny | Assigned only | Allow |
| Marketplace | Browse & create listings | Allow | Allow | Allow | Allow | Allow |
| Marketplace | Moderate/remove listing | Own only | Own only | Own only | Own only | Allow |
| Community | Read & comment / post Q&A | Allow | Allow | Allow | Allow | Allow |
| Community | Publish verified tutorial / workshop | Deny | Deny | Allow | Deny | Allow |
| Community | Approve for AI Knowledge Base | Deny | Deny | Propose | Deny | Allow |
| Review | Create verified review | Completed order/tx | Reply (Own Lab) | Own | Deny | Moderate |
| AI | Query RAG Assistant / Recommendations / Search | Allow | Allow | Allow | Allow | Allow |
| AI | Run Scan Quality CV on job | Own Order (consent) | Own Lab | Deny | Deny | Allow |
| Platform Ops | Reports, disputes, audit logs, system health | Submit dispute | Respond own dispute | Deny | Deny | Full |
