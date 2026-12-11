# Workflow Runbook: GPU & Performance Check

- **Purpose:** Inspect Three.js/R3F WebGL rendering, Chrome GPU binding, and Core Web Vitals safely without OS mutations.
- **Preconditions:** Local frontend reachable (`http://localhost:5173`), Chrome DevTools accessible.
- **Required Skills:** `threejs-scene-doctor`, `threejs-performance`, `r3f-fundamentals`, `filmlab-3d-analog-ux`.
- **Approved Scope:** Read-only OS/hardware queries (`nvidia-smi`, `Win32_VideoController`, Registry read) + Chrome runtime inspection.
- **Execution Steps:**
  1. Inspect actual hardware vs Chrome `WEBGL_debug_renderer_info` (`RTX3050_RENDERER_STATUS=ACTIVE` or `NOT_ACTIVE`).
  2. Verify WebGL mount is restricted to Desktop Hero `/`, `charts-*` is lazy-isolated, and hidden tabs pause animation.
  3. Measure FCP, LCP, CLS, INP, and rAF frame pacing cleanly.
- **Verification Gates:** Zero OS/Registry/driver modifications; `CLS <= 0.1`; zero WebGL context loss or console errors.
- **Stop Conditions:** Missing GPU tools or Chrome DevTools unreachable -> record `NOT_RUN` / `NOT_ACTIVE` honestly.
- **Required Output:** Hardware specs, bound Chrome renderer string, bundle isolation status, CWV metrics, and owner GPU steps if inactive.
