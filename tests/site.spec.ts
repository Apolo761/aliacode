import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { content, routes, type Locale } from '../src/content/site';
import { services } from '../src/content/services';
import { pagePairs, servicePaths } from '../src/lib/service-routes';

const locales = ['pt-BR', 'en'] as const;
const origin = 'https://aliacode.com';

test.use({ reducedMotion: 'reduce' });

test('the served sitemap is valid XML and lists every public page once', async ({ page }) => {
  const sitemap = await page.request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  const locations = await page.evaluate(xml => {
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9';
    if (parsed.querySelector('parsererror') || parsed.documentElement.namespaceURI !== ns) return [];
    return [...parsed.getElementsByTagNameNS(ns, 'loc')].map(loc => loc.textContent);
  }, await sitemap.text());
  expect(locations.sort()).toEqual(pagePairs.flatMap(pair => locales.map(lang => origin + pair[lang])).sort());
});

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
  const caches: string[] = [];
  if (process.env.BASE_URL) {
    for (const preload of await page.locator('link[rel=preload][as=font]').all()) {
      const url = await preload.getAttribute('href');
      expect(url).toMatch(/^\/fonts\/[\w.-]+\.woff2$/);
      const font = await page.request.get(url!);
      expect(font.ok()).toBe(true);
      caches.push(font.headers()['cache-control']);
    }
  } else {
    const rules = await readFile('dist/_headers', 'utf8');
    const [site] = rules.split(/\n\//);
    headers = Object.fromEntries([...site.matchAll(/^\s+([\w-]+): (.+)$/gm)].map(([, key, value]) => [key.toLowerCase(), value]));
    caches.push(rules.match(/\/fonts\/\*\s+Cache-Control: ([^\n]+)/i)?.[1] ?? '');
  }
  for (const cache of caches) {
    expect(cache).toContain('max-age=31536000');
    expect(cache).toContain('immutable');
  }
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  for (const permission of ['camera', 'microphone', 'geolocation', 'payment']) {
    expect(headers['permissions-policy']).toContain(permission + '=()');
  }
  const policy = headers['content-security-policy'];
  for (const rule of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "font-src 'self'",
    "frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'"]) {
    expect(policy).toContain(rule);
  }
  expect(policy).toMatch(/form-action 'self'(?:;|$)/);
  expect(policy).toMatch(/connect-src 'self'(?:;|$)/);
  expect(policy).not.toMatch(/'unsafe-(inline|eval)'/);
}

