# UI/UX Design System — FilmLab (Water & Metal × Editorial Analog)

**Design Tokens & CSS Sources:** `frontend/src/theme/{colors,typography,spacing,shadows,motion}.css`, `frontend/src/styles/global.css`
**Mobile Theme Source:** [filmlab_theme.dart](../../mobile/lib/core/theme/filmlab_theme.dart)
**Asset Provenance & Licenses:** [ASSET_LICENSES.md](../../ASSET_LICENSES.md) · [IMAGE_PROVENANCE.json](../../frontend/src/assets/images/IMAGE_PROVENANCE.json)

---

## 1. Visual Language & Editorial Analog Identity

FilmLab combines **editorial photography magazine discipline** (derived from Al Jazeera's grid & ruled hierarchy in `docs/05-ui-ux/ALJAZEERA_REFERENCE.md`) with **precision analog darkroom storytelling** and **modern enterprise clarity**:

- **Light Mode — Archival Ivory & Crisp Paper (`Water & Metal / Kim–Thủy`):** Pure white canvas (`#FFFFFF`), warm editorial film-table Ivory (`#FAF8F5`), Porcelain cards (`#F7F8FA`), deep Ink text (`#0F172A`), primary Film Blue (`#0052CC`), restrained Warm Bronze (`#9A5B13`), and subtle radial warm/cool hero stage (`--fl-hero-stage-bg`).
- **Dark Mode — Obsidian Midnight Darkroom (`Midnight Darkroom`):** Obsidian canvas (`#0B1120`), Deep Charcoal (`#111827`), elevated Slate (`#1E293B`), crisp Paper ink (`#F8FAFC`), Luminous Blue (`#60A5FA`), and Warm Amber (`#FBBF24`) accents calibrated to maintain >= `4.5:1` WCAG 2.2 AA contrast.
- **No Hardcoded Component Colors:** All styling consumes CSS custom properties (`var(--fl-*)`); interactive Leaflet map pins read active CSS tokens dynamically via `getComputedStyle(document.documentElement)` on theme switches (`LabMapPanel.tsx`), and Recharts consumes `CHART_PALETTE`.

---

## 2. 5-Slide Editorial Hero Carousel (`HeroCarousel.tsx`)

Upgraded from `4` slides to **5 unique visual stories** (`HERO-01` .. `HERO-05`), never reusing images anywhere else in the app:

1. **Slide 01 — Brand Story & Identity (`analog`):** *"Mỗi cuộn phim, một câu chuyện."* / *"Every roll tells a story."* -> Explore Film Labs (`/labs`) & Discover FilmLab AI (`/ai`)
2. **Slide 02 — Film Lab Discovery & Trust (`discovery`):** *"Tìm Film Lab dành riêng cho bạn."* / *"Find your perfect Film Lab."* -> Search Labs on Map (`/labs`) & Compare Film Labs (`/labs/compare`)
3. **Slide 03 — Darkroom Order & Workflow (`processing`):** *"Theo dõi từng khoảnh khắc phim được hồi sinh."* / *"Follow your film's journey."* -> Adapts cleanly via `useAuth()` (`Track my orders` -> `/customer/orders` when authenticated; `Book roll processing` -> `/customer/orders/new` when guest)
4. **Slide 04 — Private Archive & Community (`archive`):** *"Lưu giữ những điều không thể chụp lại."* / *"Preserve the moments that matter."* -> Open Digital Archive (`/customer/archive`) & Explore Community (`/community`) (`object-position: center 22%` preserving contact-sheet framing)
5. **Slide 05 — FilmLab AI Precision Studio (`ai`):** *"Khám phá nhiếp ảnh cùng trí tuệ nhân tạo."* / *"A new perspective on analog photography."* -> Open AI Workspace (`/ai`) & Match a compatible Lab (`/ai?tab=recommender`)

### Interactive, Performance & Accessibility Controls
- **Controls:** Synchronized active pill pagination (`1 / 5`..`5 / 5`), Pause/Play toggle (`aria-pressed`), Previous/Next wrap-around arrows, keyboard navigation (`ArrowLeft`, `ArrowRight`, `Home`, `End`) without stealing button focus, and horizontal touch swipe (`>= 42px` threshold).
- **Responsible Autoplay:** Automatically pauses on hover, focus-within, hidden browser tabs (`visibilitychange`), manual slide click, and when OS `prefers-reduced-motion: reduce` is enabled.
- **Tactile Analog Polish:** Pure CSS `.fl-hero-carousel::before` subtle grain (`opacity: 0.03`, zero external assets), progressive slide preload of only the next slide, and eager high-priority LCP loading (`fetchPriority="high"`) on Slide 01.

---

## 3. Multi-Portal & Accessibility Standards (WCAG 2.2 AA)

- **Skip-to-Content Keyboard Shortcut:** Hidden `.fl-skip-link` in `MainLayout.tsx` jumps straight to `#main-content`.
- **Focus Visibility:** Explicit `:focus-visible` outlines plus `--fl-focus-ring` halo across buttons, nav links, carousel dots, inputs, and FAQ accordions.
- **Complete Portal States:** Every consumer & operational portal (Public Home/Labs/Compare/Marketplace/Community/AI, Customer Orders/Archive/Payments/Delivery/Profile, Lab Portal, Expert Portal, Delivery Partner Portal, Admin Portal) handles loading/skeleton shimmer (`prefers-reduced-motion` safe), empty states, permission-denied guards, error banners, and horizontally wrapped responsive tables (`overflowX: 'auto'`).
- **Mobile Compact Header (`<= 440px`):** Tested at `360x800`, `390x844`, and `430x932` with **`0px` horizontal overflow** across Home, Labs, AI Studio, and Drawer views.
- **Flutter Mobile Companion:** Synchronized Water & Metal `FilmLabTheme` Light/Dark tokens (`CardThemeData` hairline borders, `12px` corners) and dedicated `assets/images/hero-film-camera.webp` (`MOB-01`).
