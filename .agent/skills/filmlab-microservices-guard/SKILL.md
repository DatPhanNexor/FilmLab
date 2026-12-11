---
name: filmlab-microservices-guard
description: Protect FilmLab NestJS microservices, authentication, API contracts, five-role RBAC, infrastructure and Flutter mobile application during frontend visual upgrades.
---

# FilmLab Architecture Protection

## Approved Scope

- Presentation components under frontend/src.
- Existing frontend theme and style files.
- Frontend visual assets and presentation-only adapters.
- Frontend tests.
- Frontend dependencies only with explicit approval.

## Protected Scope

- backend/
- mobile/
- infrastructure/
- research/
- scripts/
- testing/
- .github/
- All environment files and secrets.
- Database migrations, schemas and seed data.
- API contracts, authentication and authorization logic.
- frontend/src/api/
- frontend/src/auth/
- frontend/src/types/domain.ts

## Business Integrity

- Preserve all existing routes and permissions.
- Preserve all five role capabilities.
- Preserve authentication and session behavior.
- Preserve payments, order processing and logistics behavior.
- Never fabricate order states or delivery information.
- Never replace existing live APIs with mock data.
- Never bypass route guards for UI convenience.
- Keep visual components separate from domain logic.

## Surgical Change Workflow

- Record initial Git status before edits.
- Preserve every existing user modification.
- Require approval of exact files before implementation.
- Verify protected paths remain unchanged from the baseline.
- Never run git reset --hard, git clean or force checkout.
- Never delete or rewrite the application wholesale.
