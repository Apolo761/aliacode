import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { content, routes, type Locale } from '../src/content/site';

const locales = ['pt-BR', 'en'] as const;
const sections = ['aplicacoes', 'laboratorio', 'estudio', 'perguntas'] as const;
const projectIds = ['documents', 'forecast', 'knowledge', 'sales', 'scheduling', 'support', 'vision'];
const origin = 'https://aliacode.com';

test.use({ reducedMotion: 'reduce' });

async function audit(page: Page) {
  const result = await new AxeBuilder({ page }).withTags([
    'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa',
  ]).analyze();
  expect(result.violations.map(v => ({
    rule: v.id, impact: v.impact,
    nodes: v.nodes.map(n => ({ target: n.target, problem: n.failureSummary })),
  }))).toEqual([]);
}

async function noOverflow(page: Page) {
  await expect.poll(() => page.evaluate(async () => {
    await document.fonts.ready;
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  })).toBeLessThanOrEqual(1);
}

async function checkTargets(page: Page) {
  const issues = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
    const broken = ids.filter((id, index) => ids.indexOf(id) !== index).map(id => 'duplicate #' + id);
    for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      if (!document.getElementById(link.hash.slice(1))) broken.push(link.getAttribute('href')!);
    }
    for (const attr of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) {
      for (const el of document.querySelectorAll('[' + attr + ']')) {
        for (const ref of el.getAttribute(attr)!.trim().split(/\s+/)) {
          if (!document.getElementById(ref)) broken.push(attr + ' ' + ref);
        }
      }
    }
    return broken;
  });
  expect(issues).toEqual([]);
}

