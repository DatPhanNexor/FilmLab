---
version: 1.0.0
name: FilmLab Water & Metal Design System
description: Editorial Photography meets Modern SaaS & Enterprise Dashboard. Derived structurally from Al Jazeera's disciplined flat hairline-ruled editorial layout (archived in docs/05-ui-ux/ALJAZEERA_REFERENCE.md via getdesign@0.6.26), completely re-branded with FilmLab's original Kim–Thủy (Water & Metal) identity in pure white, silver, royal blue, cobalt, sky cyan, and deep navy across Light, Dark, and System modes with WCAG 2.2 AA contrast.

colors:
  light:
    bg-canvas: "#FFFFFF"
    bg-ivory: "#F8FBFF"
    bg-porcelain: "#F1F6FB"
    bg-ice: "#EAF6FF"
    bg-sky-tint: "#DBEAFE"
    brand-primary: "#0369A1"
    brand-cobalt: "#0284C7"
    brand-navy: "#071421"
    accent-sky: "#0EA5E9"
    accent-cyan: "#38BDF8"
    accent-silver: "#CBD5E1"
    border-hairline: "#DCE7F3"
    border-strong: "#B8CBE0"
    text-primary: "#071421"
    text-secondary: "#334E68"
    text-muted-decorative: "#829AB1"
    text-muted-aa: "#51687D"
    semantic-success: "#15803D"
    semantic-warning: "#B45309"
    semantic-danger: "#DC2626"
    semantic-info: "#0369A1"
  dark:
    bg-canvas: "#071421"
    bg-nav: "#091726"
    bg-surface: "#0F2033"
    bg-elevated: "#162A40"
    brand-primary: "#38BDF8"
    accent-sky: "#0EA5E9"
    accent-cyan: "#7DD3FC"
    border-hairline: "#1E354D"
    border-strong: "#2F4D6D"
    text-primary: "#F8FBFF"
    text-secondary: "#CBD5E1"
    text-muted: "#94A3B8"
    semantic-success: "#4ADE80"
    semantic-warning: "#FBBF24"
    semantic-danger: "#F87171"
    semantic-info: "#38BDF8"

typography:
  font-sans: "'Inter', 'Roboto', system-ui, -apple-system, sans-serif"
  font-mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
  scale:
    display-xl: { size: 40px, weight: 700, lineHeight: 1.18, tracking: -0.02em }
    headline-lg: { size: 32px, weight: 700, lineHeight: 1.24, tracking: -0.015em }
    headline-md: { size: 24px, weight: 700, lineHeight: 1.30, tracking: -0.01em }
    headline-sm: { size: 18px, weight: 600, lineHeight: 1.35, tracking: 0 }
    section-eyebrow: { size: 13px, weight: 600, lineHeight: 1.2, tracking: 0.08em, transform: uppercase }
    body: { size: 16px, weight: 400, lineHeight: 1.55 }
    body-sm: { size: 14px, weight: 400, lineHeight: 1.48 }
    caption: { size: 12px, weight: 500, lineHeight: 1.4 }

radius:
  xs: 4px
  sm: 6px
  md: 10px
  lg: 14px
  pill: 9999px

motion:
  fast: 150ms cubic-bezier(0.2, 0, 0, 1)
  normal: 220ms cubic-bezier(0.2, 0, 0, 1)
---

# FilmLab Design System — Water & Metal (Kim – Thủy)

## 1. Design Philosophy & Editorial Heritage

FilmLab bridges **analog film craft** with **precision cloud workflows**. Structurally inspired by the Al Jazeera editorial design system (imported via `getdesign@0.6.26` and archived at `docs/05-ui-ux/ALJAZEERA_REFERENCE.md`), FilmLab adopts:
- **Flat, hairline-ruled visual discipline**: 1px Silver (`#CBD5E1`) / Slate (`#334155`) rules and structured whitespace replace heavy drop shadows and gimmicky neon/glassmorphism.
- **Section Eyebrow Bar Lockup**: Every major section opens with a crisp 4px vertical Royal Blue (`#0052CC` / `#60A5FA`) bar beside an uppercase section eyebrow label — echoing editorial authority in FilmLab's own Water & Metal identity.
- **Film Processing Vertical Timeline**: Inspired by live-blog minute-by-minute rails, every roll's 8-stage darkroom progress renders along a crisp Silver rail (`#CBD5E1`) with Cobalt/Sky active step indicators.
- **Zero Al Jazeera Branding**: No orange (`#fa9000`), amber, gold, or broadcast logos are carried over. FilmLab owns an independent **Water & Metal (Kim – Thủy)** visual identity.

