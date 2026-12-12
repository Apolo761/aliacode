import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const locales = [
  { id: 'pt-BR', path: '/', heading: /Inteligência.*artificial.*Impacto real/, scenario: 'Uma nota para conferir.', document: 'documento', review: 'Revisão antes de executar', sources: 'fontes', order: 'pedido', navigation: 'Soluções', menu: 'Abrir menu', notFound: 'não foi construído', back: 'Voltar ao início' },
  { id: 'en', path: '/en/', heading: /Artificial.*intelligence.*Real impact/, scenario: 'An invoice to check.', document: 'document', review: 'Review before execution', sources: 'sources', order: 'order', navigation: 'Solutions', menu: 'Open menu', notFound: 'been built yet', back: 'Back to home' },
];

async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const problems = result.violations.map(v => ({
    rule: v.id, impact: v.impact,
    nodes: v.nodes.map(n => ({ target: n.target, problem: n.failureSummary })),
  }));
  expect(problems).toEqual([]);
}

async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe('loaded');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

for (const locale of locales) {
  test.describe(locale.id, () => {
    test('localized metadata, company, assets, headings and layout', async ({ page }, testInfo) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('requestfailed', request => errors.push(request.url()));
      page.on('response', response => { if (response.status() >= 400) errors.push(response.url()); });
      await page.goto(locale.path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(locale.heading);
      await expect(page.locator('html')).toHaveAttribute('lang', locale.id);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://aliacode.com' + locale.path);
      for (const [lang, path] of [['en', '/en/'], ['pt-BR', '/'], ['x-default', '/']]) {
        await expect(page.locator('link[hreflang="' + lang + '"]')).toHaveAttribute('href', 'https://aliacode.com' + path);
      }
      const json = await page.locator('script[type="application/ld+json"]').textContent();
      expect(JSON.parse(json!)).toMatchObject({ '@type': 'Organization', name: 'AliaCode', taxID: '58.056.597/0001-76' });
      await expect(page.locator('.footer-company')).toContainText('ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA');
      await expect(page.locator('.footer-company')).toContainText('58.056.597/0001-76');
      await noOverflow(page);
      expect(await page.locator('a[href^="#"]').evaluateAll(links => links.every(link => !!document.getElementById(link.getAttribute('href')!.slice(1))))).toBe(true);
      await expect(page.locator('a[href^="mailto:"], a[href*="wa.me"], form')).toHaveCount(0);
      await expect(page.locator('.live-workflow')).toBeVisible();
      await expect(page.locator('.solution svg.solution-mark[aria-hidden=true]')).toHaveCount(4);
      expect(await page.evaluate(() => [...document.fonts].every(font => font.status === 'loaded'))).toBe(true);
      expect(await page.evaluate(() => Promise.all([...document.images].map(async image => {
        image.loading = 'eager';
        await image.decode();
        return image.naturalWidth > 0;
      })).then(list => list.every(Boolean)))).toBe(true);
      const prefix = 'test-results/' + testInfo.project.name + '-' + locale.id;
      await page.screenshot({ path: prefix + '-hero.png', animations: 'disabled' });
      await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled' });
      await page.locator('.site-footer').screenshot({ path: prefix + '-footer.png', animations: 'disabled' });
      expect(errors).toEqual([]);
    });

    test('three examples, exceptions and every FAQ', async ({ page }) => {
      await page.goto(locale.path);
      await page.locator('[data-scenario="operacao"]').click();
      await expect(page.locator('#scenario-title')).toHaveText(locale.scenario);
      await expect(page.locator('#scenario-input')).toContainText(locale.document);
      await expect(page.locator('#scenario-tag')).toHaveText(locale.review);
      await page.locator('[data-branch]').click();
      await expect(page.locator('#scenario-tag')).toContainText('50');
      await page.locator('[data-branch]').click();
      await expect(page.locator('#scenario-tag')).toHaveText(locale.review);
      await page.locator('[data-scenario="conhecimento"]').click();
      await expect(page.locator('#scenario-output')).toContainText(locale.sources);
      await expect(page.locator('[data-scenario][aria-pressed=true]')).toHaveCount(1);
      await page.locator('[data-scenario="atendimento"]').click();
      await expect(page.locator('#scenario-input')).toContainText(locale.order);
      for (const detail of await page.locator('.faq details').all()) {
        const summary = detail.locator('summary');
        await summary.click();
        await expect(detail.locator('p')).toBeVisible();
        await summary.press('Enter');
        await expect(detail.locator('p')).toBeHidden();
      }
      await noOverflow(page);
    });

    test('navigation, keyboard focus, escape, section anchors and back to top', async ({ page, isMobile }) => {
      await page.goto(locale.path);
      const menu = page.locator('.menu-toggle');
      if (isMobile) {
        await menu.focus();
        await page.keyboard.press('Enter');
        await expect(menu).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press('Tab');
        await expect(page.getByRole('navigation').getByRole('link', { name: locale.navigation, exact: true })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        await expect(menu).toBeFocused();
      }
      for (const id of ['solucoes', 'possibilidades', 'processo', 'sobre']) {
        if (isMobile) await menu.click();
        await page.getByRole('navigation').locator('a[href="#' + id + '"]').click();
        await expect(page).toHaveURL(new RegExp('#' + id + '$'));
        await expect(page.locator('#' + id)).toBeInViewport();
        if (isMobile) {
          await expect(menu).toHaveAttribute('aria-expanded','false');
          await expect(menu).toHaveAttribute('aria-label', locale.menu);
        }
      }
      await page.locator('.footer-meta a').click();
      await expect(page.locator('h1')).toBeInViewport();
    });

    test('automated accessibility checks include open controls', async ({ page, isMobile }) => {
      test.slow();
      await page.goto(locale.path);
      await audit(page);
      await page.locator('.faq summary').first().click();
      await page.locator('.formula summary').click();
      await page.locator('[data-branch]').click();
      if (isMobile) await page.locator('.menu-toggle').click();
      await audit(page);
    });

    test('missing page returns 404 in the requested language and returns home', async ({ page }) => {
      test.skip(locale.id === 'en' && !process.env.BASE_URL, 'Nearest-directory 404 is tested with Pages on the VPS and deployed sites.');
      const response = await page.goto(locale.path + 'pagina-inexistente/');
      expect(response?.status()).toBe(404);
      await expect(page.locator('html')).toHaveAttribute('lang', locale.id);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
      await expect(page.getByRole('heading',{ level: 1 })).toContainText(locale.notFound);
      await noOverflow(page);
      await audit(page);
      await page.getByRole('link',{ name: locale.back, exact: true }).click();
      await expect(page.getByRole('heading',{ level: 1 })).toHaveText(locale.heading);
    });
  });
}

test('language switch preserves a section and a known area without unrelated parameters', async ({ page }) => {
  await page.goto('/#possibilidades');
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL(/\/en\/#possibilidades$/);
  await expect(page.getByRole('link', { name:'English', exact:true })).toHaveAttribute('aria-current', 'page');
  await page.locator('[data-scenario="operacao"]').click();
  await page.reload();
  await expect(page.locator('[data-scenario="operacao"]')).toHaveAttribute('aria-pressed','true');
  await page.getByRole('link', { name:'Português (Brasil)', exact:true }).click();
  await expect(page).toHaveURL(/\/\?area=operacao#possibilidades$/);
  await expect(page.locator('#scenario-input')).toContainText('documento');
  await page.goto('/?area=__proto__&private=omit#simulador');
  await expect(page.locator('[data-scenario="atendimento"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-language-path="/en/"]')).toHaveAttribute('href', /\/en\/#simulador$/);
});

test.describe('static fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('mobile and desktop navigation and examples work without JavaScript', async ({ page, isMobile }) => {
    await page.goto('/');
    await page.getByRole('link', { name:'English', exact:true }).click();
    await expect(page.getByRole('heading',{ level: 1 })).toHaveText(/Artificial.*intelligence.*Real impact/);
    if (isMobile) await page.locator('.menu-toggle').click();
    await page.getByRole('navigation').getByRole('link',{ name:'Solutions', exact: true }).click();
    await page.locator('[data-solution="operacao"]').first().click();
    await expect(page.locator('#caso-operacao')).toBeInViewport();
    await expect(page.locator('.static-case')).toHaveCount(3);
    await expect(page.locator('.footer-company')).toContainText('58.056.597/0001-76');
    await noOverflow(page);
  });
});
