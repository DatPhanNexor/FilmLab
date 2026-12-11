---
description: Enforces Water & Metal design identity, theme parity, VI/EN localization, and licensed analog photography assets.
---

# UI/UX & Spatial Design

- Follow `docs/03-system-design/DESIGN.md` and keep `frontend/src/theme/colors.css` immutable unless explicitly unlocked.
- Preserve `#FFFFFF` Light canvas, `#071421` Dark canvas, `#EDF6FC` Hero surface, and `#0369A1` Ocean Blue accent.
- Every page supports **VI | EN** instant switching (`react-i18next`, zero hardcoded strings) and **Light / Dark / System** themes (`[ ☀ | ☾ | ◐ ]`).
- Enforce `IMAGE_PROVENANCE.json` + root `ASSET_LICENSES.md` uniqueness (`0` reused Hero images across non-Hero cards, `0` unverified URLs).
- Enforce zero horizontal overflow across `320px`–`1920px` and accessible form semantics (`id`/`name`/`label`).
