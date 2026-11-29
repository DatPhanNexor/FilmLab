# FilmLab V9 — Enterprise Product Experience, Content Strategy & Complete Bilingual Internationalization Report

**Workspace:** `D:\Project\FilmLab`
**Target Remote Repository:** `https://github.com/DatPhanNexor/FilmLab.git`
**Audit & Closure Date:** 2026-11-29
**Preserved Architecture:** `13` NestJS Business Microservices + `1` API Gateway + ReactJS Vite Web (`5173`) + Flutter Mobile + PostgreSQL (`13` schemas) + RabbitMQ

---

## 1. Executive Summary

- **V9 Product Experience & Complete Bilingual Scope (`PASS`):** Removed all customer-facing academic/engineering terminology (`13 Microservices`, `API Gateway`, `4 Core Microservices`, `RBAC & Price Snapshot`, `Multi-tenant Lab isolation`, `Phase 1`/`Phase 2`, raw `WAITING_FOR_FILM` workflow enums, `Supabase ECC P-256`, mobile `Docker film-lab` / `API_BASE_URL` / `Dev JWT`), redesigned a responsive 3-column commercial Footer with live routes and dynamic copyright year, built four genuinely distinct bilingual information pages (`/about`, `/help`, `/privacy`, `/terms`), added a live `/community` route backed by `GET /api/v1/community/articles`, and eliminated hardcoded English labels and untranslated Vietnamese UI surfaces across both React Web and Flutter Mobile.
- **Automated & Live Verification After Final Code Edits (`PASS`):**
  - Web: `tsc --noEmit` (`0`), `eslint src tests` (`0`), `vite build` (`868 ms`, zero chunk warnings), Vitest **`5/5` files / `36/36` tests PASS**, Live Playwright Chromium **`11/11` PASS** (`0` console/page/`5xx` errors), `film-lab-frontend:latest` Trivy **`0` High/Crit CVEs**, Semgrep **`0` findings (`29` files)**, Gitleaks **`0` leaks**, `npm audit --omit=dev` **`0` vulnerabilities**, and **`17/17` containers `Up (healthy)`**.
  - Mobile: `dart format` (`0` changes), `flutter analyze` (`0` issues), `flutter test` (`4/4` tests), and `flutter build apk --debug` (`EXIT 0`).
- **Separate Non-Local Gates (`BLOCKED` / `NOT READY FOR COMMERCIAL LAUNCH`):** Legal Policy publication requires operator identity/contact/retention/refund configuration and counsel sign-off; Remote Supabase TLS CA / `001`–`006` migrations / Storage write probes, Snyk Code Org enablement (`SNYK-CODE-0005`), live device deep-link test, and Git push await explicit owner approval.

---

## 2. V8-to-V9 Changes Summary

| Area | V8 State | V9 Remediation |
|---|---|---|
| Footer | Single row reading `"FilmLab Enterprise AI Platform — Kiến trúc 13 Microservices & API Gateway."` | Responsive 3-column [Footer.tsx](frontend/src/components/shared/Footer.tsx) (`Explore` -> `/labs`, `/labs/compare`, `/community`; `Information & Support` -> `/about`, `/help`, `/privacy`, `/terms`; dynamic `© {year} FilmLab`) |
| Four Information Pages | [StaticInfoPage.tsx](frontend/src/pages/StaticInfoPage.tsx) rendered the same hardcoded English architecture paragraph for `/about`, `/help`, `/privacy`, and `/terms` | Built distinct VI/EN pages: About (`6` sections + CTAs), searchable & keyboard-accessible Help Center (`7` categories, `11` FAQs), 12-section Privacy Policy draft w/ sticky TOC, and 14-section Terms of Service draft w/ sticky TOC |
| `/community` & `/phase-2/*` | Footer Explore `Community` had no Web page; `/phase-2/*` displayed raw internal port numbers (`:3005`, `:3011`) | Built live [CommunityPage.tsx](frontend/src/features/community/CommunityPage.tsx) querying `GET /api/v1/community/articles` (`HTTP 200`); redirected `/phase-2/*` cleanly to `/community` |
| Customer-Facing Copy & Fallbacks | Hardcoded `4 Core Microservices`, `WAITING_FOR_FILM → ...`, `RBAC & Price Snapshot`, `SUPABASE AUTH & RBAC`, `120 Medium Format`, `Pickup`, `Spec`, `Package`, `Order`, `Total`, `City`, `User`, `Toggle menu` | Fully localized across `14` VI & `14` EN dictionaries + synced `document.title` and `<html lang>` in [MainLayout.tsx](frontend/src/layouts/MainLayout.tsx) & [i18n/index.ts](frontend/src/i18n/index.ts) |
| Flutter Mobile App | Displayed `'API: ${AppConfig.apiBaseUrl}'`, `'Docker film-lab'`, `'(Dev JWT)'`, raw `${o['status']}`, hardcoded English Explore headings | Updated [app_strings.dart](mobile/lib/l10n/app_strings.dart), [filmlab_shell.dart](mobile/lib/features/home/filmlab_shell.dart), [app_state.dart](mobile/lib/app/app_state.dart) (persisted locale/theme in `FlutterSecureStorage`), and [main.dart](mobile/lib/main.dart) (`supportedLocales` VI/EN) |

