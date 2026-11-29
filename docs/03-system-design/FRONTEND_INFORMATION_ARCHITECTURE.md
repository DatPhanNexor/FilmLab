# FRONTEND INFORMATION ARCHITECTURE — FILMLAB V11 RC

**Version:** 3.0 (V11 Editorial Visual Architecture & Full 6-Flow Coverage)
**Target Clients:** ReactJS Web (`frontend/`) & Flutter Mobile (`mobile/`)
**Design Principle:** Role-aware, task-oriented navigation; zero internal engineering jargon; exclusive active-state indication across primary nav, section sub-nav, and workspace sidebars.

---

## 1. Global Header & Primary Navigation

The global top header (`frontend/src/components/shared/Header.tsx`) presents **5 focused public items**, keeping navigation uncluttered across desktop (`1024px`–`1920px`), tablet (`768px`), and mobile (`360px`–`390px`):

| # | Route | VI Label | EN Label | Active Rule (`resolveActiveNavPath`) |
|---|---|---|---|---|
| 1 | `/` | `Khám phá` | `Explore` | Exact `/` |
| 2 | `/labs` | `Tìm Film Lab` | `Film Labs` | `/labs` and `/labs/*` (with dedicated sub-nav tabs for Directory & Map vs Compare) |
| 3 | `/marketplace` | `Chợ thiết bị` | `Marketplace` | `/marketplace` and `/marketplace/*` |
| 4 | `/community` | `Cộng đồng` | `Community` | `/community` and `/community/*` |
| 5 | `/ai` | `Trợ lý AI` | `AI Assistant` | `/ai` and `/ai/*` |

### Header Utility Controls (Persistent on Every Page)
- **Role-Scoped Workspace Shortcut:** Shown **only** when authenticated, linking strictly to the user's authorized workspace (`CUSTOMER` -> `/customer/orders`, `LAB_OWNER`/`STAFF` -> `/lab-portal`, `EXPERT` -> `/expert`, `DELIVERY_PARTNER` -> `/delivery`, `ADMIN` -> `/admin`). Unauthenticated guests never see Admin, Lab Portal, Expert, or Delivery links.
- **Notifications Shortcut (`/notifications`):** Shown only when authenticated.
- **Language Switcher (`[ VI | EN ]`):** Instant `react-i18next` toggle persisted to `localStorage` (`filmlab_lang`), syncing `<html lang>` and `document.title` without reload or form loss.
- **Theme Switcher (`[ ☀ | ☾ | ◐ ]`):** Instant Light / Dark / System switcher persisted to `localStorage`, reactive to `prefers-color-scheme`, zero-FOUC bootstrap via `public/theme-init.js`.
- **Account / Sign-In Pill (`/login`):** Displays `Đăng nhập` / `Sign in` for guests or localized role badge for signed-in users.

---

## 2. Complete Web Route Map & Code-Splitting Strategy

