# IMPLEMENTATION PLAN — FILMLAB ENTERPRISE AI PLATFORM

**Working Directory:** `D:\Project\FilmLab`
**Execution Strategy:** Small bounded-context batches (`Analyze -> Design -> Implement -> Build -> Test -> Fix -> Document -> Verify`). Complete and fully verify Phase 1 vertical slice before expanding Phase 2.

---

## Phase 0 — Source Audit, Governance & Design System (Batch 0)
- [x] Inspect workspace, toolchain (`Node 24.18`, `npm 11.16`, `Docker 29.6`, `Flutter 3.38.5`), and verify clean slate.
- [x] Import Al Jazeera `DESIGN.md` via `getdesign@0.6.26` and archive to `docs/05-ui-ux/ALJAZEERA_REFERENCE.md`.
- [x] Author `SOURCE_AUDIT.md`, `REQUIREMENTS_TRACEABILITY_MATRIX.md`, `ROLE_PERMISSION_MATRIX.md`, `SYSTEM_ARCHITECTURE.md`, `ARCHITECTURE_DECISIONS.md`, `EVENT_CATALOG.md`, `IMPLEMENTATION_PLAN.md`.
- [ ] Author official FilmLab Water & Metal `DESIGN.md`, `AGENTS.md`, `SECURITY.md`, `CHANGELOG.md`, `.env.example`, `.gitignore`, `.editorconfig`.

## Phase 1 — Core Foundation & Vertical Slice (4 Core Services + API Gateway + React Web)

### Batch 1.1 — Backend NestJS Monorepo & Shared Technical Libraries
- Initialize `backend/` with NestJS Monorepo (`nest-cli.json`, strict `tsconfig.json`, locked `package.json`).
- Implement `backend/libs/{contracts,common,auth,messaging,observability,configuration}`.
- Create Prisma 7 schemas for `profiles`, `labs`, `orders`, `workflows` + SQL init script (`backend/database/migrations/001_init_core_schemas.sql`) + demo seed (`backend/database/seeds/seed-core.ts`).

### Batch 1.2 — Profile Service (`3001`) & Lab Service (`3002`)
- `profile`: `GET/PUT /api/v1/profiles/me`, `GET /api/v1/profiles/:id`, `PATCH /api/v1/admin/users/:id/role`, `/health`, `/ready`, Swagger.
- `lab`: `GET/POST/PATCH /api/v1/labs`, `GET/POST/PATCH /api/v1/labs/:id/services`, `POST/DELETE /api/v1/labs/:id/staff`, `PATCH /api/v1/admin/labs/:id/approve`, internal service validation endpoint `/internal/labs/:labId/services/validate`, membership check endpoint.
- Unit + Supertest integration + RBAC/Tenant negative tests.

### Batch 1.3 — Order Service (`3003`) & Workflow Service (`3004`)
- `order`: `POST /api/v1/orders` (server-side Lab Service price lookup + immutable snapshot + integer VND calculation), `GET /api/v1/orders/my`, `GET /api/v1/orders/:id`, `GET /api/v1/lab/orders`, `PATCH /api/v1/orders/:id/{confirm,reject,cancel}`, Outbox (`order.created.v1`, `order.confirmed.v1`, `order.cancelled.v1`), Inbox (`workflow.completed.v1`).
- `workflow`: Inbox (`order.confirmed.v1` -> creates 1 `film_job` per roll idempotently), `GET /api/v1/workflows/orders/:orderId`, `GET /api/v1/workflows/jobs/:jobId/history`, `PATCH /api/v1/workflows/jobs/:jobId/stage` (strict 8-stage state machine), `GET /api/v1/workflows/lab/:labId`, Outbox (`workflow.stage-changed.v1`, `workflow.completed.v1`).
- Full E2E test: Customer creates 2-roll order -> Lab confirms -> Event creates 2 film jobs -> Staff progresses both through all 8 stages -> `workflow.completed.v1` -> Order transitions to `COMPLETED` + Negative/Security tests (tampered price, duplicate confirm, duplicate event, cross-tenant lab read, illegal stage skip).

### Batch 1.4 — API Gateway (`3000`), Swagger, Postman & Docker/Scripts
- `api-gateway`: Unified proxy routing `/api/v1/*` to services `3001`–`3004` (and `3005`–`3013` in Phase 2), Helmet, strict CORS, rate limiting, JWT edge validation, internal signed actor forwarding, aggregated Swagger at `/docs`, `/health`.
- Postman collections (`Core`, `Full`, `Security`) + Local/Demo environments in `testing/postman/`.
- Multi-stage Dockerfiles, `docker-compose.yml`, PowerShell scripts (`scripts/*.ps1`), GitHub Actions CI (`.github/workflows/ci.yml`).

### Batch 1.5 — Frontend React Web (`frontend/web`) — Water & Metal + VI/EN + 3-Mode Theme
- Vite + React + TypeScript + Tailwind CSS v4 + React Router + TanStack Query + React Hook Form + Zod + `react-i18next` + Lucide Icons + Recharts.
- Design tokens (`src/theme/{colors,typography,spacing,shadows,motion}.css` + `index.ts`) + original FilmLab SVG logo.
- Mandatory header controls: `[ VI | EN ]` instant bilingual switcher + `[ ☀ | ☾ | ◐ ]` Light/Dark/System segmented switcher with zero-FOUC inline script.
- Complete Phase 1 screens: Public (Homepage, Lab Discovery, Lab Comparison, Lab Details, Services & Pricing, About, Help, Login, Register, Privacy, Terms), Customer Portal (Overview, Profile, Create Order, My Orders, Order Details, Film Processing Timeline), Film Lab Portal (Overview, Lab Profile, Services & Pricing, Order Management, Workflow Kanban, Staff Management), Admin Portal (Dashboard, User & Role Management, Lab Approval).
- Vitest + React Testing Library tests (translation key parity, VI/EN switching without losing form input, 3-mode theme persistence, accessibility & component flows).

---

## Phase 2 — Platform Expansion (Services 05–13 + AI Research + Flutter Mobile)

Executed strictly after Phase 1 builds and passes all quality gates:
1. **Batch 2.1:** `media` (`3005`), `notification` (`3012`), `review` (`3010`) — Prisma schemas, NestJS apps, tests, Gateway routes.
2. **Batch 2.2:** `logistics` (`3007`), `payment` (`3006` with signed sandbox webhooks), `marketplace` (`3008`), `community` (`3009`).
3. **Batch 2.3:** `ai` (`3011` — all 5 modules: RAG Assistant, Recommendation Engine with baselines, Semantic Search, Knowledge Graph, Scan Quality CV with Sharp + ONNX interface) + `research/ai` reproducible datasets/baselines/evaluation scripts + `platform-operations` (`3013`).
4. **Batch 2.4:** `frontend/mobile` (Flutter app with Riverpod, Dio, GoRouter, VI/EN l10n, Secure Storage) + Phase 2 Web feature views + `docker-compose.full.yml`.

---

## Phase 3 & 4 — Security Hardening, Performance Testing & Final Reporting
- OWASP API Top 10 security verification & `docs/08-security/*`.
- k6 load test scripts (`testing/performance/`), Playwright E2E suite (`testing/playwright/`).
- Complete remaining technical docs (`docs/03-api`, `docs/04-database`, `docs/05-ui-ux`, `docs/07-devops`, `docs/09-testing`, `docs/10-ai-research`).
- Update `PROJECT_TREE.txt`, `PROJECT_STATUS.md`, `CHANGELOG.md`, and produce the 20-point Final Engineering Report.