---

## 3. Customer-Facing Content Audit

Audited every file in `frontend/src/`, `mobile/lib/`, `frontend/index.html`, and all `vi/*.json` & `en/*.json` localization modules:
- **Pages & Layouts Audited:** `HomePage.tsx`, `AuthPage.tsx`, `StaticInfoPage.tsx`, `MainLayout.tsx`, `Header.tsx`, `LabDiscoveryPage.tsx`, `LabComparePage.tsx`, `LabDetailPage.tsx`, `CustomerOrdersPage.tsx`, `CreateOrderPage.tsx`, `LabPortalPage.tsx`, `AdminPortalPage.tsx`.
- **Auth & Store Contexts Audited:** `AuthContext.tsx` (replaced raw English `Supabase Auth...` strings caught in `authError` with localized `auth:authUnavailable`, `auth:authFailed`, `auth:registrationFailed`, `auth:callbackFailed`).
- **Mobile Audited:** `main.dart`, `app_state.dart`, `app_strings.dart`, `filmlab_shell.dart`.

---

## 4. Removed Academic and Technical Presentation Defects

The following customer-facing internal strings were completely removed or rewritten into customer-centric terminology (while keeping architecture/security docs intact in `docs/`, `README.md`, and Swagger):
1. Footer copyright `"FilmLab Enterprise AI Platform — Kiến trúc 13 Microservices & API Gateway."` -> `"© {{year}} FilmLab. Bảo lưu mọi quyền."` / `"© {{year}} FilmLab. All rights reserved."`
2. Static pages `"13-microservice architecture ... immutable order price snapshots, and role-based access control"` -> Replaced by distinct About, Help, Privacy, and Terms pages.
3. Static roadmap `/phase-2/*` listing `"Media Service (:3005)"`, `"AI Service (:3011)"`, `"Phase 2 — Planned"` -> Replaced by live `/community` feature (`CommunityPage`) with `/phase-2/*` redirecting cleanly to `/community`.
4. `HomePage.tsx`: `"4 Core Microservices"`, `"WAITING_FOR_FILM → DEVELOPING → SCANNING → QC → COMPLETED"`, `"RBAC & Price Snapshot"`, `"Multi-tenant Lab isolation"` -> Localized highlights card (`"Trải nghiệm trọn vẹn"`, localized stage names, locked VND pricing & private scans).
5. `AuthPage.tsx` / `auth.json`: `"SUPABASE AUTH & RBAC"`, `"ECC P-256 / ES256"`, `"Phase 1 demo personas"`, `"dev-token mode"`, raw `CUSTOMER` token in subtitle -> Clean account sign-in/preview copy.
6. `errors.json` & `orders.json`: `"API Gateway"`, `"Demo Mode"`, `"Backend sẽ xác minh & khóa giá"` -> Clean customer error & locked-unit-pricing wording.
7. Mobile `app_strings.dart` & `filmlab_shell.dart`: `'API: ${AppConfig.apiBaseUrl}'`, `'API Gateway'`, `'Docker film-lab'`, `'API_BASE_URL'`, `'Tải lại từ Backend'`, `'Đăng nhập (Dev JWT)'`, raw uppercase status codes.

