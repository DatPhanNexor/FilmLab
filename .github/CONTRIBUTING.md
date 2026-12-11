# Contributing to FilmLab

Thank you for helping strengthen **FilmLab** — an AI-powered platform connecting analog photography enthusiasts with film processing labs.

## Architectural Guardrails
1. **13 Business Microservices (`3001`–`3013`) + 1 API Gateway (`3000`)**: Do not add a 14th business service or cross-service SQL joins across PostgreSQL schemas (`profiles`, `labs`, `orders`, `workflows`, `media`, `payments`, `logistics`, `marketplace`, `community`, `reviews`, `ai`, `notifications`, `platform_operations`).
2. **Shared Libraries (`backend/libs/*`)**: Must contain only cross-cutting technical utilities and contracts (`auth`, `common`, `configuration`, `contracts`, `messaging`, `observability`) — never business logic.
3. **Authoritative Pricing & Role Safety**: Always compute monetary totals in integer minor units (`VND`) from authoritative `lab` service pricing snapshots. Never allow role self-elevation.
4. **Bilingual & Theme Parity**: All Web (`frontend/`) and Mobile (`mobile/`) UI updates must preserve instant **VI | EN** switching and **Light / Dark / System** themes (`docs/03-system-design/DESIGN.md`, WCAG 2.2 AA).
5. **Scientific & Security Honesty**: Do not present deterministic Sharp/luminance heuristics as trained deep learning (`ONNX`), fabricate metrics, or bypass CI/security gates (`# nosemgrep`, `continue-on-error: true`, `--exit-zero`, `--no-verify`).

## Local Development Workflow
- **Backend (`backend/`)**:
  ```bash
  npm ci --ignore-scripts
  npm run prisma:generate:core
  npm run typecheck && npm run lint && npm run build:all && npm test
  ```
- **Frontend (`frontend/`)**:
  ```bash
  npm ci --ignore-scripts
  npm run typecheck && npm run lint && npm run build && npm test
  ```
- **Mobile (`mobile/`)**:
  ```bash
  flutter pub get
  dart format --output=none --set-exit-if-changed lib test
  flutter analyze && flutter test
  ```
- **CI Workflows**: Changes to `main` are validated by `FilmLab CI Pipeline` (`.github/workflows/ci.yml`) and `FilmLab DevSecOps 2026` (`.github/workflows/devsecops-2026.yml`).

## Branching & Pull Request Expectations
- Open a focused branch (`fix/...`, `feat/...`, `refactor/...`, `test/...`, `docs/...`) using Conventional Commits (`fix(ci): ...`, `feat(ui): ...`).
- Keep changes minimal, cohesive, and accompanied by automated tests.
- Complete the Pull Request checklist honestly, explicitly listing any checks marked `NOT_RUN`, `PARTIAL`, or `BLOCKED`.
- Licensing terms for external distribution are governed directly by the repository owner (`DatPhanNexor`).
