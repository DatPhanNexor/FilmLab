# FILMLAB DESIGN SYSTEM — WATER & METAL

**Version:** 4.0 (5-Slide Editorial Hero Carousel + Complete Asset Uniqueness + Dynamic Token Map Markers — Synchronized with root [DESIGN.md](../../DESIGN.md) & [UI_UX_DESIGN_SYSTEM.md](./UI_UX_DESIGN_SYSTEM.md))
**Accessibility Standard:** WCAG 2.2 AA Contrast Verified (`>= 4.5:1` body text, `>= 3:1` UI components & focus outlines, Skip-to-Content `#main-content`)
**Token Source of Truth:** `frontend/src/theme/colors.css`, `typography.css`, `spacing.css`, `shadows.css`, `motion.css`, `frontend/src/styles/global.css`

---

## 1. Visual Identity & Aesthetic Principles

FilmLab pairs **analog film craft** with **modern enterprise SaaS clarity**:
- **Editorial Hairline Discipline:** 1px crisp Silver (`#CBD5E1` light) and Slate (`#334155` dark) borders define structure without noisy drop shadows or neon gimmicks.
- **Section Eyebrow Lockup:** 4px vertical Film Blue bar (`--fl-brand-primary`) paired with uppercase eyebrow typography anchors every major section.
- **Warm Film Amber Functional Accent:** `--fl-accent-film-amber` (`#B45309` light / `#FBBF24` dark) highlights star ratings, Sandbox disclosures, and selected map pins with restrained photographic warmth.
- **Zero Hardcoded Colors in Components:** All React components reference CSS custom properties (`var(--fl-*)`); Recharts reads theme-reactive palettes from `CHART_PALETTE` in `frontend/src/theme/index.ts`.
- **Timeless Brand Presentation:** Public headings, hero copy, and footers never display copyright years (`2026`) or internal engineering architecture terms.

---

## 2. Color Token System (Light & Midnight Dark)

| Token | Light Mode (Water & Metal) | Dark Mode (Midnight Darkroom) | Functional Role |
|---|---|---|---|
| `--fl-bg-canvas` | `#FFFFFF` | `#0B1120` | Primary page canvas |
| `--fl-bg-ivory` | `#FAF8F5` | `#111827` | Warm editorial photography banners & AI showcase surfaces |
| `--fl-bg-porcelain` | `#F7F8FA` | `#1E293B` | Cards, panels, table headers, sidebars |
| `--fl-bg-nav` | `#FFFFFF` | `#0F172A` | Sticky header & mobile drawer |
| `--fl-bg-ice` | `#F0F8FF` | `#162235` | Active pills, sidebar active background |
| `--fl-brand-primary` | `#0052CC` | `#60A5FA` | Primary CTA, active underlines, links |
| `--fl-brand-on-primary` | `#FFFFFF` | `#0B1120` | Text/icons on primary fill |
| `--fl-accent-bronze` | `#9A5B13` | `#E0A458` | Restrained analog photography caption/metadata accent |
| `--fl-accent-film-amber` | `#B45309` | `#FBBF24` | Ratings, Sandbox banner border, selected map pin |
| `--fl-accent-film-amber-bg` | `#FEF3C7` | `rgba(251, 191, 36, 0.14)` | Sandbox / Scientific honesty banners |
| `--fl-border-hairline` | `#E2E8F0` | `#334155` | Card & table dividers |
| `--fl-border-strong` | `#CBD5E1` | `#475569` | Form inputs, secondary buttons |
| `--fl-text-primary` | `#0F172A` | `#F8FAFC` | Headings & primary copy |
| `--fl-text-secondary` | `#475569` | `#CBD5E1` | Descriptions & metadata |
| `--fl-text-muted` | `#64748B` | `#94A3B8` | Captions, timestamps (WCAG AA compliant) |
| `--fl-status-success` | `#15803D` | `#4ADE80` | `APPROVED`, `COMPLETED`, `PAID` |
| `--fl-status-warning` | `#B45309` | `#FBBF24` | `PENDING`, `QC`, `DIRECTORY_ONLY`, Sandbox |
| `--fl-status-danger` | `#DC2626` | `#F87171` | `REJECTED`, `CANCELLED`, blocked/errors |
| `--fl-status-info` | `#0369A1` | `#38BDF8` | `CONFIRMED`, `DEVELOPING`, `SCANNING` |

---

## 3. Layout Grid, Spacing & Core Component Patterns

- **Container Max Width:** `1240px` (`--fl-container-max`) with responsive horizontal padding (`1.25rem`).
- **Workspace Shell (`.fl-workspace-shell`):** `248px` sticky sidebar + flexible main content on desktop (`> 960px`); collapses cleanly into wrapped pill navigation on tablet/mobile (`<= 960px`) with zero horizontal scroll.
- **Split Map Discovery (`.fl-split-map-layout`):** Synchronized `1.15fr` Leaflet/OSM map canvas (`.fl-map-frame`, `440px` desktop / `320px` mobile) beside `1fr` filterable lab cards on `> 1024px`, stacking cleanly on tablet and mobile.
- **Exclusive Navigation States:**
  - `.fl-nav-link--active`: single-source `aria-current="page"` + bottom Royal Blue indicator, zero bold jitter (`font-weight: 600` in both states), distinct `:focus-visible` ring.
  - `.fl-subnav-tab--active`: exclusive tab underline for Labs sub-nav, Marketplace, AI 5-module studio, Lab Portal, and Admin governance console.
- **Feedback & Disclosure Patterns:** `.fl-sandbox-banner` (explicit Sandbox & Scientific Honesty disclosures), `.fl-modal-backdrop` / `.fl-modal-panel` (Archive viewer & Marketplace offer modals), `.fl-skeleton` (non-blocking lazy route fallback).

---

## 4. Responsive Breakpoints & Bilingual Typography

- **Tested Viewports:** `1920×1080`, `1440×900`, `1280×800`, `1024×768`, `768×1024`, `430×932`, `390×844`, and `360×800` — all verified `0px` horizontal overflow in Playwright.
- **Vietnamese & English Diacritics:** Inter / Roboto system stack renders Vietnamese glyphs cleanly without clipping across all weights (`400`–`700`).
- **Localization Coverage:** `18` VI + `18` EN namespaces verified for 100% recursive key parity (`frontend/tests/i18n-parity.test.ts`).

---

## 5. Editorial Photography System & Asset Governance

- **Editorial Layout Primitives (`frontend/src/styles/global.css`):** `.fl-hero-carousel` (`5` unique Hero slides with `.fl-hero-stage-bg` gradient & `opacity: 0.03` pure-CSS grain), `.fl-hero-grid`, `.fl-editorial-frame` & `.fl-photo-card` (aspect-locked `3:2` frames respecting `prefers-reduced-motion: reduce`), `.fl-service-grid`, `.fl-editorial-split`, `.fl-skip-link`, and `.fl-editorial-banner`.
- **Licensed Local WebP Registry:** All `18` unique local photography assets (`17` Web assets + `1` dedicated Mobile Hero = `1.547 MiB` total, minimum 64-bit dHash distance = `17`, zero Hero reuse) are bundled via `frontend/src/assets/images/index.ts` and documented in [IMAGE_PROVENANCE.json](../../frontend/src/assets/images/IMAGE_PROVENANCE.json) and root [ASSET_LICENSES.md](../../ASSET_LICENSES.md), enforced continuously by `testing/scripts/audit-image-assets.mjs`.
