import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { content, routes, type Locale } from '../src/content/site';

const locales = ['pt-BR', 'en'] as const;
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
  for (const rule of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "form-action 'none'"]) {
    expect(policy).toContain(rule);
  }
  expect(policy).toMatch(/connect-src '(?:self|none)'(?:;|$)/);
  expect(policy).not.toMatch(/'unsafe-(inline|eval)'/);
}

async function header(page: Page, locale: Locale) {
  const copy = content[locale];
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  const bar = page.locator('header');
  await expect(bar.locator('a:visible')).toHaveCount(3);
  await expect(bar.locator('.brand')).toHaveAccessibleName(copy.home);
  await expect(bar.locator('.brand svg')).toBeVisible();
  const languages = bar.locator('.language-switch');
  await expect(languages).toHaveAccessibleName(copy.languageLabel);
  await expect(languages.locator('[aria-current=page]')).toHaveAttribute('lang', locale);
  for (const lang of locales) {
    const link = languages.locator('a[lang="' + lang + '"]');
    await expect(link).toHaveAttribute('hreflang', lang);
    await expect(link).toHaveAttribute('href', routes[lang]);
    await expect(link).toHaveAccessibleName(lang === 'en' ? 'English' : 'Português (Brasil)');
  }
}

async function home(page: Page, locale: Locale) {
  const copy = content[locale];
  await header(page, locale);
  await expect(page.locator('header .brand')).toHaveAttribute('href', '#inicio');
  const h1 = page.getByRole('heading', { level: 1 });
  const headline = copy.hero.first + ' ' + copy.hero.second;
  await expect(h1).toHaveAccessibleName(headline);
  await expect(h1.locator('.sr-only')).toHaveText(headline);
  const lettering = h1.locator('svg.lettering[aria-hidden=true]');
  await expect(lettering).toBeVisible();
  await expect(lettering.locator('g')).toHaveCount(2);
  for (const [i, line] of [copy.hero.first, copy.hero.second].entries()) {
    await expect(lettering.locator('g').nth(i).locator('path')).toHaveCount(line.replace(/\s/g, '').length);
  }
  await expect(page.locator('#inicio .avenue img[fetchpriority=high]')).toBeVisible();
  for (const text of [copy.hero.label, copy.hero.lead]) {
    await expect(page.locator('#inicio').getByText(text, { exact: true })).toBeVisible();
  }

  const applications = page.locator('#aplicacoes');
  await expect(applications.locator('h2')).toHaveText(copy.applications);
  const figures = applications.locator('figure');
  await expect(figures).toHaveCount(3);
  for (const [i, [title, text]] of copy.cases.entries()) {
    const caption = figures.nth(i).locator('figcaption');
    await expect(caption.getByRole('heading', { level: 3, name: title, exact: true })).toBeVisible();
    await expect(caption.getByText(text, { exact: true })).toBeVisible();
  }
  const scene = page.locator('#logistica');
  await expect(scene.getByRole('img', { name: copy.scene.alt })).toBeVisible();
  await expect(scene.locator('svg[aria-hidden=true] rect')).toHaveCount(4);
  for (const text of [copy.scene.label, copy.scene.title, copy.scene.text, copy.scene.caption]) {
    await expect(scene.getByText(text, { exact: true })).toBeVisible();
  }
  const studio = page.locator('#estudio');
  await expect(studio.locator('picture.studio-shot img')).toBeVisible();
  for (const text of [copy.studio.label, copy.studio.title, copy.studio.about, copy.studio.craft]) {
    await expect(studio.getByText(text, { exact: true })).toBeVisible();
  }
  const credit = page.locator('.closing a[href^="https://science.nasa.gov/"]');
  await expect(credit).toBeVisible();
  await expect(credit).toContainText(copy.night + ' · NASA');
  const company = page.locator('footer .footer-company');
  await expect(company).toBeVisible();
  await expect(company).toContainText('ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA');
  await expect(company).toContainText('58.056.597/0001-76');
  await expect(page.locator('form, input, textarea, select, button, [role=button], [data-metrics-controls]')).toHaveCount(0);
  await expect(page.locator('a[download], a[href*="?ai="], a[href*="#projeto"], a[href^="mailto:"], a[href*="wa.me"]')).toHaveCount(0);
  await checkTargets(page);
  await noOverflow(page);
}

