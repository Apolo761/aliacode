import { expect, test, type Page } from '@playwright/test';

const preference = 'aliacode:metrics:v1';
const campaign = 'private-campaign-probe';
const legacyCode = /\/api\/metrics|aliacode:metrics:v1|data-metrics-consent|PUBLIC_METRICS_ENABLED/i;
const retiredUI = [
  '[data-metrics-controls]', '[data-metrics-consent]', '[data-consent-link]', '[data-metric]',
  '#preferencias', '#challenge', '[data-create]', '[data-download]', '[data-run]', '#photo',
  'a[href*="?ai="]',
].join(', ');

type StorageMode = 'fresh' | 'previous' | 'blocked';

// Run on every build, including PUBLIC_METRICS_ENABLED=true. Intercept writes
// before navigation so a regression cannot add to the historical counters.
test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

async function audit(page: Page, origin: string, mode: StorageMode) {
  const unexpected: string[] = [];
  const errors: string[] = [];
  const scripts: Promise<string>[] = [];
  let visitingNotFound = false;
  const expiry = String(Math.floor(Date.now() / 86_400_000) + 30);
  await page.context().route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const unwanted = url.origin !== origin || request.method() !== 'GET' ||
      /^\/api\//.test(url.pathname) || /\/(metrics|analytics)[.-]/i.test(url.pathname) ||
      (!request.isNavigationRequest() && url.href.includes(campaign));
    if (!unwanted) return route.continue();
    unexpected.push(request.method() + ' ' + request.resourceType() + ' ' + url.pathname);
    return route.fulfill({ status: 204 });
  });
  page.on('response', response => {
    if (!response.ok() || response.request().resourceType() !== 'script') return;
    scripts.push(response.text().catch(() => {
      errors.push('Could not inspect script');
      return '';
    }));
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (visitingNotFound && message.location().url === page.url() && /Failed to load resource.*404/.test(message.text())) return;
    errors.push(message.text());
  });
  await page.addInitScript(({ origin, mode, key, expiry }) => {
    if (location.origin !== origin) return;
    const local = window.localStorage;
    const session = window.sessionStorage;
    if (mode === 'previous') local.setItem(key, expiry);
    const reads: string[] = [];
    for (const field of ['localStorage', 'sessionStorage'] as const) {
      Object.defineProperty(window, field, {
        configurable: true,
        get() {
          reads.push(field);
          if (mode === 'blocked') throw new DOMException('Storage denied', 'SecurityError');
          return field === 'localStorage' ? local : session;
        },
      });
    }
    // Use the original references to inspect storage without counting our own reads.
    Object.assign(window, { auditStorage: () => ({
      reads, localKeys: Object.keys(local), sessionKeys: Object.keys(session), expiry: local.getItem(key),
    }) });
  }, { origin, mode, key: preference, expiry });

  return async (url: string, lang: string, notFound = false) => {
    visitingNotFound = notFound;
    const response = await page.goto(url);
    expect(notFound ? [200, 404] : [200]).toContain(response?.status());
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('main h1')).toBeVisible();
    if (notFound) await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    else {
      await page.locator('.closing .signature svg').scrollIntoViewIfNeeded();
      await expect(page.locator('form')).toHaveCount(1);
      const form = page.locator('#projeto form');
      await expect(form).toHaveAttribute('action', '/api/projetos');
      // Query strings must never seed project requests, even via hidden fields.
      const fields = await form.evaluate((el: HTMLFormElement) => [...new FormData(el).entries()]);
      expect(JSON.stringify(fields)).not.toContain(campaign);
    }
    await expect(page.locator(retiredUI)).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText(campaign);
    await expect(page.locator('a[href*="' + campaign + '"]')).toHaveCount(0);

    const inline = await page.locator('script:not([src])').allTextContents();
    for (const source of [...inline, ...await Promise.all(scripts)]) expect(source).not.toMatch(legacyCode);
    const storage = await page.evaluate(() => (window as Window & typeof globalThis & {
      auditStorage: () => unknown;
    }).auditStorage());
    expect(storage).toEqual({
      reads: [], localKeys: mode === 'previous' ? [preference] : [], sessionKeys: [],
      expiry: mode === 'previous' ? expiry : null,
    });
    expect(await page.context().cookies(origin)).toEqual([]);
    expect(unexpected).toEqual([]);
    expect(errors).toEqual([]);
  };
}

for (const [path, lang] of [['/', 'pt-BR'], ['/en/', 'en']] as const) {
  test(lang + ' has no consent, client metrics or campaign persistence', async ({ page, baseURL }) => {
    const check = await audit(page, new URL(baseURL!).origin, 'fresh');
    await check(path + '?utm_source=Google&utm_content=' + campaign, lang);
  });

  test(lang + ' ignores legacy campaign data and previous consent, including on the 404 page', async ({ page, baseURL }) => {
    const check = await audit(page, new URL(baseURL!).origin, 'previous');
    await check(path + '?ai=vision&utm_source=linkedin&utm_content=' + campaign + '#projeto', lang);
    await check(path + '404.html', lang, true);
  });

  test(lang + ' opens without console errors when browser storage is blocked', async ({ page, baseURL }) => {
    const check = await audit(page, new URL(baseURL!).origin, 'blocked');
    await check(path + '?ai=sales#projeto', lang);
  });
}
