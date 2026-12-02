# FilmLab — Live Browser E2E Verification Report (Playwright Suite)

**Execution Date:** `2026-12-02T06:52:26.829Z` (Rebuilt `film-lab-frontend-1` with Ocean Blue Design System, Autoplay 5-Slide Hero & MapLibre/PMTiles Offline Vector Map)
**Target Frontend:** `http://127.0.0.1:5173` (`film-lab-frontend-1` Nginx unprivileged container `uid=101(nginx)` on `alpine:3.23`)
**Target Backend:** `http://127.0.0.1:3000/api/v1` (`film-lab-api-gateway-1` + `13` Business Microservices + PostgreSQL 16 + Apache Kafka `4.4.0` KRaft; `17/17` healthy)
**Browser Engine:** Headless Chromium (`C:\Program Files\Google\Chrome\Application\chrome.exe`) via `playwright-core`
**Raw JSON Artifact:** [playwright-report.json](../../testing/reports/frontend/playwright-report.json)
**Screenshots Directory:** `testing/reports/frontend/screenshots/` (`01-slide-1.png`..`01-slide-5.png`, `01-home-desktop.png`, `02-home-en.png`, `03-home-dark.png`, `04-labs-map-discovery.png`, `04b-labs-map-dark.png`, `05`–`16`, `17-home-carousel-mobile-390.png`)
**Offline Self-Hosted Vector Map Verification:** Playwright blocked all non-local external HTTP requests (`externalRequests: 0`); Nginx served `/maps/data/filmlab-vn-metro.pmtiles` via **`41` HTTP `206` Byte-Range responses** and local `Noto Sans` `.pbf` glyphs via **`21` HTTP `200` responses**, while an isolated context blocking `/maps/data/**` independently verified `[data-testid="filmlab-map-unavailable"]`.
**Overall Result:** **PASS (`10/10` checks, `14` loaded homepage `<main>` images with `0` broken images, `5` Hero Carousel slides with autoplay & reduced-motion guard, `5` unique Hero images, `0` external requests, `0` console errors, `0` page errors, `0` HTTP `5xx` responses)**

---

## 1. Test Execution Matrix

| # | Browser E2E Check | Status | Duration | Verified Evidence |
|---|---|---|---|---|
| 01 | Homepage renders cinematic 5-slide autoplay Hero, clean controls, 5-link header, and zero broken images | **PASS** | 10,813 ms | Verified **`14`** loaded `<img>` elements (`brokenImages: 0`), genuine `5.5s` automatic advance (`analog -> discovery`), Pause/Play toggle, `prefers-reduced-motion: reduce` guard, `carouselSlidesVerified: 5`, `uniqueHeroImages: 5`, zero visible slide counters/arrows, CWV timing (`domContentLoadedMs: 117`, `loadEventMs: 118`, `firstContentfulPaintMs: 482`), hidden mobile hamburger on desktop, and timeless footer. |
| 02 | Language switcher `[ VI \| EN ]` instant switch + reload persistence | **PASS** | 1,797 ms | Instant EN switch (`"Every roll tells a story."`, `"FilmLab. All rights reserved."`) persisted `<html lang="en">` across `page.reload()` (`02-home-en.png`) and restored VI cleanly. |
| 03 | Theme switcher `[ Light \| Dark \| System ]` + reload persistence | **PASS** | 1,398 ms | Persisted `data-theme="dark"` across `page.reload()` (`03-home-dark.png`) with Ocean Midnight contrast (`#071421` canvas) and reactive vector map theming. |
| 04 | Real MapLibre + self-hosted PMTiles (HTTP `206`), Light/Dark map, denied geo, honest routing & Compare sub-nav | **PASS** | 9,355 ms | Direct HTTP `206` probe (`Accept-Ranges: bytes`, `application/vnd.pmtiles`) + MapLibre WebGL rendering (`37` PMTiles `206` reads during `/labs` checks, `21` local `.pbf` `200` reads, `0` external requests), Light HCMC (`04-labs-map-discovery.png`) & Dark Hanoi (`04b-labs-map-dark.png`) vector maps, denied-geolocation warning banner, zero fake `0.0 km`, honest unconfigured OSRM notice, isolated PMTiles-missing unavailable fallback, exclusive `/labs/compare` (`05-labs-compare.png`), and `/labs/:id` (`06-lab-detail.png`). |
| 05 | FilmLab AI Workspace renders all 5 modules cleanly with live Recommender & Knowledge Graph | **PASS** | 1,272 ms | Verified all 5 ARIA tabs (`07-ai-assistant.png`), live Hard-Constraint Lab Recommender (`08-ai-recommender.png`), 16-entity / 25-relation Knowledge Graph SVG (`09-ai-knowledge-graph.png`), and honest `HEURISTIC` CV disclosure (`10-ai-scan-quality.png`). |
| 06 | Marketplace & Community pages render live backend state cleanly | **PASS** | 1,078 ms | Verified Marketplace Sandbox disclosure + live PostgreSQL listings (`11-marketplace.png`) and Community banner + live published guides (`12-community.png`). |
| 07 | About, Help FAQ accordion, Privacy (geo disclosure), and Terms work in VI & EN | **PASS** | 1,138 ms | Verified all 4 info pages cleared primary header underline (`[]`), Privacy opt-in geo disclosure, and Help keyboard `Enter` FAQ accordion (`13-help-faq.png`). |
| 08 | Auth page & RBAC route guards protect Customer, Lab, Expert, Delivery, and Admin portals | **PASS** | 3,357 ms | Verified fail-closed gateway `POST /api/v1/auth/dev-token` -> `HTTP 403`, login page (`14-login.png`), and unauthenticated access guards across all 5 protected workspaces. |
| 09 | Zero horizontal overflow across 7 Desktop, Laptop, Tablet & Mobile viewports | **PASS** | 7,682 ms | **`0px` horizontal overflow** on both `/` and `/labs` across `1920×1080`, `1280×800`, `1024×768`, `768×1024`, `430×932`, `390×844`, and `360×800`, plus Mobile `390×844` Hero Carousel (`17-home-carousel-mobile-390.png`), AI Studio (`15-ai-mobile-390.png`) & Drawer (`16-mobile-drawer.png`). |
| 10 | Zero browser console errors, page errors, and `5xx` HTTP responses | **PASS** | 2 ms | `consoleErrors: 0`, `pageErrors: 0`, `server5xxErrors: 0`. |

---

## 2. Reproducibility Command

```powershell
Set-Location D:\Project\FilmLab
node testing/playwright/e2e.mjs
```
