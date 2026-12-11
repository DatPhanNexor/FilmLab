---
description: WebGL efficiency, read-only GPU inspection discipline, and Core Web Vitals targets for Three.js/R3F and UI performance.
---

# Performance & GPU Discipline

- Mount Hero 3D (`HeroCameraScene.tsx`) on Desktop `/` only; preserve static photography fallback for mobile and WebGL-disabled environments.
- Cap `dpr={[1, 2]}`, pause GPU render loops on `document.hidden`, dispose GPU resources, and honor `prefers-reduced-motion`.
- Perform GPU checks read-only (`nvidia-smi`, `Win32_VideoController`, WebGL renderer info); never alter Windows Registry, BIOS, or drivers.
- Preserve lazy bundle splitting and measure real CLS/LCP/rAF frame pacing cleanly before accepting performance claims.