---

## 5. Footer Redesign

Implemented [Footer.tsx](frontend/src/components/shared/Footer.tsx) styled in [global.css](frontend/src/styles/global.css):
- **Brand Column:** `FilmLabLogo` + `FilmLab` + tagline (`footer:description`) in both VI & EN.
- **Explore Column (`footer:exploreHeading`):** `Find a Film Lab` (`/labs`), `Compare Labs` (`/labs/compare`), `Community` (`/community`) — all three routes verified live.
- **Information & Support Column (`footer:supportHeading`):** `About FilmLab` (`/about`), `Help Center` (`/help`), `Privacy Policy` (`/privacy`), `Terms of Service` (`/terms`).
- **Dynamic Year Copyright:** Computes `new Date().getFullYear()` dynamically (`© 2026 FilmLab`).
- **Zero Invented Data:** Zero unconfigured emails, phone numbers, social links, fake metrics, or unnecessary decorative gradients/animations.

---

## 6. About FilmLab Implementation

Implemented `AboutView` in [StaticInfoPage.tsx](frontend/src/pages/StaticInfoPage.tsx) backed by [vi/about.json](frontend/src/i18n/locales/vi/about.json) and [en/about.json](frontend/src/i18n/locales/en/about.json):
- Required bilingual titles, introductions (`Kết nối đam mê. Lưu giữ giá trị.` / `Connecting passion. Preserving memories.`), and body overview.
- Six distinct structured sections: `Tầm nhìn / Our Vision`, `Sứ mệnh / Our Mission`, `Giá trị cốt lõi / Our Values`, `Khám phá FilmLab / Discover FilmLab`, `Dành cho người yêu nhiếp ảnh / For Film Photography Enthusiasts`, `Dành cho phòng lab / For Film Labs`.
- Avoids false claims (`"all labs are verified"` excluded; explains approved directory status & actual booking/workflow capabilities) and links cleanly to `/labs`, `/labs/compare`, and `/community`.

---

## 7. Help Center Implementation

Implemented `HelpCenterView` in [StaticInfoPage.tsx](frontend/src/pages/StaticInfoPage.tsx) backed by [vi/help.json](frontend/src/i18n/locales/vi/help.json) and [en/help.json](frontend/src/i18n/locales/en/help.json):
- Interactive real-time search box + pill filters across all **7 required categories** (`Account and Sign-in`, `Finding a Film Lab`, `Orders and Services`, `Payments`, `Film Scans and Privacy`, `Delivery`, `Technical Support`).
- **`11` workflow-verified FAQs** inside accessible `<button aria-expanded aria-controls>` accordions supporting native `Enter` & `Space` keyboard toggling.
- Accurately reflects backend behavior: `CUSTOMER` default registration, order cancellation restricted to `PENDING` status, sandbox online payment status disclosure, 15-minute private signed scan URLs, explicit `aiConsent`, and zero fake support forms, phone numbers, live chat, or 24/7 response SLAs.

---

## 8. Privacy Policy Draft & Factual Verification

Implemented `LegalPolicyView` (`ns="privacy"`) via [InfoPageLayout.tsx](frontend/src/components/shared/InfoPageLayout.tsx) with sticky Table of Contents, accessible anchor navigation, prominent **Review-Ready Draft** notice banner, and all **12 required sections** accurately verified against FilmLab source code:
- Auth & account registration (`CUSTOMER` default, Supabase Auth / local dev-token fallback when enabled).
- Profile fields (`fullName`, `city`, `phone`, `avatarUrl`) & explicit disclosure that **no self-service `DELETE /profiles/me` account purge or automated export endpoint exists yet**.
- Booking orders & text pickup/delivery addresses (**no browser GPS/geolocation tracking implemented**).
- Private scan Storage (`film-scans-private` via Supabase Storage, JPEG/PNG/WebP/TIFF `<= 50 MB`, **15-minute signed URLs** for owner/Admin).
- External transmission honesty: discloses Supabase hosting (Auth/DB/Storage) and Google Gemini API Q&A calls (`Free Tier` non-PII advisory), plus explicit per-scan `aiConsent` guard (`403` when false).
- Browser storage disclosure: `localStorage` preferences (`filmlab_lang`, `filmlab_theme`, `filmlab_access_token`) and mobile `FlutterSecureStorage`; zero advertising cookies.
- Zero fabricated GDPR/ISO 27001/SOC 2 compliance claims, deletion deadlines, or legal entity contact details (`Pending` notice shown explicitly).

