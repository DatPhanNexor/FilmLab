# FilmLab — Live Browser E2E Verification Report (Playwright V11 RC)

**Execution Date:** 2026-11-29 (`v1.8.0-rc1` — V11 Premium Visual Experience, Licensed Photography Assets, Functional Gap Closure & Release Candidate)
**Target Frontend:** `http://127.0.0.1:5173` (live rebuilt `film-lab-frontend-1` Nginx unprivileged container on `alpine:3.23.8`, `0` Trivy HIGH/CRITICAL CVEs)
**Target Backend:** `http://127.0.0.1:3000/api/v1` (live `film-lab-api-gateway-1` + `13` Business Microservices incl. rebuilt `ai` & `marketplace` + PostgreSQL + RabbitMQ)
**Browser Engine:** Headless Chromium (`C:\Program Files\Google\Chrome\Application\chrome.exe`) via `playwright-core`
**Raw JSON Artifact:** [playwright-report.json](../../testing/reports/frontend/playwright-report.json)
**Screenshots Directory:** `testing/reports/frontend/screenshots/` (`01` through `16`, plus `before-v11/` baseline set)
**Offline Map Tile Note:** `offlineMapTileFallback: true` — host DNS to `tile.openstreetmap.org` is offline in this environment, so Playwright fulfilled map tiles with a local 256×256 SVG cartographic grid tile while verifying live Leaflet rendering, Haversine straight-line pins, and Nginx CSP (`img-src 'self' data: https://*.supabase.co https://tile.openstreetmap.org`).
**Overall Result:** **PASS (`10/10` checks, `10` verified homepage images with `0` broken images, `0` console errors, `0` page errors, `0` HTTP `5xx` responses)**

---

## 1. Test Execution Matrix

| # | Browser E2E Check | Status | Duration | Verified Evidence |
|---|---|---|---|---|
| 01 | Homepage renders V11 editorial hero photography, 4 service cards, 5-link header, and zero broken images | **PASS** | 1,473 ms | Verified **`10`** loaded `<img>` assets (`brokenImages: 0`), 45/55 hero `"Mỗi cuộn phim, một câu chuyện."`, 4 visual Darkroom Service cards, hidden desktop hamburger at `1440×900`, timeless footer `"FilmLab. Bảo lưu mọi quyền."` (`0` copyright year), and zero academic/technical jargon (`768d`, `pgvector`, `ONNX pipeline`, `RAG architecture`) (`01-home-desktop.png`). |
| 02 | Language switcher `[ VI \| EN ]` instant switch + reload persistence | **PASS** | 1,344 ms | Instant EN switch (`"Every roll tells a story."`, `"FilmLab. All rights reserved."`) persisted `<html lang="en">` across `page.reload()` (`02-home-en.png`) and restored VI cleanly. |
| 03 | Theme switcher `[ Light \| Dark \| System ]` + reload persistence | **PASS** | 855 ms | Persisted `data-theme="dark"` across `page.reload()` (`03-home-dark.png`) with balanced contrast across warm photography frames and midnight `#0B1120` surfaces. |
| 04 | Lab Map Discovery, HCMC/Hanoi focus, Compare sub-nav exclusivity, and Lab Detail reviews | **PASS** | 1,058 ms | Live approved labs, Leaflet map, Haversine straight-line disclaimer, widened non-truncating filter bar (`04-labs-map-discovery.png`), exclusive `/labs/compare` sub-tab (`05-labs-compare.png`), and `/labs/:id` live community reviews (`06-lab-detail.png`). |
| 05 | FilmLab AI Workspace renders all 5 modules cleanly with live Recommender & Knowledge Graph | **PASS** | 982 ms | Verified all 5 ARIA tabs (`07-ai-assistant.png`), live Hard-Constraint Lab Recommender (`08-ai-recommender.png`), enriched live 16-entity / 25-relation Knowledge Graph SVG (`09-ai-knowledge-graph.png`), and honest `HEURISTIC` CV disclosure (`10-ai-scan-quality.png`). |
| 06 | Marketplace & Community pages render live backend state cleanly | **PASS** | 862 ms | Verified Marketplace warm ivory editorial banner + Sandbox disclosure + live PostgreSQL camera listings (`11-marketplace.png`) and Community editorial banner + live published guides (`12-community.png`). |
| 07 | About, Help FAQ accordion, Privacy (geo disclosure), and Terms work in VI & EN | **PASS** | 829 ms | Verified all 4 info pages cleared primary header underline (`[]`), Privacy opt-in geo disclosure, and Help keyboard `Enter` FAQ accordion (`13-help-faq.png`). |
| 08 | Auth page & RBAC route guards protect Customer, Lab, Expert, Delivery, and Admin portals | **PASS** | 2,704 ms | Verified fail-closed gateway `POST /api/v1/auth/dev-token` -> `HTTP 403`, Supabase login page (`14-login.png`), and unauthenticated access guards across all 5 protected workspaces. |
| 09 | Zero horizontal overflow across Desktop, Laptop, Tablet, and Mobile viewports | **PASS** | 4,685 ms | `0px` horizontal overflow across `1920×1080`, `1440×900`, `1024×768`, `768×1024`, `390×844`, and `360×800` on `/` and `/labs`, plus Mobile `390×844` AI Studio (`15-ai-mobile-390.png`) & Drawer (`16-mobile-drawer.png`). |
| 10 | Zero browser console errors, page errors, and `5xx` HTTP responses | **PASS** | 0 ms | `consoleErrors: 0`, `pageErrors: 0`, `server5xxErrors: 0`. |

---

## 2. Reproducibility Command

```powershell
Set-Location D:\Project\FilmLab
node testing/playwright/e2e.mjs
```
