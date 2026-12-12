import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';

test.use({ reducedMotion: 'reduce' });

test('area selection updates the introduction, workflow, inputs and estimate together', async ({ page, isMobile }) => {
  const requests: string[] = [];
  page.on('request', req => requests.push(req.url()));
  await page.goto('/?utm_source=partner');
  const image = page.locator('.hero .avenue img');
  await expect(image).toBeVisible();
  const photo = await image.evaluate(async (element: HTMLImageElement) => {
    await element.decode();
    return new URL(element.currentSrc).pathname;
  });
  expect(photo).toMatch(isMobile ? /^\/frames\/avenida-m-1\.(avif|webp)$/ : /^\/frames\/avenida(-s)?-1\.(avif|webp)$/);
  if (isMobile) expect(requests.filter(url => /\/frames\/avenida(-s)?-1\./.test(url))).toEqual([]);
  await page.locator('[data-segment="operacao"]').click();
  await expect(page.locator('[data-hero-description]')).toContainText('entrada de documentos');
  await expect(page.locator('[data-run-area="operacao"]')).toBeVisible();
  await expect(page.locator('[data-current-area]')).toHaveValue('operacao');
  await expect(page.locator('[data-scenario="operacao"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#time-saved')).toHaveText('60 h');
  await page.locator('#volume').fill('100');
  await page.locator('#minutes').fill('7');
  await page.locator('#percent').fill('25');
  await expect(page.locator('#time-before')).toHaveText('11 h 40 min');
  await expect(page.locator('#time-saved')).toHaveText('2 h 55 min');
  await expect(page.locator('#time-after')).toHaveText('8 h 45 min');
  await page.locator('#range-percent').press('End');
  await expect(page.locator('#percent')).toHaveValue('100');
  await expect(page.locator('#time-after')).toHaveText('0 h');
  await page.locator('#range-percent').press('Home');
  await expect(page.locator('#time-saved')).toHaveText('0 h');
  await page.locator('[data-scenario="conhecimento"]').click();
  await expect(page.locator('#time-saved')).toHaveText('18 h');
  await page.locator('[data-scenario="operacao"]').click();
  await expect(page.locator('#volume')).toHaveValue('100');
  await page.locator('[data-reset]').click();
  await expect(page.locator('#volume')).toHaveValue('600');
  await expect(page.locator('#time-saved')).toHaveText('60 h');
  expect(requests.some(url => /api\/metrics|\/(brief|silver)\./.test(url))).toBe(false);
  expect(new URL(page.url()).searchParams.size).toBe(2);
});

test('reselecting the same area keeps an unfinished estimate and the active exception', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-branch]').click();
  await expect(page.locator('#scenario-tag')).toHaveText('Atendimento humano');
  await page.locator('#volume').fill('222');
  await page.locator('#minutes').fill('');
  // The first explicit selection also replaces the generic introduction.
  for (const action of ['segment', 'scenario', 'solution']) {
    await page.locator('[data-' + action + '="atendimento"]').click();
    await expect(page.locator('#scenario-tag')).toHaveText('Atendimento humano');
    await expect(page.locator('#volume')).toHaveValue('222');
    await expect(page.locator('#minutes')).toHaveValue('');
    await expect(page.locator('#minutes')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#time-saved')).toHaveText('—');
    await expect(page.locator('[data-download]')).toBeDisabled();
  }
  await page.locator('#minutes').fill('5');
  await expect(page.locator('#time-saved')).toHaveText('7 h 24 min');
  await expect(page.locator('[data-download]')).toBeEnabled();
  await page.locator('[data-scenario="operacao"]').click();
  await expect(page.locator('.run-header .standard-label')).toBeVisible();
  await expect(page.locator('#time-saved')).toHaveText('60 h');
});

