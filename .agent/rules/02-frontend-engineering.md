---
description: React 19, Vite 8, TypeScript strictness, bundle isolation, and API/auth separation in frontend/.
---

# Frontend Engineering

- Keep presentation modules (`frontend/src/components/spatial/`, `pages/`, `features/`, `styles/`) decoupled from protected domain contracts (`frontend/src/api/`, `auth/`, `types/domain.ts`).
- Maintain TypeScript strict mode (`tsc --noEmit`), ESLint (`eslint src tests`), and zero `@ts-ignore` / `@ts-nocheck`.
- Preserve lazy bundle isolation: Recharts (`charts-*`) only on Lab dashboards, Three.js (`three-vendor-*`) only on Desktop Hero `/`, MapLibre (`LabMapPanel-*`) only on `/labs`.
- Support all UI states cleanly: loading, skeleton, empty, error with retry, permission denied, and success.