async function header(page: Page, locale: Locale, notFound = false) {
  const copy = content[locale];
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  const bar = page.locator('header.site-header');
  const mobile = page.viewportSize()!.width <= 860;
  const menu = bar.locator('details.mobile-menu');
  await expect(bar.locator('a')).toHaveCount(notFound ? 3 : 13);
  await expect(bar.locator('a:visible')).toHaveCount(notFound || mobile ? 3 : 8);
  await expect(menu).toHaveCount(notFound ? 0 : 1);
  if (!notFound) {
    const links = bar.locator('.nav-shell > nav a');
    const targets = ['#estudio', '#solucoes', '#processo', '#perguntas'];
    expect(await links.evaluateAll(items => items.map(item => item.getAttribute('href'))))
      .toEqual(targets);
    await expect(links).toHaveText([/\S/, /\S/, /\S/, /\S/]);
    await expect(bar.locator('.header-actions > .header-cta')).toHaveAttribute('href', '#aplicacoes');
    const dropdown = menu.locator('nav a');
    expect(await dropdown.evaluateAll(items => items.map(item => item.getAttribute('href'))))
      .toEqual([...targets, '#aplicacoes']);
    await expect(dropdown).toHaveText([...copy.nav, copy.headerCta]);
    await expect(menu.locator('nav .header-cta')).toHaveAttribute('href', '#aplicacoes');
    await expect(menu).toHaveJSProperty('open', false);
    await expect(menu.locator('nav')).toBeHidden();
    const summary = menu.locator('summary');
    if (mobile) {
      await expect(summary).toBeVisible();
      await expect(summary).toHaveAccessibleName('Menu');
      await expect(bar.locator('.nav-shell > nav')).toBeHidden();
      await expect(bar.locator('.header-actions > .header-cta')).toBeHidden();
    } else {
      await expect(menu).toBeHidden();
      await expect(bar.locator('.nav-shell > nav a:visible')).toHaveCount(4);
      await expect(bar.locator('.header-actions > .header-cta')).toBeVisible();
    }
  }
  await expect(bar.locator('.brand')).toHaveAccessibleName(copy.home);
  await expect(bar.locator('.brand svg')).toBeVisible();
  const languages = bar.locator('.language-switch');
  await expect(languages).toHaveAccessibleName(copy.languageLabel);
  await expect(languages.locator('[aria-current=page]')).toHaveAttribute('lang', locale);
  for (const lang of locales) {
    const link = languages.locator('a[lang="' + lang + '"]');
    await expect(link).toBeVisible();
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
  await expect(h1).toBeVisible();
  await expect(page.locator('#inicio h1 > span:visible')).toHaveText([copy.hero.first, copy.hero.second]);
  await expect(page.locator('#inicio p.lead')).toHaveText(copy.hero.lead);
  await expect(page.locator('#inicio .atmosphere img')).toBeVisible();
  await expect(page.locator('img')).toHaveCount(1);
  await expect(page.locator('#inicio .atmosphere canvas[aria-hidden=true]')).toBeAttached();
  await expect(page.locator('main .atmosphere')).toHaveCount(1);
  await expect(page.locator('#inicio a.button')).toHaveAttribute('href', '#estudio');
  await expect(page.locator('#integracoes li:visible')).toHaveCount(8);
  await expect(page.locator('#estudio h2')).toBeVisible();
  await expect(page.locator('#estudio .studio-art svg').first()).toBeVisible();
  await expect(page.locator('#processo .workflow article:visible')).toHaveCount(3);
  await expect(page.locator('#solucoes .capabilities article:visible')).toHaveCount(6);
  for (const id of ['manifesto', 'engenharia', 'aplicacoes', 'governanca']) {
    await expect(page.locator('#' + id + ' h2').first()).toBeVisible();
  }
  const stories = page.locator('#aplicacoes article');
  await expect(stories).toHaveCount(3);
  for (const story of await stories.all()) {
    const illustration = story.locator('svg:visible').first();
    await expect(illustration).toBeVisible();
    expect(await illustration.evaluate(el => !!el.closest('[aria-hidden=true]'))).toBe(true);
  }
  await expect(page.locator('details')).toHaveCount(8);
  await expect(page.locator('#perguntas details')).toHaveCount(7);
  await expect(page.locator('#perguntas details:not([open]) > summary:visible')).toHaveCount(7);
  await expect(page.locator('#perguntas details p')).toHaveCount(7);
  await expect(page.locator('#encerramento h2')).toBeVisible();
  await expect(page.locator('#encerramento .signature svg').first()).toBeVisible();
  await expect(page.locator('#encerramento :is(.atmosphere, img, canvas:not([aria-hidden="true"]))')).toHaveCount(0);
  await expect(page.locator('#inicio a[href="#projeto"], #encerramento a[href="#projeto"]')).toHaveCount(2);
  await expect(page.locator('a.button')).toHaveCount(1);
  for (const cta of await page.locator('a.button, a.header-cta').all()) {
    await expect(cta).toHaveText(/\S/);
    await expect(cta).not.toContainText(/[→↗↘↓↑›»]/);
    await expect(cta.locator('svg, img')).toHaveCount(0);
  }
  await expect(page.locator('footer svg').first()).toBeVisible();
  await expect(page.locator('footer a[href^="#"]').first()).toBeVisible();
  const company = page.locator('footer .footer-company');
  await expect(company).toBeVisible();
  await expect(company).toContainText('ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA');
  await expect(company).toContainText('58.056.597/0001-76');
  await expect(page.locator('form')).toHaveCount(1);
  await expect(page.locator('#projeto form')).toHaveAttribute('action', '/api/projetos');
  await expect(page.locator('[role=button], [data-metrics-controls], a[download], a[href*="?ai="], a[href*="wa.me"]')).toHaveCount(0);
  await expect(page.locator('a[href^="mailto:"]:visible')).toHaveCount(0);
  await checkTargets(page);
  await noOverflow(page);
}

for (const locale of locales) {
  const path = routes[locale];
  const copy = content[locale];
  test.describe(locale, () => {
    for (const service of services) {
      const pair = servicePaths(service);
      const route = pair[locale];
      const detail = service[locale];
      test(route + ' matches the public service description and links to its translation', async ({ page }) => {
        const issues: string[] = [];
        page.on('pageerror', error => issues.push(error.message));
        page.on('request', request => {
          if (request.method() !== 'GET' || new URL(request.url()).pathname.startsWith('/api/')) {
            issues.push(request.method() + ' ' + request.url());
          }
        });
        await page.goto(route);
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.locator('main h1')).toHaveText(detail.h1);
        await expect(page).toHaveTitle(detail.title);
        await expect(page.locator('meta[name=description]')).toHaveAttribute('content', detail.description);
        await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', origin + route);
        for (const [key, value] of Object.entries({ title: detail.title, description: detail.description, url: origin + route })) {
          await expect(page.locator('meta[property="og:' + key + '"]')).toHaveAttribute('content', value);
        }
        for (const lang of locales) {
          await expect(page.locator('link[hreflang="' + lang + '"]')).toHaveAttribute('href', origin + pair[lang]);
          await expect(page.locator('header .language-switch a[lang="' + lang + '"]')).toHaveAttribute('href', pair[lang]);
        }
        await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', origin + pair['pt-BR']);
        const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
        expect(data['@graph']).toEqual(expect.arrayContaining([
          expect.objectContaining({ '@type': 'Service', name: detail.name, url: origin + route }),
          expect.objectContaining({ '@type': 'WebPage', url: origin + route, inLanguage: locale }),
          expect.objectContaining({ '@type': 'BreadcrumbList', itemListElement: expect.arrayContaining([
            expect.objectContaining({ '@type': 'ListItem', position: 1, item: origin + path }),
            expect.objectContaining({ '@type': 'ListItem', position: 2, item: origin + route, name: detail.name }),
          ]) }),
        ]));
        await expect(page.locator('#perguntas summary')).toHaveText(detail.faq.map(([question]) => question));
        const first = page.locator('#perguntas details').first();
        await first.locator('summary').press('Enter');
        await expect(first.locator('p')).toBeVisible();
        await expect(first.locator('p')).toHaveText(detail.faq[0][1]);
        await first.locator('summary').press('Enter');
        await expect(first.locator('p')).toBeHidden();
        await checkTargets(page);
        await noOverflow(page);
        await expect(page.locator('#projeto form')).toHaveAttribute('action', '/api/projetos');
        expect(issues).toEqual([]);
      });
    }

    test('service pages have accessible headings, links and form controls', async ({ page }) => {
      await page.goto(servicePaths(services[0])[locale]);
      await audit(page);
    });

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
      expect(JSON.parse(json!)['@graph']).toEqual(expect.arrayContaining([
        expect.objectContaining({ '@type': 'Organization', name: 'AliaCode', taxID: '58.056.597/0001-76' }),
        expect.objectContaining({ '@type': 'WebSite' }),
        expect.objectContaining({ '@type': 'WebPage', url: origin + path }),
      ]));
      const fonts = page.locator('link[rel=preload][as=font][crossorigin]');
      await expect(fonts).toHaveCount(2);
      const sources = await fonts.evaluateAll(links => links.map(link => link.getAttribute('href')));
      expect(new Set(sources).size).toBe(2);
      for (const url of sources) expect(url).toMatch(/^\/fonts\/[\w.-]+\.woff2$/);
      expect(await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].map(f => [f.family.replace(/["']/g, ''), f.status]);
      })).toEqual(expect.arrayContaining([['Inter', 'loaded'], ['Newsreader', 'loaded']]));
      await page.locator('#inicio .atmosphere img').evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        if (!image.naturalWidth) throw new Error('Undecoded image ' + image.currentSrc);
      });
      const logos = page.locator('#integracoes svg use');
      await expect(logos).toHaveCount(8);
      await expect.poll(() => logos.evaluateAll(items => items.every(item => {
        const box = (item as SVGUseElement).getBBox();
        return box.width > 0 && box.height > 0;
      }))).toBe(true);
      // A fresh navigation must use only one copy of the portrait, the
      // two compact fonts and a single SVG shared by all eight brands.
      const assets = await page.evaluate(() => performance.getEntriesByType('resource')
        .map(entry => new URL(entry.name).pathname));
      expect(assets.filter(url => url.startsWith('/frames/presence-'))).toHaveLength(1);
      expect(assets.filter(url => url.startsWith('/fonts/')).sort()).toEqual(sources.slice().sort());
      expect(assets.filter(url => url.startsWith('/integrations/'))).toHaveLength(1);
      const prefix = 'test-results/' + info.project.name + '-' + locale;
      await page.screenshot({ path: prefix + '-hero.png', animations: 'disabled' });
      await page.locator('footer').screenshot({ path: prefix + '-footer.png', animations: 'disabled' });
      expect(errors).toEqual([]);
      // Full-page screenshots can switch responsive image sources on WebKit.
      await page.screenshot({ path: prefix + '-full.png', fullPage: true, animations: 'disabled' });
    });

    test('keyboard skip link, brand and accessible reading order', async ({ page }) => {
      await page.goto(path);
      await audit(page);
      if (page.viewportSize()!.width <= 860) {
        const summary = page.locator('header .mobile-menu > summary');
        await summary.press('Enter');
        await expect(page.locator('header .mobile-menu nav')).toBeVisible();
        await audit(page);
        await summary.press('Space');
        await expect(page.locator('header .mobile-menu nav')).toBeHidden();
      }
      const skip = page.locator('.skip-link');
      await expect(skip).toHaveAttribute('href', '#conteudo');
      await expect(skip).toHaveAccessibleName(copy.skip);
      await skip.focus();
      await expect(skip).toBeInViewport();
      await skip.press('Enter');
      await expect(page.locator('main#conteudo')).toBeFocused();
      await page.locator('#inicio a.button').press('Enter');
      await expect(page).toHaveURL(path + '#estudio');
      await expect(page.locator('#estudio h2')).toBeInViewport();
      await expect(page.locator('header [aria-current=location]')).toHaveCount(2);
      for (const nav of ['.nav-shell > nav', '.mobile-menu nav']) {
        await expect(page.locator(nav + ' [aria-current=location]')).toHaveAttribute('href', '#estudio');
      }
      await page.locator('header .brand').press('Enter');
      await expect(page).toHaveURL(path + '#inicio');
      await expect(page.locator('#inicio')).toBeInViewport();
      await expect(page.locator('header [aria-current=location]')).toHaveCount(0);
    });

    test('localized 404 is accessible, excluded from indexing and links home', async ({ page }) => {
      // Astro preview only resolves the root 404 for a missing path.
      const direct = locale === 'en' && !process.env.BASE_URL;
      const response = await page.goto(direct ? '/en/404.html' : path + 'missing-route/');
      if (!direct) expect(response?.status()).toBe(404);
      await header(page, locale, true);
      await expect(page).toHaveTitle(copy.notFound.title);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
      await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
      await expect(page.locator('.not-found h1')).toHaveText(copy.notFound.heading);
      await expect(page.locator('.not-found .lead')).toHaveText(copy.notFound.description);
      await expect(page.locator('.not-found .button')).toHaveAttribute('href', path);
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
    test('discovery from a service card, language change, inquiry and return home', async ({ page }) => {
      const pair = servicePaths(services[0]);
      await page.goto('/#solucoes');
      const link = page.locator('#solucoes a[href="' + pair['pt-BR'] + '"]').first();
      await expect(link).toHaveAccessibleName(/\S/);
      await link.click();
      await expect(page).toHaveURL(pair['pt-BR']);
      await expect(page.locator('main h1')).toHaveText(services[0]['pt-BR'].h1);
      await page.locator('header .language-switch a[lang="en"]').click();
      await expect(page).toHaveURL(pair.en);
      await expect(page.locator('main h1')).toHaveText(services[0].en.h1);
      const menu = page.locator('header .mobile-menu');
      if (await menu.isVisible()) await menu.locator('summary').click();
      await page.locator('header a[href="#projeto"]:visible').click();
      await expect(page).toHaveURL(pair.en + '#projeto');
      if (await menu.locator('nav').isVisible()) await menu.locator('summary').click();
      await expect(page.locator('#projeto h2').first()).toBeInViewport();
      await page.locator('header .brand').click();
      await expect(page).toHaveURL(routes.en);
      await expect(page.locator('#inicio h1')).toBeVisible();
    });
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