| Domain | Route | Component | Loading | Role Guard | Backing Microservice(s) |
|---|---|---|---|---|---|
| Public Explore | `/` | `HomePage` (45/55 Editorial Hero, 4 Service Cards, Labs, AI Showcase, Marketplace & Community Showcases) | Eager | Public | `lab` |
| Lab Discovery & Map | `/labs` | `LabDiscoveryPage` + lazy `LabMapPanel` | Eager + Lazy Map | Public | `lab` (`GET /api/v1/labs` with Haversine distance) |
| Lab Comparison | `/labs/compare` | `LabComparePage` | Eager | Public | `lab` |
| Lab Profile & Reviews | `/labs/:id` | `LabDetailPage` | Eager | Public (write review: Auth) | `lab`, `review` |
| Analog Marketplace | `/marketplace` | `MarketplacePage` (Editorial banner, Seller Accept/Decline, Buyer Cancel & Rate Seller) | Lazy | Public browse; Auth post/offer/status/rate/report | `marketplace`, `review` |
| Community & Events | `/community` | `CommunityPage` (Editorial banner, Ask/Discussion `QA` composer, Event RSVP) | Eager | Public browse; Auth ask/register event | `community` |
| FilmLab AI Studio | `/ai` | `AiWorkspacePage` | Lazy | Public Recommender & KG; Auth RAG/Semantic/CV | `ai`, `lab` |
| Customer Orders | `/customer/orders` | `CustomerOrdersPage` | Eager | Authenticated (`CustomerWorkspaceShell`) | `order`, `workflow` |
| Book Order | `/customer/orders/new` | `CreateOrderPage` | Eager | Authenticated (`CustomerWorkspaceShell`) | `order`, `lab` |
| Digital Film Archive | `/customer/archive` | `DigitalArchivePage` | Lazy | Authenticated (owner-scoped) | `media`, `ai` (link) |
| Sandbox Payments | `/customer/payments` | `PaymentsPage` | Lazy | Authenticated (owner-scoped) | `payment`, `order` |
| Pickup & Delivery | `/customer/delivery` | `DeliveryPage` | Lazy | Authenticated (owner-scoped) | `logistics`, `order` |
| Notifications | `/notifications` | `NotificationsPage` | Lazy | Authenticated (owner-scoped) | `notification` |
| Profile & Settings | `/profile` | `ProfileSettingsPage` | Lazy | Authenticated | `profile` |
| Film Lab Operations | `/lab-portal` | `LabPortalPage` | Lazy | `LAB_OWNER`, `STAFF`, `ADMIN` (Pricing & Staff tabs restricted to `LAB_OWNER`/`ADMIN`) | `order`, `workflow`, `media`, `lab`, `review` |
| Expert Knowledge Hub | `/expert` | `ExpertPortalPage` | Lazy | `EXPERT`, `ADMIN` | `community` |
| Delivery Partner Console | `/delivery` | `DeliveryPartnerPortalPage` | Lazy | `DELIVERY_PARTNER`, `ADMIN` | `logistics` |
| Platform Administration | `/admin` | `AdminPortalPage` (8 governance tabs incl. Sandbox Payments & Refunds) | Lazy | `ADMIN` only | `lab`, `profile`, `marketplace`, `community`, `review`, `payment`, `platform-operations` |
| Auth & Callback | `/login`, `/register`, `/auth/callback` | `AuthPage` | Eager | Public | Supabase Auth + `profile` |
| Information & Support | `/about`, `/help`, `/privacy`, `/terms` | `StaticInfoPage` | Eager | Public | Static bilingual i18n namespaces |

---

## 3. Footer Structure (Timeless Branding)

The responsive 3-column Footer (`frontend/src/components/shared/Footer.tsx`) contains:
1. **Brand Column:** Original FilmLab SVG mark + localized description.
2. **Explore Column:** Find a Film Lab (`/labs`), Compare Labs (`/labs/compare`), Marketplace (`/marketplace`), Community (`/community`), AI Assistant (`/ai`).
3. **Information & Support Column:** About FilmLab (`/about`), Help Center (`/help`), Privacy Policy (`/privacy`), Terms of Service (`/terms`).
4. **Bottom Notice (Timeless):** `FilmLab. Bảo lưu mọi quyền.` (VI) / `FilmLab. All rights reserved.` (EN) — zero hardcoded or displayed copyright years.

---

## 4. Flutter Mobile Navigation Architecture (`mobile/`)

5-destination `NavigationBar` with persistent VI/EN and Light/Dark/System controls in `FlutterSecureStorage`:
1. **Labs:** Bundled `18.2 KB` WebP hero banner, city focus chips (`All`, `HCMC`, `Hanoi`), straight-line distance disclosure, Lab Detail + Quick Book sheet (`POST /orders`), and 2-Lab Comparison modal.
2. **Orders:** Authenticated customer orders with localized status labels, VND formatting, tap-to-inspect 8-stage Workflow Timeline sheet, and `PENDING` order cancellation.
3. **Explore:** Marketplace listings (with explicit Sandbox notice) + Community guides & events.
4. **Assistant:** Photography AI Q&A (passing active `lang`), live Hard-Constraint Lab Recommender chips (`35mm`/`120` × `C-41`/`B&W`/`ECN-2`), Photography Knowledge Graph chips, and scientific honesty notice.
5. **Account:** Supabase / preview sign-in, private Digital Film Archive scans summary, Notifications summary, Sandbox Payments & Pickup/Delivery shipments summaries, theme segmented control, and timeless brand notice.
