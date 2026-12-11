---
name: filmlab-apple-3d-ai-patterns
description: Build premium Apple-inspired cinematic web animations using existing React Three Fiber, Three.js, optional Blender assets, adaptive GPU rendering and Ponytail minimal-change engineering. Preserve all FilmLab business logic, photography, themes and AI research assets.
---

# FilmLab Cinematic Spatial Experience

## Engineering Policy

- Apply Ponytail Full and Karpathy Guidelines.
- Read only task-relevant files.
- Reuse existing components and dependencies.
- Prefer the smallest complete implementation.
- Do not redesign unrelated pages.
- Do not install additional frameworks without approval.

## Apple-Inspired Art Direction

- Premium product presentation.
- Purposeful negative space.
- Physically plausible materials.
- Cinematic studio lighting.
- Subtle optical reflections.
- Scroll-driven storytelling.
- Restrained mouse parallax.
- Smooth easing and camera choreography.
- Preserve existing FilmLab typography and background.

## Hero Protection

- Preserve all five existing Hero photographs.
- Never overlay opaque 3D objects on those photographs.
- Keep existing CTA, indicators and carousel controls.
- Place new interactive 3D scenes in dedicated visual areas.
- Never sacrifice readability for animation.

## Blender Asset Pipeline

- Use local Blender only when available and useful.
- Prefer one polished model over many low-quality objects.
- Use physically based materials and baked textures.
- Export optimized GLB with supported animation clips.
- Reuse existing Three.js GLTFLoader and AnimationMixer.
- Do not add Blender to the production web runtime.
- Keep Blender source files outside public web assets.
- Record provenance and applicable licenses.

## Spline-Inspired Interaction

- Use scroll-linked camera movement.
- Add restrained object rotation.
- Support subtle pointer-responsive lighting or perspective.
- Keep ordinary scrolling and navigation uninterrupted.
- Avoid unnecessary Spline runtime dependencies.
- Reuse existing React Three Fiber where possible.

## Performance and RTX 3050

- Use NVIDIA RTX 3050 when the actual renderer supports it.
- Keep Intel and mobile compatibility.
- Prefer one lazy-loaded WebGL canvas.
- Cap adaptive DPR according to measured performance.
- Pause rendering when offscreen or tab hidden.
- Dispose owned GPU resources correctly.
- Respect reduced motion.
- Provide a static image fallback.

## Optional Apple Research Patterns

Reference only unless separately approved:

- SHARP Gaussian Splatting:
  https://github.com/apple-aiml-research/ml-sharp

- Depth Pro:
  https://github.com/apple-aiml-research/ml-depth-pro

- Depth Pro 2:
  https://github.com/apple-aiml-research/ml-depth-pro-2

- Embedding Atlas:
  https://github.com/apple/embedding-atlas

Do not download model weights, add inference pipelines,
or modify FilmLab AI/RBL without explicit approval.
Verify code and model licenses separately.

## Adapted Four-Gate Workflow

Inspired by Apple Game Porting Toolkit methodology.

Source:
https://github.com/apple/game-porting-toolkit

1. Prepare: inspect only relevant files and define scope.
2. Execute: implement the smallest approved visual change.
3. Validate: test build, behavior, GPU and visual quality.
4. Handoff: report evidence, limitations and changed files.

For low-risk presentation tasks already approved by the
owner, execute these steps in one bounded session.

## Protected Architecture

Never modify backend, mobile, infrastructure, database,
authentication, RBAC, API contracts or research assets
for a frontend animation task.

Preserve original photography and existing color tokens.

Stop immediately when acceptance criteria are satisfied.