---

## 9. Terms of Service Draft & Factual Verification

Implemented `LegalPolicyView` (`ns="terms"`) covering all **14 required sections** with accessible Table of Contents and explicit **Review-Ready Draft** warning banner:
- Clearly separates FilmLab's software coordination role from independent film processing labs' chemical processing, physical negative care, turnaround estimates, and scan quality responsibilities.
- Reflects verified code rules: `APPROVED`-lab-only order booking, `PENDING`-only self-service cancellation, VND locked pricing at booking time, current sandbox-only payment adapter status (`no live checkout gateway yet`), customer image ownership, prohibited conduct rules (`headerSample`/size tampering/prompt injection), AI reference-only framing, and unresolved refund/compensation/entity configuration marked pending owner & legal approval.

---

## 10. Complete VI/EN Localization Matrix (`14` Namespaces Verified)

All `14` namespaces in [frontend/src/i18n/index.ts](frontend/src/i18n/index.ts) passed recursive 100% key and non-empty string parity ([i18n-parity.test.ts](frontend/tests/i18n-parity.test.ts), `15/15 PASS`):
`common`, `navigation`, `footer`, `about`, `help`, `privacy`, `terms`, `community`, `auth`, `labs`, `orders`, `workflow`, `admin`, `errors`.
Verified localized browser metadata: `<html lang>` initializes cleanly from persisted `filmlab_lang` and switches in place alongside localized per-route `document.title`, VND currency formatting via `Intl.NumberFormat` without currency conversion, and `Intl.DateTimeFormat` dates.

---

## 11. Localization Gaps & Justified Exclusions

- **Intentional Non-Translated Items (Per Section 5 Specification):**
  - Brand name `FilmLab`, film lab business names (`Saigon Silver Darkroom`, `Hanoi Analog House`), stock names (`Kodak Portra 400`, `Ilford HP5 Plus 400`), format/process industry standards (`35mm`, `120`, `C-41`, `B&W`, `ECN-2`, `E-6`), and machine-readable API codes.
  - User-generated database text (lab descriptions such as `"Phòng tối chuyên nghiệp..."` in `labs` DB and community articles such as `"Push Processing HP5 Plus"` returned by `GET /api/v1/community/articles`), because FilmLab does not ship a user-content translation feature or consume Gemini quota for fixed/UGC translation.
- **Unresolved Configuration Content Marked Draft:** Operator corporate name, physical address, official support/privacy email, retention duration, and commercial refund SLA schedules remain marked pending owner configuration.

---

## 12. Web & Mobile Parity Assessment

- **Web (`frontend/`):** Instant `[ VI | EN ]` toggle preserves route, entered form inputs (`ui-bilingual-and-theme.test.tsx`), active nav highlight, `<html lang>`, localized `document.title`, and `localStorage` persistence across reloads.
- **Mobile (`mobile/`):** Instant `VI`/`EN` and `Light`/`Dark`/`System` toggles update all 5 tabs cleanly, format VND via `intl` without conversion, map backend status codes cleanly (`Chờ xác nhận` / `Pending`), suppress raw technical `API: ...` & `Dev JWT` strings, bind `MaterialApp.locale` + `GlobalMaterialLocalizations`, and persist preferences via `FlutterSecureStorage`. (Web Footer & Info pages were intentionally NOT duplicated onto unsupported mobile routes per Section 5.)

---

## 13. Accessibility & Responsive Verification

- **Keyboard & ARIA:** Native `<Link>`, `<button aria-expanded aria-controls>` Help accordions (`Enter`/`Space` verified in Vitest & Chromium), semantic `<nav aria-label>` landmarks (localized Desktop, Mobile, Footer Explore, Footer Support, Policy TOC), explicit `:focus-visible` `2px` outlines, `scroll-margin-top: 88px` sticky-header anchor clearance.
- **Themes & Responsive Breakpoints:** Tested in Light, Dark, and System modes plus `1440×900` (desktop), `768×1024` (tablet, `0px` overflow), and `390×844` (mobile, `0px` overflow across `/`, `/about`, and `/labs/compare` mobile drawer).