test('switching areas inside the calculator preserves edits, focus and the visible result', async ({ page }) => {
  await page.goto('/#simulador');
  const picker = page.getByRole('combobox', { name: 'Área da simulação' });
  await expect(picker).toHaveValue('atendimento');
  await page.locator('#volume').fill('200');
  await picker.focus();
  await picker.selectOption('conhecimento');
  await expect(picker).toBeFocused();
  await expect(picker).toBeInViewport();
  await expect(page.locator('#time-saved')).toHaveText('18 h');
  await expect(page.locator('[data-quick-estimate]')).toHaveText('18 h');
  await expect(page.locator('[data-segment="conhecimento"]')).toHaveAttribute('aria-pressed', 'true');
  await picker.selectOption('atendimento');
  await expect(page.locator('#volume')).toHaveValue('200');
  await expect(page.locator('#time-saved')).toHaveText('8 h');
  await expect(page.locator('[data-quick-estimate]')).toHaveText('8 h');
  await expect(page).toHaveURL(/\?area=atendimento#simulador$/);
  await page.locator('#minutes').fill('');
  await expect(page.locator('[data-quick-estimate]')).toHaveText('—');
});

test('rejects invalid values, never offers a stale result, and recovers', async ({ page }) => {
  await page.goto('/#simulador');
  for (const [field, bad, good] of [['volume', '0', '1'], ['minutes', '2.5', '120'], ['percent', '101', '50']]) {
    const control = page.locator('#' + field);
    await control.fill(bad);
    await expect(control).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#error-' + field)).toBeVisible();
    await expect(page.locator('#time-saved')).toHaveText('—');
    await expect(page.locator('[data-download]')).toBeDisabled();
    await control.fill(good);
    await expect(control).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('#error-' + field)).toBeHidden();
  }
  await expect(page.locator('#time-saved')).toHaveText('1 h');
  await expect(page.locator('[data-download]')).toBeEnabled();
});

test('a local single-page PDF and a public example link exclude private query data', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('unavailable'); } } });
  });
  await page.goto('/en/?area=conhecimento&utm_source=never-share&private=123#simulador');
  await page.locator('#volume').fill('9823');
  await page.locator('[data-share]').click();
  await expect(page.locator('[data-fallback]')).toHaveValue('https://aliacode.com/en/?area=conhecimento#caso-conhecimento');
  const pending = page.waitForEvent('download');
  await page.locator('[data-download]').focus();
  await page.keyboard.press('Enter');
  const download = await pending;
  await expect(page.locator('[data-download]')).toBeFocused();
  expect(download.suggestedFilename()).toBe('AliaCode-conhecimento-en.pdf');
  const pdf = await PDFDocument.load(await readFile(await download.path()));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getTitle()).toBe('AliaCode — Workflow summary / Knowledge');
  const annotations = pdf.getPage(0).node.Annots()!;
  const link = String(pdf.context.lookup(annotations.get(0)));
  expect(link).toContain('https://aliacode.com/en/?area=conhecimento#caso-conhecimento');
  expect(link).not.toMatch(/never-share|private|9823/);
});

test('a failed PDF import leaves the calculator usable', async ({ page }) => {
  await page.route('**/_astro/brief.*.js', route => route.abort());
  await page.goto('/');
  await page.locator('[data-download]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-share-status]')).toContainText('Não foi possível');
  await expect(page.locator('[data-download]')).toBeFocused();
  await expect(page.locator('[data-download]')).toBeEnabled();
  await page.locator('#percent').fill('50');
  await expect(page.locator('#time-saved')).toHaveText('60 h');
});

test('catalogue links open the right area and preserve browser history', async ({ page }) => {
  await page.goto('/?utm_source=google#solucoes');
  const solutions = page.locator('[data-solution]');
  await expect(solutions).toHaveCount(4);
  for (let i = 0; i < 4; i++) {
    const link = solutions.nth(i);
    const area = await link.getAttribute('data-solution');
    await link.click();
    await expect(page).toHaveURL(new RegExp('utm_source=google&area=' + area + '#possibilidades$'));
    await expect(page.locator('[data-scenario="' + area + '"]')).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(/utm_source=google#solucoes$/);
  }
});

test('a shared example opens the right area with and without JavaScript', async ({ page }) => {
  await page.goto('/#caso-operacao');
  await expect(page).toHaveURL(/\?area=operacao#possibilidades$/);
  await expect(page.locator('[data-scenario="operacao"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-scenario="operacao"]')).toBeInViewport();
  await page.evaluate(() => { location.hash = 'caso-conhecimento'; });
  await expect(page.locator('[data-scenario="conhecimento"]')).toHaveAttribute('aria-pressed', 'true');
  await page.route('**/_astro/*.js', route => route.abort());
  await page.goto('/en/?area=operacao#caso-operacao');
  await expect(page.locator('#caso-operacao')).toBeInViewport();
});

test('catalogue keyboard focus fits below the header in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/#solucoes');
  const link = page.locator('[data-solution="operacao"]').first();
  await link.focus();
  await page.keyboard.press('Enter');
  const scenario = page.locator('[data-scenario="operacao"]');
  await expect(scenario).toBeFocused();
  await expect.poll(() => scenario.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const bar = document.querySelector('[data-header]')!.getBoundingClientRect();
    return rect.top >= bar.bottom && rect.bottom <= innerHeight;
  })).toBe(true);
});