---

## 2. Color Palette & WCAG 2.2 AA Accessibility

### Light Mode (Kim – Thủy)
- **Surfaces:** Pure White `#FFFFFF` (primary canvas), Porcelain White `#F8FAFC` (cards/tables), Ice Blue `#F0F8FF` (subtle editorial callouts), Sky Tint `#E0F2FE` (active filters/badges).
- **Brand Primary:** Royal Blue `#0052CC` (primary CTA, eyebrow bars, active indicators — contrast 7.0:1 on white), Cobalt Blue `#2563EB` (hover/links — contrast 5.17:1 on white), Deep Navy `#0F172A` (high-contrast buttons, editorial headers).
- **Accents:** Sky Blue `#0EA5E9`, Cyan `#06B6D4`, Silver `#CBD5E1` (dividers, aperture rings, film frame borders).
- **Typography:** Slate 900 `#0F172A` (primary), Slate 600 `#475569` (secondary — 7.58:1 on white), Slate 500 `#64748B` (accessible muted functional text — 4.76:1 on white). *Note:* Slate 400 `#94A3B8` (2.56:1 on white) is strictly restricted to non-essential decorative dividers/icons, never functional body/label text on light backgrounds.

### Dark Mode (Darkroom Slate)
- **Surfaces:** Main `#0B1120`, Navigation `#0F172A`, Surface `#1E293B`, Elevated `#263449`, Border `#334155`.
- **Brand & Accents:** Primary `#60A5FA` (contrast 7.6:1 on `#0B1120`), Accent `#38BDF8`, Cyan `#22D3EE`.
- **Typography:** Primary `#F8FAFC`, Secondary `#CBD5E1`, Muted `#94A3B8` (6.8:1 on `#0B1120`).

### Semantic Status Colors (Strictly Functional)
- **Success (`COMPLETED`, `APPROVED`):** `#15803D` (Light) / `#4ADE80` (Dark)
- **Warning (`PENDING`, `QC`, `DRYING`):** `#B45309` (Light) / `#FBBF24` (Dark)
- **Danger (`REJECTED`, `CANCELLED`, Error):** `#DC2626` (Light) / `#F87171` (Dark)
- **Info (`CONFIRMED`, `DEVELOPING`, `SCANNING`):** `#0369A1` (Light) / `#38BDF8` (Dark)

---

## 3. Original FilmLab Logo Mark

The original geometric SVG logo combines:
1. A **35mm film frame** with subtle sprocket cut-outs (`#CBD5E1` silver rim / `#0F172A` frame).
2. A stylized **camera aperture iris** in Royal Blue (`#0052CC` / `#60A5FA`).
3. A fluid **water wave arc** (`#0EA5E9` / `#22D3EE`) symbolizing darkroom chemical washing and Water-Metal harmony.

---

## 4. Mandatory Persistent Header Controls

Every page (Public, Customer, Lab, Expert, Delivery, Admin) renders a unified top header containing:
- Brand Logo + Portal Navigation
- **`[ VI | EN ]`** instant language segmented control (no page reload, preserves active form inputs)
- **`[ ☀ | ☾ | ◐ ]`** Light / Dark / System theme segmented control (`aria-pressed`, keyboard navigable, `localStorage` persisted, `prefers-color-scheme` reactive, zero-FOUC bootstrap script in `index.html`).

---

## 5. Implementation Token Locations

All tokens live centrally in `frontend/src/theme/`:
- `colors.css` — Light & Dark CSS custom properties (`:root` and `[data-theme="dark"]`)
- `typography.css` — Font imports (Inter/Roboto Vietnamese subsets) and type scale utilities
- `spacing.css` — 4px/8px grid & container widths
- `shadows.css` — Minimal elevation (flat surfaces, subtle dropdown/modal shadows only)
- `motion.css` — 150–220ms transitions respecting `prefers-reduced-motion: reduce`
- `index.ts` — Typed token exports for charts (Recharts) and dynamic components
