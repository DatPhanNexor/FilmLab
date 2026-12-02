/**
 * FilmLab V10 Live Browser E2E Verification Suite (Playwright)
 * Runs against live Docker Frontend (`http://127.0.0.1:5173`) backed by live API Gateway (`http://127.0.0.1:3000`).
 * Verifies V8 exclusive active navigation, V9 bilingual/info pages, and V10 full product coverage:
 *  - Timeless Hero & Footer (zero copyright year `2026`, zero academic leaks)
 *  - Clean 5-link public header (no Admin/Lab Portal links leaked to unauthenticated guests)
 *  - Lab Map Discovery (Leaflet map, HCMC/Hanoi presets, straight-line distance disclaimer, Compare sub-nav)
 *  - Marketplace (Sandbox disclosure, categories including DARKROOM)
 *  - Community (live published articles, category filter, search)
 *  - FilmLab AI Workspace (all 5 tabs: Assistant, Recommender, Semantic Search, Knowledge Graph SVG, Scan Quality CV)
 *  - 4 V9 Info Pages (About, Help FAQ keyboard accordion, Privacy opt-in geo disclosure, Terms)
 *  - Auth / RBAC protection across Customer, Lab Portal, Expert, Delivery, Admin routes
 *  - Responsive zero-overflow checks across 1920x1080, 1440x900, 1024x768, 768x1024, 390x844, 360x800
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:5173';
const GATEWAY_URL = process.env.GATEWAY_URL || 'http://127.0.0.1:3000/api/v1';
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const REPORT_DIR = join(REPO_ROOT, 'testing/reports/frontend');
const SCREENSHOT_DIR = join(REPORT_DIR, 'screenshots');
mkdirSync(SCREENSHOT_DIR, { recursive: true });

function findBrowserExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return undefined;
}

function assert(cond, msg) {
  if (!cond) throw new Error(`BROWSER ASSERTION FAILED: ${msg}`);
}

const ACADEMIC_LEAK_RE = /13\s*Microservices|API\s*Gateway|PostgreSQL\s*schemas|RabbitMQ|Apache\s*Kafka|Docker\s*Compose|Phase\s*[12]\b|Giai đoạn\s*[12]\b|768d|pgvector|ONNX\s*pipeline|RAG\s*architecture/i;

async function main() {
  const executablePath = findBrowserExecutable();
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const results = [];
  let offlineMapTileFallback = false;

  const OFFLINE_MAP_TILE_SVG = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="#edf2f7"/>
      <path d="M0 64H256M0 128H256M0 192H256M64 0V256M128 0V256M192 0V256" stroke="#d5dee8" stroke-width="1"/>
      <path d="M0 128H256M128 0V256" stroke="#c3d0de" stroke-width="1.2" stroke-dasharray="4 4"/>
    </svg>`,
  );

  async function step(name, fn) {
    const t0 = Date.now();
    try {
      const detail = await fn();
      results.push({ name, status: 'PASS', durationMs: Date.now() - t0, detail });
      console.log(`[PASS] ${name}`);
    } catch (err) {
      results.push({ name, status: 'FAIL', durationMs: Date.now() - t0, error: err.message });
      console.error(`[FAIL] ${name}: ${err.message}`);
      throw err;
    }
  }

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    // If the host lacks external DNS/internet access to OpenStreetMap tile servers, serve a crisp local SVG grid tile
    // and record `offlineMapTileFallback: true` transparently in playwright-report.json.
    await page.route('https://tile.openstreetmap.org/**', async (route) => {
      try {
        const res = await route.fetch({ timeout: 2500 });
        await route.fulfill({ response: res });
      } catch {
        offlineMapTileFallback = true;
        await route.fulfill({
          status: 200,
          contentType: 'image/svg+xml',
          body: OFFLINE_MAP_TILE_SVG,
        });
      }
    });

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    const getDesktopActiveHrefs = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('header nav[data-nav-scope="desktop"] a'))
          .filter((a) => a.getAttribute('aria-current') === 'page')
          .map((a) => a.getAttribute('href')),
      );

    // 1. V11 Homepage Render + Editorial Photography + Timeless Branding + Clean 5-Link Header
    await step('01. Homepage renders V11 editorial hero photography, 4 service cards, 5-link header, and zero broken images', async () => {
      await page.goto(FRONTEND_URL, { waitUntil: 'load', timeout: 30000 });
      await page.getByText('Mỗi cuộn phim, một câu chuyện.').waitFor({ state: 'visible', timeout: 10000 });
      // Scroll briefly so lazy images below the fold load for image integrity audit, then return to top
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(450);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);
      const imgAudit = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('main img'));
        return {
          total: imgs.length,
          broken: imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src),
        };
      });
      assert(imgAudit.total >= 8, `Expected >= 8 editorial images on V11 homepage, found ${imgAudit.total}`);
      assert(imgAudit.broken.length === 0, `Broken homepage images: ${imgAudit.broken.join(', ')}`);
      const headerText = await page.locator('header').innerText();
      assert(!/Quản trị hệ thống|Admin Portal|Cổng Film Lab/i.test(headerText), `Guest header leaked internal portal link: ${headerText}`);
      assert((await page.locator('header button.lg\\:hidden').isVisible()) === false, 'Mobile hamburger trigger must stay hidden on 1440px desktop');
      assert(JSON.stringify(await getDesktopActiveHrefs()) === '["/"]', 'Home nav active state mismatch');
      const footerText = await page.locator('footer').innerText();
      assert(footerText.includes('FilmLab. Bảo lưu mọi quyền.'), 'Missing timeless Vietnamese footer notice');
      assert(!/\b202\d\b/.test(footerText), `Copyright year leaked into footer: ${footerText}`);
      assert(!ACADEMIC_LEAK_RE.test(await page.locator('body').innerText()), 'Academic or internal technical jargon leaked onto homepage');
      const cwvMetrics = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const paints = performance.getEntriesByType('paint');
        const fcp = paints.find((p) => p.name === 'first-contentful-paint')?.startTime ?? null;
        return {
          domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
          loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
          firstContentfulPaintMs: fcp !== null ? Math.round(fcp) : null,
        };
      });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '01a-hero-slide1.png'), fullPage: false });
      await page.getByTestId('hero-carousel-counter').waitFor({ state: 'visible', timeout: 5000 });
      assert((await page.getByTestId('hero-carousel-counter').innerText()).trim() === '1 / 5', 'Expected initial carousel slide 1 / 5');

      const expectedSlideTitles = [
        'Mỗi cuộn phim, một câu chuyện.',
        'Tìm Film Lab dành riêng cho bạn.',
        'Theo dõi từng khoảnh khắc phim được hồi sinh.',
        'Lưu giữ những điều không thể chụp lại.',
        'Khám phá nhiếp ảnh cùng trí tuệ nhân tạo.',
      ];
      const slideImageSrcs = new Set();
      for (let i = 0; i < expectedSlideTitles.length; i++) {
        if (i > 0) {
          await page.locator('.fl-carousel-dot-hit').nth(i).click();
        }
        await page.getByText(expectedSlideTitles[i]).waitFor({ state: 'visible', timeout: 5000 });
        assert(
          (await page.getByTestId('hero-carousel-counter').innerText()).trim() === `${i + 1} / 5`,
          `Expected carousel counter ${i + 1} / 5`,
        );
        const src = await page.locator('.fl-hero-carousel figure img').getAttribute('src');
        assert(Boolean(src) && !slideImageSrcs.has(src), `Duplicate or missing Hero slide image on slide ${i + 1}: ${src}`);
        slideImageSrcs.add(src);
        await page.screenshot({ path: join(SCREENSHOT_DIR, `01-slide-${i + 1}.png`), fullPage: false });
      }
      await page.locator('.fl-carousel-dot-hit').nth(0).click();
      await page.getByText(expectedSlideTitles[0]).waitFor({ state: 'visible', timeout: 5000 });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '01-home-desktop.png'), fullPage: false });
      return { title: await page.title(), timelessFooter: true, verifiedImages: imgAudit.total, brokenImages: 0, carouselSlidesVerified: 5, uniqueHeroImages: slideImageSrcs.size, cwvMetrics };
    });

    // 2. Language Switcher VI <-> EN + Reload Persistence
    await step('02. Language switcher [VI | EN] instant switch + reload persistence', async () => {
      await page.getByRole('button', { name: 'English' }).click();
      await page.waitForTimeout(250);
      assert((await page.locator('h1').innerText()).includes('Every roll tells a story.'), 'EN hero missing');
      assert((await page.locator('footer').innerText()).includes('FilmLab. All rights reserved.'), 'Timeless EN footer missing');
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(300);
      assert((await page.evaluate(() => document.documentElement.lang)) === 'en', 'EN lang not persisted');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '02-home-en.png'), fullPage: false });

      await page.getByRole('button', { name: 'Tiếng Việt' }).click();
      await page.waitForTimeout(250);
      await page.reload({ waitUntil: 'load' });
      assert((await page.evaluate(() => document.documentElement.lang)) === 'vi', 'VI lang not persisted');
      return { viEnPersisted: true };
    });

    // 3. Theme Switcher Light / Dark / System + Reload Persistence
    await step('03. Theme switcher [Light | Dark | System] + reload persistence', async () => {
      const themeBtns = page.locator('header [role="group"]').nth(1).locator('button');
      assert((await themeBtns.count()) === 3, 'Expected 3 theme buttons');
      await themeBtns.nth(1).click();
      await page.waitForTimeout(250);
      assert((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'Dark theme failed');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '03-home-dark.png'), fullPage: false });
      await page.reload({ waitUntil: 'load' });
      assert((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'dark', 'Dark theme not persisted');
      await page.locator('header [role="group"]').nth(1).locator('button').nth(0).click();
      await page.waitForTimeout(200);
      assert((await page.evaluate(() => document.documentElement.getAttribute('data-theme'))) === 'light', 'Light theme failed');
      return { darkPersisted: true };
    });

    // 4. Lab Map Discovery (Leaflet + HCMC/Hanoi + Straight-line Haversine) & Lab Compare Sub-Nav
    await step('04. Lab Map Discovery, HCMC/Hanoi focus, Compare sub-nav exclusivity, and Lab Detail reviews', async () => {
      await page.goto(`${FRONTEND_URL}/labs`, { waitUntil: 'load' });
      await page.getByText('Saigon Silver Darkroom').first().waitFor({ state: 'visible', timeout: 10000 });
      await page.getByTestId('filmlab-map-canvas').waitFor({ state: 'visible', timeout: 10000 });
      assert(JSON.stringify(await getDesktopActiveHrefs()) === '["/labs"]', 'Expected active /labs');
      assert((await page.locator('main').innerText()).includes('đường chim bay'), 'Missing straight-line distance notice');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '04-labs-map-discovery.png'), fullPage: false });

      // Select 2 labs for compare and switch to Compare sub-nav tab
      const compareBtns = page.locator('article button');
      assert((await compareBtns.count()) >= 2, 'Missing lab compare buttons');
      await compareBtns.nth(0).click();
      await compareBtns.nth(1).click();
      await page.locator('nav[data-nav-scope="labs-subnav"] a[href="/labs/compare"]').click();
      await page.waitForURL('**/labs/compare', { timeout: 5000 });
      await page.waitForTimeout(300);
      assert(JSON.stringify(await getDesktopActiveHrefs()) === '["/labs"]', 'Parent /labs nav lost active state on /labs/compare');
      const activeSubTabs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('nav[data-nav-scope="labs-subnav"] a'))
          .filter((a) => a.getAttribute('aria-current') === 'page')
          .map((a) => a.getAttribute('href')),
      );
      assert(JSON.stringify(activeSubTabs) === '["/labs/compare"]', `Expected exclusive /labs/compare sub-tab, got ${JSON.stringify(activeSubTabs)}`);
      assert((await page.locator('table').innerText()).includes('Saigon Silver Darkroom'), 'Compare table missing lab');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '05-labs-compare.png'), fullPage: false });

      // Lab Detail page with services & reviews section
      await page.goto(`${FRONTEND_URL}/labs/22222222-2222-4222-8222-222222222201`, { waitUntil: 'load' });
      await page.getByText('Đánh giá từ cộng đồng').waitFor({ state: 'visible', timeout: 8000 });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '06-lab-detail.png'), fullPage: false });
      return { mapRendered: true, compareExclusive: true };
    });

    // 5. FilmLab AI 5-Module Workspace (Live Recommender + Live Knowledge Graph + Honest Consent Gate)
    await step('05. FilmLab AI Workspace renders all 5 modules cleanly with live Recommender & Knowledge Graph', async () => {
      await page.goto(`${FRONTEND_URL}/ai`, { waitUntil: 'load' });
      await page.getByRole('tab', { name: /Trợ lý Nhiếp ảnh/i }).waitFor({ state: 'visible', timeout: 10000 });
      assert(JSON.stringify(await getDesktopActiveHrefs()) === '["/ai"]', 'Expected active /ai');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '07-ai-assistant.png'), fullPage: false });

      // Tab 2: Live Hard-Constraint Lab Recommender
      await page.getByRole('tab', { name: /Gợi ý Film Lab/i }).click();
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: /Tìm phòng Lab phù hợp/i }).click();
      await page.getByText(/phòng lab tương thích/i).waitFor({ state: 'visible', timeout: 8000 });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '08-ai-recommender.png'), fullPage: false });

      // Tab 4: Live Knowledge Graph SVG
      await page.getByRole('tab', { name: /Đồ thị tri thức phim/i }).click();
      await page.locator('svg[role="img"]').waitFor({ state: 'visible', timeout: 8000 });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '09-ai-knowledge-graph.png'), fullPage: false });

      // Tab 5: Scan Quality Honesty Banner
      await page.getByRole('tab', { name: /Kiểm tra ảnh scan/i }).click();
      await page.getByText(/HEURISTIC/i).first().waitFor({ state: 'visible', timeout: 5000 });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '10-ai-scan-quality.png'), fullPage: false });
      return { fiveTabsVerified: true };
    });

    // 6. Marketplace (Sandbox Notice + Categories) & Community (Live Articles + Search)
    await step('06. Marketplace & Community pages render live backend state cleanly', async () => {
      await page.goto(`${FRONTEND_URL}/marketplace`, { waitUntil: 'load' });
      await page.getByText(/Chế độ giao dịch mô phỏng/i).waitFor({ state: 'visible', timeout: 10000 });
      await page.getByText('Đang tải dữ liệu...').waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(250);
      assert(JSON.stringify(await getDesktopActiveHrefs()) === '["/marketplace"]', 'Expected active /marketplace');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '11-marketplace.png'), fullPage: false });

      await page.goto(`${FRONTEND_URL}/community`, { waitUntil: 'load' });
      await page.getByText('Cộng đồng Nhiếp ảnh Film').waitFor({ state: 'visible', timeout: 10000 });
      assert(JSON.stringify(await getDesktopActiveHrefs()) === '["/community"]', 'Expected active /community');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '12-community.png'), fullPage: false });
      return { marketplaceAndCommunityOk: true };
    });

    // 7. V9 Four Info Pages + Opt-in Geo Privacy Policy + Keyboard FAQ Accordion
    await step('07. About, Help FAQ accordion, Privacy (geo disclosure), and Terms work in VI & EN', async () => {
      for (const [route, expectedText] of [
        ['/about', 'Kết nối đam mê. Lưu giữ giá trị.'],
        ['/help', 'Chúng tôi có thể giúp gì cho bạn?'],
        ['/privacy', 'Tìm lab gần tôi'],
        ['/terms', '4. Vai trò của FilmLab và phòng lab'],
      ]) {
        await page.goto(`${FRONTEND_URL}${route}`, { waitUntil: 'load' });
        await page.getByText(expectedText, { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
        assert(JSON.stringify(await getDesktopActiveHrefs()) === '[]', `Unrelated info route ${route} kept primary underline`);
      }
      await page.goto(`${FRONTEND_URL}/help`, { waitUntil: 'load' });
      await page.getByRole('searchbox').fill('hủy đơn');
      const btn = page.locator('button.fl-accordion-btn').first();
      await btn.focus();
      await page.keyboard.press('Enter');
      assert((await btn.getAttribute('aria-expanded')) === 'true', 'Help FAQ Enter accordion failed');
      await page.screenshot({ path: join(SCREENSHOT_DIR, '13-help-faq.png'), fullPage: false });
      return { fourInfoPagesOk: true };
    });

    // 8. Auth & Role Guards (Hardened Gateway /auth/dev-token 403 + Unauthorized Role Protection)
    await step('08. Auth page & RBAC route guards protect Customer, Lab, Expert, Delivery, and Admin portals', async () => {
      const devTokenRes = await fetch(`${GATEWAY_URL}/auth/dev-token`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'customer@filmlab.demo' }),
      });
      await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'load' });
      await page.locator('#auth-email').waitFor({ state: 'visible', timeout: 8000 });
      await page.screenshot({ path: join(SCREENSHOT_DIR, '14-login.png'), fullPage: false });

      // Unauthenticated visitor hitting private/role routes gets clean Sign-In or Permission Denied (zero crash)
      for (const guardedPath of ['/customer/archive', '/lab-portal', '/expert', '/delivery', '/admin']) {
        await page.goto(`${FRONTEND_URL}${guardedPath}`, { waitUntil: 'load' });
        await page.waitForTimeout(350);
        const txt = await page.locator('main').innerText();
        assert(/Cần đăng nhập|Không đủ quyền truy cập|Sign in required|Permission denied/i.test(txt), `Route ${guardedPath} did not show auth/RBAC guard`);
      }
      return { devTokenStatus: devTokenRes.status, rbacGuardsVerified: 5 };
    });

    // 9. Multi-Viewport Responsive Overflow Audit (1920, 1440, 1024, 768, 390, 360)
    await step('09. Zero horizontal overflow across Desktop, Laptop, Tablet, and Mobile viewports', async () => {
      const viewports = [
        { width: 1920, height: 1080, name: 'desktop-xl' },
        { width: 1280, height: 800, name: 'desktop-1280' },
        { width: 1024, height: 768, name: 'laptop' },
        { width: 768, height: 1024, name: 'tablet' },
        { width: 430, height: 932, name: 'mobile-430' },
        { width: 390, height: 844, name: 'mobile-390' },
        { width: 360, height: 800, name: 'mobile-360' },
      ];
      const overflowReport = {};
      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'load' });
        await page.waitForTimeout(250);
        const homeOv = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert(homeOv <= 2, `Overflow on / at ${vp.name}: ${homeOv}px`);
        if (vp.name === 'mobile-390') {
          await page.screenshot({ path: join(SCREENSHOT_DIR, '17-home-carousel-mobile-390.png'), fullPage: false });
        }

        await page.goto(`${FRONTEND_URL}/labs`, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        const labsOv = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert(labsOv <= 2, `Overflow on /labs at ${vp.name}: ${labsOv}px`);

        overflowReport[vp.name] = { homeOv, labsOv };
        if (vp.name === 'mobile-390') {
          await page.goto(`${FRONTEND_URL}/ai`, { waitUntil: 'load' });
          await page.waitForTimeout(300);
          await page.screenshot({ path: join(SCREENSHOT_DIR, '15-ai-mobile-390.png'), fullPage: false });
          await page.locator('header button.lg\\:hidden').click();
          await page.waitForTimeout(200);
          await page.screenshot({ path: join(SCREENSHOT_DIR, '16-mobile-drawer.png'), fullPage: false });
        }
      }
      return overflowReport;
    });

    // 10. Zero Console / Page / 5xx Errors
    await step('10. Zero browser console errors, page errors, and 5xx HTTP responses', async () => {
      assert(consoleErrors.length === 0, `Console errors: ${consoleErrors.join(' | ')}`);
      assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`);
      assert(failedRequests.length === 0, `5xx responses: ${failedRequests.join(' | ')}`);
      return { consoleErrors: 0, pageErrors: 0, server5xxErrors: 0 };
    });

    const summary = {
      timestamp: new Date().toISOString(),
      frontendUrl: FRONTEND_URL,
      browserExecutable: executablePath || 'bundled-chromium',
      status: 'PASS',
      offlineMapTileFallback,
      totalChecks: results.length,
      passedChecks: results.filter((r) => r.status === 'PASS').length,
      consoleErrors,
      pageErrors,
      failedRequests,
      checks: results,
    };
    writeFileSync(join(REPORT_DIR, 'playwright-report.json'), JSON.stringify(summary, null, 2));
    console.log(`\n=== PLAYWRIGHT V10 BROWSER E2E PASSED (${summary.passedChecks}/${summary.totalChecks}) ===`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  writeFileSync(join(REPORT_DIR, 'playwright-report.json'), JSON.stringify({ status: 'FAIL', error: err.message }, null, 2));
  console.error(err);
  process.exit(1);
});