test('the menu and static examples survive a missing JS module', async ({ page, isMobile }) => {
  await page.route('**/_astro/*.js', route => route.abort());
  await page.goto('/');
  if (isMobile) await page.locator('.menu-toggle').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Soluções', exact: true }).click();
  await page.locator('[data-solution="conhecimento"]').click();
  await expect(page.locator('#caso-conhecimento')).toBeInViewport();
  await expect(page.locator('.static-case')).toHaveCount(3);
  await expect(page.locator('[data-estimate-volume]')).toBeHidden();
  await expect(page.locator('.avenue img')).toBeVisible();
});

test('navigation, branding and the calculator survive a missing photograph', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const failed = page.waitForEvent('requestfailed', request => request.url().includes('/frames/avenida'));
  await page.route('**/frames/**', route => route.abort('failed'));
  await page.goto('/');
  await failed;
  await expect(page.locator('.brand svg')).toBeVisible();
  await expect(page.locator('#hero-title')).toBeVisible();
  await page.locator('.hero a[href="#possibilidades"]').click();
  await expect(page.locator('#possibilidades')).toBeInViewport();
  await page.locator('[data-scenario="operacao"]').click();
  await page.locator('.scenario-actions a[href="#simulador"]').click();
  await expect(page.locator('#simulador')).toBeInViewport();
  await page.locator('#volume').fill('300');
  await expect(page.locator('#time-saved')).toHaveText('30 h');
  expect(errors).toEqual([]);
});

test('works without WebGL and skips the intro with reduced motion', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, ...args: unknown[]) {
      return /webgl/.test(String(args[0])) ? null : Reflect.apply(original, this, args);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('[data-segments]')).toBeVisible();
  await expect(page.locator('.hero canvas')).toHaveCount(0);
  await expect(page.locator('.avenue img')).toBeVisible();
  const intro = page.locator('.overture');
  await expect(intro).toHaveAttribute('aria-hidden', 'true');
  expect(await intro.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await page.locator('.hero-actions .button').click();
  await expect(page.locator('#possibilidades')).toBeInViewport();
  await page.locator('[data-segment="conhecimento"]').click();
  await expect(page.locator('#scenario-title')).toContainText('regra de troca');
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('no horizontal scrolling at each responsive boundary', async ({ page, isMobile }) => {
  test.slow();
  await page.goto('/en/?area=conhecimento');
  await page.locator('#volume').fill('9999');
  await page.locator('#minutes').fill('119');
  await page.locator('#percent').fill('99');
  for (const width of (isMobile ? [320, 350, 375, 390, 414, 600, 630, 631, 700, 701, 720] : [721, 768, 780, 781, 920, 921, 1024, 1100, 1101, 1280, 1920])) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => {
      const items = ['.hero-stage', '.hero-actions', '.segments', '.scenario-buttons', '.calculator', '.projection', '.tracking-board', '.ticket', '.footer-meta'];
      return [document.documentElement, ...items.map(selector => document.querySelector(selector)!)]
        .filter(el => el.scrollWidth > el.clientWidth + 1)
        .map(el => [el.className, el.clientWidth, el.scrollWidth]);
    });
    expect(overflow, 'overflow at ' + width + 'px').toEqual([]);
  }
});
