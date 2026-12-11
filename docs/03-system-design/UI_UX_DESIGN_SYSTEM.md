# UI/UX Design System — FilmLab (Water × Ocean Blue Editorial Analog)

**Design Tokens & CSS Sources:** [DESIGN.md](DESIGN.md) · `frontend/src/theme/{colors,typography,spacing,shadows,motion}.css`, `frontend/src/styles/global.css`
**Mobile Theme Source:** [filmlab_theme.dart](../../mobile/lib/core/theme/filmlab_theme.dart)
**Asset Provenance & Licenses:** [ASSET_LICENSES.md](../ASSET_LICENSES.md) · [IMAGE_PROVENANCE.json](../../frontend/src/assets/images/IMAGE_PROVENANCE.json)

---

## 1. Visual Language & Water × Ocean Blue Identity

FilmLab combines **editorial photography magazine discipline** (derived from `docs/05-ui-ux/ALJAZEERA_REFERENCE.md`) with **precision analog darkroom clarity** built around our **Water × Ocean Blue** token system:

- **Light Mode — Neutral Sea-Mist & Ocean Blue (`--fl-bg-canvas`):** Clean off-white canvas (`#F8FBFF`), soft ice-blue accent tint (`#EAF6FF`), crisp Glacier surface (`#F0F7FC`), Deep Ink typography (`#071421`), high-contrast AA Primary (`#0369A1`), Interactive Ocean (`#0284C7`), Azure (`#0EA5E9`), and restrained Warm Amber status accents calibrated to >= `4.5:1` WCAG 2.2 AA contrast.
- **Dark Mode — Midnight Abyss (`--fl-bg-canvas`):** Deep Ocean Midnight canvas (`#071421`), Elevated Slate Navy (`#0F2033`), Deep Ocean card fills (`#152940`), Crisp White ink (`#F8FBFF`), Luminous Sky Blue primary (`#38BDF8`), and Deep Cyan borders.
- **Zero External Fonts & Zero Hardcoded Component Colors:** Removed external Google Fonts CDN stylesheet links from `frontend/index.html` (`font-src 'self' data:`). All UI components consume CSS custom properties (`var(--fl-*)`); `LabMapPanel.tsx` reads active `--fl-*` tokens dynamically via `getComputedStyle(document.documentElement)` on theme switches, and Recharts consumes `CHART_PALETTE`.

---

## 2. Cinematic 5-Slide Autoplay Hero Carousel (`HeroCarousel.tsx`)

Presents **5 unique curated stories** (`HERO-01` .. `HERO-05`), never reusing images elsewhere in the application:

1. **Slide 01 — Brand Story (`analog`):** *"Mỗi cuộn phim, một câu chuyện."* / *"Every roll tells a story."* -> Explore Film Labs (`/labs`) & Discover FilmLab AI (`/ai`)
2. **Slide 02 — Film Lab Discovery (`discovery`):** *"Tìm Film Lab dành riêng cho bạn."* / *"Find your perfect Film Lab."* -> Search Labs on Map (`/labs`) & Compare Film Labs (`/labs/compare`)
3. **Slide 03 — Darkroom Tracking (`processing`):** *"Theo dõi hành trình từng cuộn phim."* / *"Follow your film's journey."* -> Clean stainless-steel processing rack imagery (`HERO-03`, `aiGenerated: true` disclosed) + auth-aware CTA (`Track my orders` -> `/customer/orders` when authenticated; `Book roll processing` -> `/customer/orders/new` when guest)
4. **Slide 04 — Archive & Community (`archive`):** *"Lưu giữ những khoảnh khắc vô giá."* / *"Preserve the moments that matter."* -> Open Digital Archive (`/customer/archive`) & Explore Community (`/community`)
5. **Slide 05 — FilmLab AI Studio (`ai`):** *"Khám phá nhiếp ảnh cùng trí tuệ nhân tạo."* / *"A new perspective on analog photography."* -> Open AI Workspace (`/ai`) & Match a compatible Lab (`/ai?tab=recommender`)

### Motion, Controls & Accessibility Discipline
- **Clean Frameless Layout:** Zero visible `"Slide 01"`, `"1 / 5"`, technical camera captions, separator rules, inner image borders, or noisy left/right arrows; displays `5` subtle animated clickable progress pills (`.fl-carousel-dots`) paired with a discreet Pause/Play icon button (`.fl-carousel-icon-btn`).
- **Autoplay & Reduced-Motion Safety:** Continuous infinite loop (`1 → 2 → 3 → 4 → 5 → 1`) at `5500ms` with `720ms` opacity + subtle depth crossfade (`.fl-hero-slide-layer`); automatically pauses on mouse hover, focus-within, and hidden tabs (`visibilitychange`) and resumes on leave/focusout/tab-return unless paused explicitly or `prefers-reduced-motion: reduce` is active.
- **Full Input Parity:** Supports click/tap progress pills, keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) inside the carousel region, horizontal touch swipe (`>= 42px`), eager high-priority LCP loading (`fetchPriority="high"`) on Slide 01, and responsive `0px` horizontal overflow (`360px`–`1920px`).

---

## 3. Real Geographic Vector Map (`LabMapPanel.tsx`)

- **Vector Engine & Offline Regional Archive:** Powered by **MapLibre GL JS `v5` + `pmtiles` + `@protomaps/basemaps`** reading self-hosted `filmlab-vn-metro.pmtiles` (`33.1 MB`, Protomaps `20261201.pmtiles` zooms `0–15` covering `Ho Chi Minh City`, `Hanoi`, and `Da Nang`) via HTTP `206` Byte-Range requests, local OFL `Noto Sans` `.pbf` glyphs, and local Protomaps v4 sprites—with zero dependency on `tile.openstreetmap.org` or CSS checkerboard grids.
- **Ocean-Blue Light/Dark Basemap & 3D Extrusions:** Switches basemap styles cleanly with `ThemeContext`, renders clustered lab markers, selected golden haloes, 3D building extrusion (`Nghiêng 3D` / `3D Tilt`), `Bao quát Lab` / `Về tâm bản đồ` controls, and honest handling of denied geolocation, `DIRECTORY_ONLY` labs, explicit civic distance reference points (zero fake `0.0 km`), and unconfigured OSRM routing.

---

## 4. Mobile & Verification Parity

- **Flutter Mobile Companion:** Synchronized Water × Ocean Blue `FilmLabTheme` (`CardThemeData` hairline borders, `#0369A1` / `#0284C7` / `#38BDF8` / `#F8FBFF` / `#071421`) and dedicated `hero-film-camera.webp` (`MOB-01`).
- **Verification:** `audit-image-assets.mjs` **`18/18 PASS`** (`2.051 MiB` total `.webp`, min pairwise 64-bit dHash distance `17`), Frontend Vitest **`8/8` suites / `55/55` tests PASS**, Live Playwright **`10/10 PASS`**.