async function checkHeaders(page: Page, headers: Record<string, string>) {
  // Astro's built-in preview does not apply Pages rules. Check the generated
  // rules there and the actual responses when running against Pages.
  let cache: string;
  if (process.env.BASE_URL) {
    const font = await page.request.get('/fonts/inter-v3.woff2');
    expect(font.ok()).toBe(true);
    cache = font.headers()['cache-control'];
  } else {
    const rules = await readFile('dist/_headers', 'utf8');
    const [site] = rules.split(/\n\//);
    headers = Object.fromEntries([...site.matchAll(/^\s+([\w-]+): (.+)$/gm)].map(([, key, value]) => [key.toLowerCase(), value]));
    cache = rules.match(/\/fonts\/\*\s+Cache-Control: ([^\n]+)/i)?.[1] ?? '';
  }
  expect(cache).toContain('max-age=31536000');
  expect(cache).toContain('immutable');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  for (const permission of ['camera', 'microphone', 'geolocation', 'payment']) {
    expect(headers['permissions-policy']).toContain(permission + '=()');
  }
  const policy = headers['content-security-policy'];
  for (const rule of ["default-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "form-action 'none'"]) {
    expect(policy).toContain(rule);
  }
  expect(policy).not.toMatch(/'unsafe-(inline|eval)'/);
}

async function home(page: Page, locale: Locale) {
  const copy = content[locale];
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.hero.first + ' ' + copy.hero.second);
  await expect(page.locator('header .language-switch [aria-current=page]')).toHaveAttribute('lang', locale);
  await expect(page.locator('.footer-company')).toContainText('ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA');
  await expect(page.locator('.footer-company')).toContainText('58.056.597/0001-76');
}

for (const locale of locales) {
  const path = routes[locale];
  const copy = content[locale];
  test.describe(locale, () => {
    test('localized metadata, headers, assets, links and initial controls', async ({ page }, info) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('requestfailed', req => errors.push(req.url()));
      page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()); });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await checkHeaders(page, response!.headers());
      await home(page, locale);
      await expect(page).toHaveTitle(copy.title);
      await expect(page.locator('meta[name=description]')).toHaveAttribute('content', copy.description);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', origin + path);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', origin + path);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', origin + (locale === 'en' ? '/share/en.jpg' : '/share/pt.jpg'));
      for (const [lang, route] of [['pt-BR', '/'], ['en', '/en/'], ['x-default', '/']]) {
        await expect(page.locator('link[hreflang="' + lang + '"]')).toHaveAttribute('href', origin + route);
      }
      const json = await page.locator('script[type="application/ld+json"]').textContent();
      expect(JSON.parse(json!)).toMatchObject({ '@type': 'Organization', name: 'AliaCode', taxID: '58.056.597/0001-76' });
      await expect(page.locator('header[data-ready]')).toBeVisible();
      await expect(page.locator('a .arrow, button .arrow')).toHaveCount(0);
      await expect(page.locator('a,button').filter({hasText:/[↗→↑↓←↘↙↖]/})).toHaveCount(0);
      await expect(page.locator('#challenge')).toHaveAccessibleName(copy.hero.prompt);
      await expect(page.locator('[data-create]')).toBeEnabled();
      await expect(page.locator('[data-example]')).toHaveCount(3);
      await expect(page.locator('#projeto')).toBeHidden();
      await expect(page.locator('.library')).toBeHidden();
      await expect(page.locator('a[href^="mailto:"], a[href*="wa.me"], form')).toHaveCount(0);
      const catalog = await page.locator('[data-solution]').evaluateAll(links => links.map(link => [
        link.getAttribute('data-solution'), link.getAttribute('href'),
      ]).sort());
      expect(catalog).toEqual(projectIds.map(id => [id, '?ai=' + id + '#projeto']));
      await checkTargets(page);
      await expect(page.locator('link[rel=preload][as=font]')).toHaveAttribute('href', '/fonts/inter-v3.woff2');
      expect(await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].map(f => [f.family.replace(/["']/g, ''), f.status]);
      })).toEqual([['Inter', 'loaded']]);
      await expect(page.locator('#inicio img[fetchpriority=high]')).toHaveCount(1);
      await page.evaluate(async () => Promise.all([...document.images].map(async image => {
        image.loading = 'eager';
        await image.decode();
        if (!image.naturalWidth) throw new Error('Undecoded image ' + image.currentSrc);
      })));
      await noOverflow(page);
      // A full-page screenshot can switch responsive image sources on WebKit.
      expect(errors).toEqual([]);
      const prefix = 'test-results/' + info.project.name + '-' + locale;
      await page.screenshot({ path: prefix + '-hero.png', animations: 'disabled' });
      await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled' });
      await page.locator('.site-footer').screenshot({ path: prefix + '-footer.png', animations: 'disabled' });
    });

    test('keyboard navigation, active links, FAQ, project CTA and back to top', async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('header[data-ready]')).toBeVisible();
      const skip = page.locator('.skip-link');
      await skip.focus();
      await skip.press('Enter');
      await expect(page.locator('#conteudo')).toBeFocused();
      const toggle = page.locator('.menu-toggle');
      const mobile = await toggle.isVisible();
      const nav = page.locator(mobile ? '#mobile-links' : '#main-nav');
      if (mobile) {
        await toggle.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(toggle).toHaveAccessibleName(copy.closeMenu);
        await page.keyboard.press('Tab');
        await expect(nav.locator('a').first()).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(toggle).toBeFocused();
      }
      for (const [i, id] of sections.entries()) {
        if (mobile) await toggle.click();
        const link = nav.locator('a[href="#' + id + '"]');
        await expect(link).toHaveAccessibleName(copy.nav[i]);
        await link.click();
        await expect(page).toHaveURL(path + '#' + id);
        await expect(page.locator('#' + id + ' h2')).toBeInViewport();
        await expect(link).toHaveAttribute('aria-current', 'location');
        if (mobile) {
          await expect(toggle).toHaveAttribute('aria-expanded', 'false');
          await expect(toggle).toHaveAccessibleName(copy.openMenu);
        }
      }
      const faq = page.locator('.faq details');
      await expect(faq).toHaveCount(copy.questions.length);
      for (const [i, [question, answer]] of copy.questions.entries()) {
        const item = faq.nth(i);
        const summary = item.locator('summary');
        await expect(summary).toHaveText(question);
        await summary.click();
        await expect(item.locator('p')).toBeVisible();
        await expect(item.locator('p')).toHaveText(answer);
        await summary.press('Enter');
        await expect(item.locator('p')).toBeHidden();
      }
      await page.locator('.closing [data-start]').click();
      await expect(page).toHaveURL(path + '#challenge');
      await expect(page.locator('#challenge')).toBeInViewport();
      await page.locator('footer a.text-link').click();
      await expect(page.locator('h1')).toBeInViewport();
      await noOverflow(page);
    });

    test('accessible home and expanded AI project, FAQ and menu', async ({ page }) => {
      test.slow();
      await page.goto(path);
      await expect(page.locator('#challenge')).toBeVisible();
      await audit(page);
      await page.locator('.faq summary').first().click();
      await page.locator('[data-example="sales"]').click();
      await expect(page.locator('#projeto')).toBeVisible();
      await page.locator('#projeto details').evaluateAll(items => {
        items.forEach(item => { (item as HTMLDetailsElement).open = true; });
      });
      const toggle = page.locator('.menu-toggle');
      if (await toggle.isVisible()) await toggle.click();
      await audit(page);
    });

    test('missing page is localized, excluded from indexing and links home', async ({ page }) => {
      const direct = locale === 'en' && !process.env.BASE_URL;
      const response = await page.goto(direct ? '/en/404.html' : path + 'missing-route/');
      // Astro's preview only serves the root 404 for missing paths.
      if (!direct) expect(response?.status()).toBe(404);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page).toHaveTitle(copy.notFound.title);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
      await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
      await expect(page.locator('.not-found h1')).toHaveText(copy.notFound.heading);
      await noOverflow(page);
      await audit(page);
      await page.getByRole('link', { name: copy.notFound.back, exact: true }).click();
      await home(page, locale);
    });
  });
}

