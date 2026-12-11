---
name: filmlab-playwright-e2e
description: Write and run Playwright E2E, visual regression, and WebGL/3D browser tests for FilmLab across all 5 user roles, bilingual VI/EN views, VNPay Sandbox checkout, and Kafka-backed workflows.
---
# FilmLab Playwright QA & E2E Standard
1. **Test Scope (	esting/e2e/)**: Cover the 6 core business flows in real Chromium/WebKit browsers: (1) Lab Discovery & Map filtering, (2) Service Booking + VNPay Sandbox flow, (3) Lab Owner Workflow stage updates, (4) Digital Film Archive upload/signed-URL view, (5) Marketplace & Community, (6) AI Studio 5 modules.
2. **3D & Visual Resilience**: Verify zero console.error, zero uncaught pageerror, valid WebGL canvas or graceful CSS fallback, no horizontal overflow on desktop/mobile viewports, and sticky footer integrity across light/dark + VI/EN switches.
3. **Deterministic Selectors & Isolation**: Prefer getByRole, getByLabel, and data-testid (never brittle CSS class chains). Mock external paid APIs (Gemini/VNPay) via page.route() in CI while keeping API Gateway contract assertions strict.
4. **CI Gate**: Save traces/screenshots strictly on failure (	race: 'on-first-retry'), keep specs parallel-safe, and never sleep with waitForTimeout.
