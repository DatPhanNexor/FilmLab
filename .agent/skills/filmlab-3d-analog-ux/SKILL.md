---
name: filmlab-3d-analog-ux
description: Upgrade FilmLab React TypeScript Vite frontend with premium cinematic spatial UI while preserving existing background, brand identity, themes, navigation and business behavior.
---

# FilmLab Cinematic Spatial UI

## Immutable Visual Identity

- Read docs/03-system-design/DESIGN.md and existing frontend design tokens.
- Preserve current page background colors exactly.
- Preserve existing light, dark and system theme behavior.
- Preserve FilmLab blue branding, logo and navigation.
- Preserve Vietnamese and English localization.
- Never apply a generic black darkroom redesign.
- Never replace the existing website with a new template.

## Premium Spatial Design

- Introduce cinematic depth through lighting, material realism,
  layered composition, subtle perspective and soft shadows.
- Create reusable spatial components instead of duplicated CSS.
- Preserve readable text and conventional operational controls.
- Use restrained microinteractions and purposeful motion.
- Avoid excessive glassmorphism, neon, gradients and animations.

## Hero Carousel

- Enhance the existing HeroCarousel.tsx.
- Preserve every existing slide, CTA and carousel control.
- Integrate a photorealistic camera, film canister or filmstrip scene.
- Keep the existing background and hero composition.
- Use genuine WebGL only where it adds measurable visual value.
- Provide the existing photography as a static fallback.

## Core Experiences

1. Lab discovery: spatial cards, map integration, clear comparison.
2. Booking: tactile film format selection and accessible forms.
3. Processing: cinematic visualization of real workflow states.
4. Digital archive: illuminated contact sheets and loupe inspection.
5. Marketplace: product depth and realistic camera presentation.
6. Community: editorial photography and workshop presentation.

## Technical Quality

- Use React and TypeScript with the existing Vite architecture.
- Prefer CSS depth for ordinary cards and operational screens.
- Lazy-load optional Three.js or React Three Fiber scenes.
- Verify React and renderer version compatibility before installation.
- Pause rendering when hidden or outside the viewport.
- Respect prefers-reduced-motion.
- Support keyboard navigation and WebGL fallback.
- Target 60fps on suitable hardware and measure actual performance.
- Do not mount independent WebGL canvases on every card.
