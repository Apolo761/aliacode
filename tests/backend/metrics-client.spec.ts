import { expect, test, type BrowserContext, type Page, type Request } from '@playwright/test';

const consent = '[data-metrics-consent]';
const preference = 'aliacode:metrics:v1';
const day = 86_400_000;

// Always intercept the endpoint, including in a second tab. No real counters.
async function capture(context: BrowserContext) {
  const requests: Request[] = [];
  await context.route('**/api/metrics*', async route => {
    requests.push(route.request());
    await route.fulfill({ status: 204 });
  });
  return requests;
}

async function chooseExample(page: Page, area: 'sales' | 'documents' | 'forecast') {
  await page.locator('[data-example="' + area + '"]').click();
  await expect(page.locator('#projeto')).toBeVisible();
  await expect(page.locator('#projeto')).toHaveAttribute('data-intent', area);
}

test.use({ reducedMotion: 'reduce' });

test.describe('opt-in metrics', () => {
  test.skip(process.env.PUBLIC_METRICS_ENABLED !== 'true', 'Requires a dedicated opt-in build.');

  test('only counts post-consent actions, once per area, without the project description', async ({ context, page }) => {
    const calls = await capture(context);
    await page.goto('/?utm_source=Google&utm_content=private');
    const checkbox = page.locator(consent);
    await expect(checkbox).toBeVisible();
    await expect(checkbox).not.toBeChecked();
    await chooseExample(page, 'sales');
    expect(calls).toHaveLength(0);

    const origin = new URL(page.url()).origin;
    await context.addCookies([{ name: 'probe', value: 'omitted', url: origin }]);
    await checkbox.check();
    await expect.poll(() => calls.length).toBe(1);
    const expiry = await page.evaluate(key => Number(localStorage.getItem(key)), preference);
    expect(expiry).toBe(await page.evaluate(ms => Math.floor(Date.now() / ms) + 180, day));

    await chooseExample(page, 'documents');
    await chooseExample(page, 'forecast');
    await chooseExample(page, 'documents');
    await expect.poll(() => calls.length).toBe(3);
    await chooseExample(page, 'sales');
    await expect.poll(() => calls.length).toBe(4);

    const privateText = 'Quero agendar consultas pelo WhatsApp';
    const submittedURLs: string[] = [];
    page.on('framenavigated', frame => {
      if (frame === page.mainFrame()) submittedURLs.push(frame.url());
    });
    await page.locator('#challenge').fill(privateText);
    await page.locator('[data-create]').click();
    await expect(page.locator('#projeto')).toBeVisible();
    await expect(page.locator('#projeto')).toHaveAttribute('data-intent', 'scheduling');
    await expect.poll(() => calls.length).toBe(5);
    for (const url of [...submittedURLs, page.url()]) {
      expect(decodeURIComponent(url)).not.toMatch(/quero|agendar|consultas|whatsapp/i);
    }
    const common = { locale: 'pt-BR', source: 'google', consent: true };
    expect(calls.map(request => request.postDataJSON())).toEqual(expect.arrayContaining([
      { ...common, event: 'page', scenario: 'none' },
      { ...common, event: 'solution', scenario: 'documents' },
      { ...common, event: 'solution', scenario: 'forecast' },
      { ...common, event: 'solution', scenario: 'sales' },
      { ...common, event: 'project', scenario: 'scheduling' },
    ]));
    for (const request of calls) {
      expect(request.url()).toBe(origin + '/api/metrics');
      expect(request.method()).toBe('POST');
      expect(request.postData()).not.toMatch(/quero|agendar|consultas|whatsapp/i);
      const headers = await request.allHeaders();
      expect(headers.origin).toBe(origin);
      expect(headers.cookie).toBeUndefined();
      expect(headers.referer === undefined || headers.referer === origin + '/').toBe(true);
    }
  });

  test('syncs authorization and withdrawal across tabs and page loads', async ({ context, page }) => {
    const calls = await capture(context);
    await page.goto('/');
    const second = await context.newPage();
    await second.goto('/en/?utm_source=private%40example.com');
    await expect(second.locator(consent)).not.toBeChecked();
    expect(calls).toHaveLength(0);
    await page.locator(consent).check();
    await expect(second.locator(consent)).toBeChecked();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls.map(request => request.postDataJSON())).toContainEqual({
      event: 'page', locale: 'en', scenario: 'none', source: 'other', consent: true,
    });
    await second.reload();
    await expect(second.locator(consent)).toBeChecked();
    await expect.poll(() => calls.length).toBe(3);
    await page.locator(consent).uncheck();
    await expect(second.locator(consent)).not.toBeChecked();
    await chooseExample(second, 'forecast');
    await second.reload();
    await expect(second.locator(consent)).not.toBeChecked();
    expect(await second.evaluate(key => localStorage.getItem(key), preference)).toBeNull();
    expect(calls).toHaveLength(3);
  });

  test('expired authorization is removed before the page event', async ({ context, page }) => {
    const calls = await capture(context);
    await page.addInitScript(({ key, ms }) => {
      localStorage.setItem(key, String(Math.floor(Date.now() / ms)));
    }, { key: preference, ms: day });
    await page.goto('/');
    await expect(page.locator(consent)).toBeVisible();
    await expect(page.locator(consent)).not.toBeChecked();
    expect(await page.evaluate(key => localStorage.getItem(key), preference)).toBeNull();
    await chooseExample(page, 'sales');
    expect(calls).toHaveLength(0);
  });

  test('a storage restriction does not break the demonstration', async ({ context, page }) => {
    const calls = await capture(context);
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage denied', 'SecurityError'); },
      });
    });
    await page.goto('/');
    await expect(page.locator('[data-metrics-controls]')).toBeHidden();
    await chooseExample(page, 'documents');
    expect(calls).toHaveLength(0);
    expect(errors).toEqual([]);
  });

  test('a network failure does not block the page or retry a write', async ({ context, page }) => {
    const errors: Error[] = [];
    const events: string[] = [];
    page.on('pageerror', error => errors.push(error));
    await context.route('**/api/metrics*', async route => {
      events.push(route.request().postDataJSON().event);
      await route.abort('failed');
    });
    await page.goto('/');
    await page.locator(consent).check();
    await expect.poll(() => events).toEqual(['page']);
    await chooseExample(page, 'forecast');
    await expect.poll(() => events).toEqual(['page', 'solution']);
    await chooseExample(page, 'forecast');
    await page.locator(consent).uncheck();
    await chooseExample(page, 'sales');
    expect(events).toEqual(['page', 'solution']);
    expect(errors).toEqual([]);
  });

  for (const signal of ['globalPrivacyControl', 'doNotTrack']) {
    test(signal + ' takes precedence over stored authorization', async ({ context, page }) => {
      const calls = await capture(context);
      await page.addInitScript(({ key, ms, name }) => {
        localStorage.setItem(key, String(Math.floor(Date.now() / ms) + 30));
        Object.defineProperty(navigator, name, { value: name === 'doNotTrack' ? '1' : true });
      }, { key: preference, ms: day, name: signal });
      await page.goto('/');
      await expect(page.locator('[data-metrics-controls]')).toBeHidden();
      await chooseExample(page, 'sales');
      expect(calls).toHaveLength(0);
    });
  }
});