---

## 14. Before-and-After Screenshots (Sanitized)

- **Before V9 (Live Pre-Rebuild Evidence in Conversation Scratch):**
  - `before-v9-home.png`: Showed `"FilmLab Enterprise AI Platform — Kiến trúc 13 Microservices & API Gateway."`, `"4 Core Microservices"`, `"WAITING_FOR_FILM → DEVELOPING → SCANNING → QC → COMPLETED"`, and `"RBAC & Price Snapshot"`.
  - `before-v9-about.png` & `before-v9-help.png`: Showed identical English `"13-microservice architecture..."` text on `/about` and `/help`.
- **After V9 (Verified Live in `testing/reports/frontend/screenshots/`):**
  - `20-footer-vi.png` & `21-footer-en.png`: New 3-column commercial Footer in VI & EN (`© 2026 FilmLab`).
  - `10-about-vi.png` & `11-about-en.png`: Distinct 6-section About page in VI & EN.
  - `12-help-vi.png` & `13-help-en.png`: Searchable Help Center with category pills & keyboard-focused open accordion.
  - `14-privacy-vi.png` & `15-privacy-en.png`: 12-section Privacy Policy draft with sticky TOC.
  - `16-terms-vi.png` & `17-terms-en.png`: 14-section Terms of Service draft with sticky TOC.
  - `18-community-vi.png`: Live `/community` guides fetched from PostgreSQL via `/api/v1/community/articles`.
  - `04-labs-compare.png`: Preserved V8 exclusive active underline strictly on `So sánh Lab` + new localized `Tiêu chí` / `Có hỗ trợ` compare table + redesigned Footer.
  - `19-about-mobile-dark.png`: Mobile `390×844` Dark theme verification.

---

## 15. Automated Regression Results

- **Frontend (`cmd /c "cd /d D:\Project\FilmLab\frontend && npm.cmd run typecheck && npm.cmd run lint && npm.cmd run build && npm.cmd test"` -> `EXIT 0`):**
  - `tsc --noEmit`: `0` errors; `eslint src tests`: `0` errors; `vite build`: `868 ms` (`0` chunk-size warnings after splitting `locales-vi`/`locales-en` chunks).
  - `vitest run`: **`5/5` files passed, `36/36` tests passed**:
    - `i18n-parity.test.ts` (`15/15`)
    - `auth-supabase.test.tsx` (`2/2`)
    - `ui-bilingual-and-theme.test.tsx` (`3/3`)
    - `navigation-active.test.tsx` (`12/12` — V8 nav regression preserved)
    - `v9-product-and-i18n.test.tsx` (`4/4` — covering Footer copy/routes, 4 distinct pages, VI/EN toggle + persistence, FAQ search + keyboard accordion, and zero academic/untranslated VI leaks)
- **Mobile (`dart format` + `flutter analyze` + `flutter test` + `flutter build apk --debug` -> `EXIT 0`):**
  - `dart format --output=none --set-exit-if-changed lib test`: `0` changes
  - `flutter analyze`: `No issues found!`
  - `flutter test`: **`4/4` passed**
  - `flutter build apk --debug`: `app-debug.apk` built cleanly (`42.5s`)
- **Backend (Inherited Unchanged from V7/V8 Baseline):** `14/14` NestJS builds, `6/6` Jest suites / `30/30` tests, `eslint --max-warnings=0` (`0` backend files edited in V9).

---

## 16. Live Browser Verification Evidence

- **Playwright Live Suite ([e2e.mjs](testing/playwright/e2e.mjs) -> [playwright-report.json](testing/reports/frontend/playwright-report.json)):** **`11/11 PASS`**, **`0` console errors**, **`0` page errors**, **`0` HTTP `5xx` responses** against rebuilt `http://127.0.0.1:5173` and live Gateway `http://127.0.0.1:3000`:
  - Verified all `7` Footer links, VI/EN toggle & reload persistence (`<html lang="en">`), Help FAQ search + keyboard `Enter` accordion toggle, distinct Privacy/Terms/About/Community rendering (`GET /api/v1/community/articles`), desktop/tablet/mobile (`0px` overflow), Light/Dark/System themes, V8 exclusive nav underlines, and fail-closed `403 /api/v1/auth/dev-token` + Supabase login UI.

