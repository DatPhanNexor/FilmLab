---
description: Preserves FilmLab's 13 business microservices, API Gateway, schema-isolated PostgreSQL, Kafka, and protected modules.
---

# Architecture Boundaries

- Preserve **13 business microservices (`3001`–`3013`) + 1 API Gateway (`3000`)**; never invent a 14th business service.
- Maintain 13 isolated PostgreSQL schemas with zero cross-schema foreign keys or SQL joins.
- Keep `backend/libs/*` strictly technical utilities and contracts — zero business logic.
- Monetary totals use integer minor units (`VND`) fetched authoritatively from Lab Service with persisted snapshots.
- Protected unless explicitly authorized by task scope: `backend/`, `mobile/`, `infrastructure/`, `research/`, `scripts/`, `testing/`, `.github/workflows/`, `docker-compose.yml`.
