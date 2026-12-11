# AGENTS.md — FilmLab Engineering Rules & Architectural Guardrails

This file is the persistent operational contract for all engineers and coding agents working in `D:\Project\FilmLab`.

## 1. Locked Architecture Rules
- **13 Business Microservices (`3001`–`3013`) + 1 API Gateway (`3000`)**. Never count API Gateway as service #14. Never invent standalone Auth, Scan, Archive, Search, or Analytics microservices.
- **NestJS Monorepo (`backend/`)**: Each service in `backend/apps/<name>` must build, boot, test, and deploy independently. Shared libraries in `backend/libs/*` contain ONLY technical utilities and contracts — NEVER business logic.
- **Schema-per-Service PostgreSQL**: 13 isolated schemas (`profiles`, `labs`, `orders`, `workflows`, `media`, `payments`, `logistics`, `marketplace`, `community`, `reviews`, `ai`, `notifications`, `platform_operations`). No cross-schema foreign keys or cross-service SQL joins.
- **Money**: Always integer minor units (e.g., VND `Int`) or exact decimals. Never trust client-submitted prices; always fetch authoritative prices from Lab Service and persist `price_snapshot` + `service_name_snapshot`.
- **Eventing**: Transactional Outbox + Apache Kafka KRaft (`filmlab.*.events.v1` domain topics, 3 partitions, `acks=-1` idempotent producer) + Idempotent Consumer Inbox (`processed_events`) + Manual post-commit offset commits + Bounded Retry & Scrubbed `.dlq` Dead-Letter Topics.

## 2. Security & Privacy Non-Negotiables
- Default new accounts to `CUSTOMER`. Never permit role self-elevation.
- Enforce auth + RBAC + ownership + Lab tenant isolation independently on every backend endpoint.
- Never log scan images, delivery addresses, tokens, passwords, or payment secrets.
- Never expose secrets in `VITE_*` variables or commit `.env` / real tokens.
- Never call an LLM or CV model on private customer scans without explicit consent verification.

## 3. UI/UX & Localization Standards
- Follow `docs/03-system-design/DESIGN.md` (FilmLab Water & Metal palette, WCAG 2.2 AA contrast). No hardcoded colors in components; use CSS variables from `frontend/src/theme/`.
- Every screen must support **VI | EN** instant switching (`react-i18next`, zero hardcoded UI strings) and **Light / Dark / System** themes (`[ ☀ | ☾ | ◐ ]`).
- Every view must handle loading, skeleton, empty, error, permission-denied, and success states. No dead buttons or fake metrics.

## 4. Scientific Honesty & Testing Discipline
- Never fabricate test results, benchmarks, or AI accuracy metrics. Mark unrun checks `NOT_RUN` / `BLOCKED` and unmeasured research metrics `NOT_EVALUATED`.
- Distinguish Sharp image heuristics from ONNX Deep Learning inference.
- Windows PowerShell note: Default `ExecutionPolicy` may block `npm.ps1`; invoke `npm.cmd` and `npx.cmd` in automated scripts.
- No security suppressions or check bypasses: NEVER add `# nosemgrep`, `// snyk-ignore`, `// ggignore`, `@ts-nocheck`, `continue-on-error: true`, `--ignore-unfixed`, or skip security gates. A task is NOT complete until security scans, build/lint checks, and tests pass cleanly without new warnings/errors.

## 5. Context Efficiency & Documentation Synchronization
- Always update `docs/06-project-management/PROJECT_STATUS.md`, `docs/06-project-management/PROJECT_TREE.txt`, and `docs/06-project-management/CHANGELOG.md` after each completed batch.
- Work in bounded-context batches: Analyze -> Design -> Implement -> Build -> Test -> Fix -> Document -> Verify.

## 6. Canonical Agent Workspace & Code Simplicity Policy
- **Single Agent Root (`.agent/`):** All rules (`.agent/rules/`), skills (`.agent/skills/`), runbooks (`.agent/workflows/`), custom agent specifications (`.agent/agents/`), evaluations (`.agent/evals/`), scripts (`.agent/scripts/`), and operational docs (`.agent/docs/`) live canonically inside `.agent/` (see `.agent/README.md` and `.agent/docs/agent-handbook.md`).
- **Skill Selection:** Activate only task-relevant skills from `.agent/skills/` (preferring `filmlab-microservices-guard`, `filmlab-research-integrity`, `filmlab-3d-analog-ux`, `filmlab-vivid-media-art-direction` alongside domain-matched skills). Protected boundaries always override general simplicity preferences.
- **Ponytail & Karpathy Policy:** Apply `ponytail` (`full` default, never `ultra` by default) together with `karpathy-guidelines` via `.agent/rules/08-code-simplicity.md` and skill invocation; verify all domain, security, test, and accessibility invariants remain intact.
- **Canonical Governance & Design Docs:** Security policy lives at `.github/SECURITY.md`, contributor guide at `.github/CONTRIBUTING.md`, code of conduct at `.github/CODE_OF_CONDUCT.md`, design spec at `docs/03-system-design/DESIGN.md`, asset license ledger at `docs/ASSET_LICENSES.md`, and changelog/reports under `docs/06-project-management/`.