test('language switch keeps the visible section and project but drops unrelated query data', async ({ page }) => {
  await page.goto('/?ai=sales&utm_source=partner&private=omit#projeto');
  await expect(page.locator('#projeto')).toBeInViewport();
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL('/en/?ai=sales#projeto');
  await home(page, 'en');
  await expect(page.locator('#project-type')).toHaveValue('sales');
  await page.locator('#estudio').evaluate(section => section.scrollIntoView({ block: 'start' }));
  await expect(page.locator('#estudio h2')).toBeInViewport();
  await page.getByRole('link', { name: 'Português (Brasil)', exact: true }).click();
  await expect(page).toHaveURL('/?ai=sales#estudio');
  await home(page, 'pt-BR');
  await expect(page.locator('#estudio h2')).toBeInViewport();
  await page.goto('/?ai=sales&ai=vision&private=omit#aplicacoes');
  await expect(page.locator('#challenge')).toBeVisible();
  await expect(page.locator('#projeto')).toBeHidden();
  await expect(page.locator('[data-language-path="/en/"]')).toHaveAttribute('href', '/en/#aplicacoes');
});

test.describe('static fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('visitors can read all seven project examples and navigate in both languages', async ({ page }) => {
    await page.goto('/');
    for (const locale of locales) {
      if (locale === 'en') await page.getByRole('link', { name: 'English', exact: true }).click();
      await home(page, locale);
      await expect(page.locator('#challenge')).toBeHidden();
      await expect(page.locator('[data-run]')).toBeHidden();
      await expect(page.locator('#inicio a[href="#aplicacoes"]')).toHaveAttribute('href', '#aplicacoes');
      await expect(page.locator('.closing [data-start]')).toHaveAttribute('href', '#aplicacoes');
      await checkTargets(page);
      const toggle = page.locator('.menu-toggle');
      if (await toggle.isVisible()) await toggle.click();
      await page.getByRole('navigation').locator('a[href="#aplicacoes"]:not([data-start])').click();
      if (await page.locator('.mobile-nav[open]').isVisible()) await toggle.click();
      await expect(page.locator('#aplicacoes')).toBeInViewport();
      const examples = page.locator('.library article');
      await expect(examples).toHaveCount(projectIds.length);
      for (const id of projectIds) {
        const link = page.locator('[data-solution="' + id + '"]');
        await expect(link).toHaveAttribute('href', '#case-' + id);
        await link.click();
        const example = page.locator('#case-' + id);
        await expect(example).toBeInViewport();
        await expect(example.locator('h3')).toHaveText(/\S/);
        await expect(example.locator('li')).toHaveCount(3);
      }
      await page.locator('.faq summary').first().click();
      await expect(page.locator('.faq details p').first()).toBeVisible();
      await noOverflow(page);
    }
  });
});