---

## 17. Docker Runtime Evidence

- Rebuilt **only** `film-lab-frontend` (`COMPOSE_BAKE=false`) and recreated `film-lab-frontend-1` via `up -d --no-deps --wait frontend`.
- Preserved persistent volumes (`film-lab_filmlab_pgdata`, `film-lab_filmlab_rmqdata`) and left all other 16 containers untouched: **`17/17` containers `Up (healthy)`**.

---

## 18. Security & Cloud Acceptance Status

- **V9 Post-Edit Scans (`PASS`):**
  - `trivy image --severity HIGH,CRITICAL film-lab-frontend:latest`: **`0` CVEs** (`alpine 3.23.8`, `EXIT 0`).
  - `frontend` `npm audit --omit=dev --audit-level=high`: **`0` vulnerabilities**.
  - `gitleaks detect --no-git` across `frontend/`, `mobile/`, `testing/`, `docs/`, and `CHANGELOG.md`: **`0` leaks**.
  - `semgrep/semgrep:1.187.0` (`29` targets in `frontend/src`, `frontend/tests`, `testing/playwright/e2e.mjs` with custom security rules): **`0` findings**.
- **Inherited Unresolved Gates from V8 (Preserved Honestly):**
  - `filmlab-postgres:pg16-patched`: `113` instances / `38` unique unfixed upstream Debian Bookworm OS CVEs (accepted local bridge-only risk; port `5432` not published on host in Mode 1/2).
  - `snyk code test`: `BLOCKED` (`exit=2`, `403 SNYK-CODE-0005` in owner's Snyk Org).
  - Supabase Mode 4 (`prod-ca-2021.crt` placement, remote `001`–`006` migrations, live private Storage write/delete test, credential rotation), real Flutter physical/emulator deep-link test, and Git commit/push to `DatPhanNexor/FilmLab` remain **`BLOCKED / NOT TESTED`** pending owner approval.

---

## 19. Remaining Legal, Business & Owner Approval Requirements

1. **Legal & Business Policies (Before Public Launch):** Provide legal entity name, registered address, privacy/legal contact email, statutory retention schedule, commercial refund/cancellation policy, physical film liability terms, and complete formal legal counsel review of `/privacy` and `/terms`.
2. **External Credential Rotation:** Rotate V6-era `SUPABASE_DATABASE_URL` password, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `SNYK_TOKEN` cleanly across provider dashboards, GitHub Secrets, and `.env`.
3. **Supabase TLS CA & Remote Activation:** Place official `prod-ca-2021.crt` (`80:70:25:AD:...`), set `PG_SSL_CA_PATH`, confirm `filmlab://auth-callback` in Supabase Auth Redirect URLs, approve remote `001`–`006` SQL migrations, and authorize live Storage & Supabase login E2E checks.
4. **Snyk Code & Git Push:** Enable Snyk Code in Snyk Org settings + set GitHub variable `ENABLE_SNYK_CODE=true`, and approve initial `git commit` + `git push` to `https://github.com/DatPhanNexor/FilmLab.git`.

---

## 20. Final Acceptance Decision

- **V9 Enterprise Product Experience & Complete Bilingual Internationalization:** **`PASS`** — Customer-facing academic/infrastructure branding removed cleanly, enterprise 3-column Footer and four genuinely distinct Info Pages + live Community page delivered, 14 VI/EN Web namespaces + Mobile bilingual persistence verified (`36/36` Vitest, `4/4` Flutter tests + APK, `11/11` Live Playwright, `17/17` healthy containers, `0` security findings on V9 changes).
- **Legal Publication, Remote Cloud Hybrid & Full Commercial Production Readiness:** **`NOT READY / GATED ON OWNER & LEGAL APPROVAL`** — Remains cleanly separated and transparently documented pending Section 19 approvals.