for (const locale of locales) {
  const path = routes[locale];
  const copy = content[locale];
  test.describe(locale, () => {
    test('localized page, metadata, headers and visual assets', async ({ page }, info) => {
      const errors: string[] = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('requestfailed', req => errors.push(req.url()));
      page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()); });
      page.on('request', request => {
        if (new URL(request.url()).pathname === '/api/metrics') errors.push('Unexpected metrics request');
      });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await checkHeaders(page, response!.headers());
      await home(page, locale);
      await expect(page).toHaveTitle(copy.title);
      await expect(page.locator('meta[name=description]')).toHaveAttribute('content', copy.description);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', origin + path);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', origin + path);
      const cover = locale === 'en' ? '/share/en.jpg' : '/share/pt.jpg';
      const bytes = await readFile('public' + cover);
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
      const url = cover + '?v=' + hash;
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', origin + url);
      const image = await page.request.get(url);
      expect(image.ok()).toBe(true);
      expect((await image.body()).equals(bytes)).toBe(true);
      for (const [lang, route] of [['pt-BR', '/'], ['en', '/en/'], ['x-default', '/']]) {
        await expect(page.locator('link[hreflang="' + lang + '"]')).toHaveAttribute('href', origin + route);
      }
      const json = await page.locator('script[type="application/ld+json"]').textContent();
      expect(JSON.parse(json!)).toMatchObject({ '@type': 'Organization', name: 'AliaCode', taxID: '58.056.597/0001-76' });
      await expect(page.locator('link[rel=preload][as=font]')).toHaveAttribute('href', '/fonts/inter-v3.woff2');
      expect(await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].map(f => [f.family.replace(/["']/g, ''), f.status]);
      })).toEqual([['Inter', 'loaded']]);
      await page.evaluate(async () => Promise.all([...document.images].map(async image => {
        image.loading = 'eager';
        await image.decode();
        if (!image.naturalWidth) throw new Error('Undecoded image ' + image.currentSrc);
      })));
      const prefix = 'test-results/' + info.project.name + '-' + locale;
      await page.screenshot({ path: prefix + '-hero.png', animations: 'disabled' });
      // The drawings load as their figures enter the viewport. A visible
      // canvas on its own does not prove any strokes were painted.
      const plates = page.locator('#aplicacoes canvas.engraving');
      await expect(plates).toHaveCount(3);
      for (const plate of await plates.all()) {
        await plate.scrollIntoViewIfNeeded();
        await expect.poll(() => plate.evaluate((canvas: HTMLCanvasElement) => {
          const preview = document.createElement('canvas');
          preview.width = 60;
          preview.height = 50;
          const ctx = preview.getContext('2d')!;
          ctx.drawImage(canvas, 0, 0, 60, 50);
          return ctx.getImageData(0, 0, 60, 50).data.some((value, i) => i % 4 === 3 && value > 0);
        })).toBe(true);
      }
      await page.locator('#estudio').scrollIntoViewIfNeeded();
      await page.locator('footer').screenshot({ path: prefix + '-footer.png', animations: 'disabled' });
      expect(errors).toEqual([]);
      // Full-page screenshots can switch responsive image sources on WebKit.
      await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled' });
    });

    test('keyboard skip link, brand and accessible reading order', async ({ page }) => {
      await page.goto(path);
      await audit(page);
      const skip = page.locator('.skip-link');
      await expect(skip).toHaveAttribute('href', '#conteudo');
      await expect(skip).toHaveAccessibleName(copy.skip);
      await skip.focus();
      await expect(skip).toBeInViewport();
      await skip.press('Enter');
      await expect(page.locator('main#conteudo')).toBeFocused();
      await page.locator('header .brand').press('Enter');
      await expect(page).toHaveURL(path + '#inicio');
      await expect(page.locator('#inicio')).toBeInViewport();
    });

    test('localized 404 is accessible, excluded from indexing and links home', async ({ page }) => {
      // Astro preview only resolves the root 404 for a missing path.
      const direct = locale === 'en' && !process.env.BASE_URL;
      const response = await page.goto(direct ? '/en/404.html' : path + 'missing-route/');
      if (!direct) expect(response?.status()).toBe(404);
      await header(page, locale);
      await expect(page).toHaveTitle(copy.notFound.title);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
      await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
      await expect(page.locator('.not-found h1')).toHaveText(copy.notFound.heading);
      await expect(page.locator('.not-found .lead')).toHaveText(copy.notFound.description);
      await noOverflow(page);
      await checkTargets(page);
      await audit(page);
      await page.getByRole('link', { name: copy.notFound.back, exact: true }).click();
      await expect(page).toHaveURL(path);
      await expect(page.locator('#inicio')).toBeInViewport();
    });
  });
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? 'standard navigation' : 'without JavaScript', () => {
    test.use({ javaScriptEnabled });
    test('language links open clean URLs with all content available', async ({ page }) => {
      await page.goto('/?utm_source=partner&private=omit#estudio');
      for (const locale of ['en', 'pt-BR'] as const) {
        await page.locator('header .language-switch a[lang="' + locale + '"]').click();
        await expect(page).toHaveURL(routes[locale]);
        if (javaScriptEnabled) await expect(page.locator('html')).toHaveAttribute('lang', locale);
        else await home(page, locale);
      }
    });
  });
}
