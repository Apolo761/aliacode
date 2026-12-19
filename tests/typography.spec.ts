import { expect, test } from '@playwright/test';

// VPS: TYPOGRAPHY=1 npm run test:e2e -- tests/typography.spec.ts --project=desktop --workers=1
// Add TYPOGRAPHY_SHOTS=1 to keep the full home and error pages.
const screens = [
  [320, 640], [390, 844], [768, 1024], [860, 720], [861, 720], [921, 720], [1366, 768], [1920, 1080],
] as const;
// 1366 × 768 physical pixels at 200% browser zoom. CSS media queries must
// reflow at 683 CSS pixels, which a transform on the page would bypass.
const profiles = [
  { name: 'layout', dpr: 1, screens },
  { name: 'zoom-200', dpr: 2, screens: [[683, 384]] },
] as const;

// Inspect rendered line fragments, not bounding boxes of whole paragraphs.
// Multiple lines, nested emphasis, and intentional negative tracking are legal.
async function inspect() {
  window.scrollTo({ top: 0, behavior: 'instant' });
  await document.fonts.ready;
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  const issues = new Set<string>();
  const viewport = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > viewport + 1) issues.add('horizontal page overflow');

  const range = document.createRange();
  const lines: { rect: DOMRect; label: string }[] = [];
  const excluded = 'svg, script, style, .sr-only, .skip-link:not(:focus), [hidden], details:not([open]) > :not(summary)';
  const control = 'a[href], summary, button';
  function intersects(a: DOMRect, b: DOMRect) {
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const em = Math.min(a.height, b.height);
    return x > Math.max(2, .1 * em) && y > .35 * em;
  }

  // Both headline lines are ordinary text. The atmospheric image and ASCII
  // canvas are intentionally behind them. The studio artwork needs its own space.
  // The open dropdown intentionally overlays the hero. Inspect its header
  // separately, keeping all page checks for the closed state.
  const root = document.querySelector('header .mobile-menu[open]')?.closest('header') ?? document.body;
  const obstacles = [...root.querySelectorAll<HTMLElement>(control + ', .studio-art')]
    .filter(el => !el.closest(excluded) && el.clientWidth && getComputedStyle(el).visibility === 'visible')
    .map(el => ({ el, rect: el.getBoundingClientRect() }));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement!;
    const value = node.textContent!;
    if (!value.trim() || parent.closest(excluded)) continue;
    range.setStart(node, value.length - value.trimStart().length);
    range.setEnd(node, value.trimEnd().length);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
    if (!rects.length || getComputedStyle(parent).visibility !== 'visible') continue;
    const label = (parent.id ? '#' + parent.id : parent.localName) + ' “' + value.trim().slice(0, 48) + '”';
    const lineHeight = rects[0].height;
    for (const rect of rects) {
      lines.push({ rect, label });
      if (rect.left < -2 || rect.right > viewport + 2) issues.add('outside viewport: ' + label);
    }
    const heading = parent.closest('h1, h2, h3, h4, summary');
    if (heading) {
      for (const { el, rect } of obstacles) {
        if (el.contains(heading) || heading.contains(el)) continue;
        if (rects.some(r => intersects(r, rect))) issues.add('heading overlaps ' + (el.id || el.localName) + ': ' + label);
      }
    }
    const action = parent.closest<HTMLElement>(control);
    if (action && getComputedStyle(action).display !== 'contents') {
      const boxes = [...action.getClientRects()];
      const slack = Math.max(2, lineHeight * .18);
      if (rects.some(r => !boxes.some(box => r.left >= box.left - 2 && r.right <= box.right + 2
        && r.top >= box.top - slack && r.bottom <= box.bottom + slack))) {
        issues.add('text outside ' + action.localName + ': ' + label);
      }
      for (const icon of action.querySelectorAll('svg, img')) {
        const box = icon.getBoundingClientRect();
        if (box.width <= 50 && box.height <= 50 && rects.some(r => intersects(r, box))) {
          issues.add('text overlaps icon: ' + label);
        }
      }
    }

    // A grid can fit the viewport while an inner card clips some of its text.
    for (let el: HTMLElement | null = parent; el && el !== document.body; el = el.parentElement) {
      const css = getComputedStyle(el);
      const clipX = ['hidden', 'clip'].includes(css.overflowX);
      const clipY = ['hidden', 'clip'].includes(css.overflowY);
      if (!clipX && !clipY) continue;
      const box = el.getBoundingClientRect();
      const slack = Math.max(2, lineHeight * .12);
      if (clipX && rects.some(r => r.left < box.left - 2 || r.right > box.right + 2)) issues.add('clipped horizontally: ' + label);
      if (clipY && rects.some(r => r.top < box.top - slack || r.bottom > box.bottom + slack)) issues.add('clipped vertically: ' + label);
    }

    if (rects.length < 2) continue;
    for (const token of value.matchAll(/[\p{L}\p{M}\p{N}]{2,}/gu)) {
      range.setStart(node, token.index!);
      range.setEnd(node, token.index! + token[0].length);
      const pieces = [...range.getClientRects()].filter(rect => rect.width > 0);
      if (pieces.some(r => r.top > pieces[0].top + lineHeight / 2)) {
        issues.add('word broken across lines: ' + token[0] + ' in ' + label);
      }
    }
  }

  // Line boxes include ascender/descender space. Only fail on substantial
  // intersections, and compare nearby lines rather than every pair on the page.
  lines.sort((a, b) => a.rect.top - b.rect.top);
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i].rect;
    for (let j = i + 1; j < lines.length && lines[j].rect.top < a.bottom; j++) {
      const b = lines[j].rect;
      if (intersects(a, b)) {
        issues.add('overlap: ' + lines[i].label + ' / ' + lines[j].label);
      }
    }
  }
  if (!lines.length) issues.add('no visible text');
  return [...issues];
}

if (process.env.TYPOGRAPHY === '1') {
  for (const profile of profiles) {
    test.describe(profile.name, () => {
      test.use({ reducedMotion: 'reduce', deviceScaleFactor: profile.dpr });
      for (const [lang, path] of [['pt-BR', '/'], ['en', '/en/']] as const) {
        test(lang + ' editorial page and localized 404', async ({ page }, info) => {
          test.slow();
          const failures = new Set<string>();
          const missing = lang === 'en' && !process.env.BASE_URL ? '/en/404.html' : path + 'typography-missing/';
          for (const [route, url] of [['home', path], ['404', missing]]) {
            await page.goto(url);
            await expect(page.locator('html')).toHaveAttribute('lang', lang);
            for (const [width, height] of profile.screens) {
              await page.setViewportSize({ width, height });
              const name = [lang, profile.name, route, width].join('-');
              const mobile = width <= 860;
              const common = ['header .brand', 'header a[lang="pt-BR"]', 'header a[lang="en"]', 'main h1'];
              const sections = route === 'home'
                ? [mobile ? 'header .mobile-menu > summary' : 'header .header-actions > .header-cta',
                  '#inicio .atmosphere img', '#inicio p.lead', '#inicio a.button[href="#estudio"]',
                  '#manifesto h2', '#estudio h2', '#estudio .studio-art', '#solucoes .capabilities',
                  '#engenharia h2', '#aplicacoes h2', '#processo .workflow', '#governanca h2',
                  '#perguntas h2', '#encerramento h2', '#encerramento .signature',
                  '#inicio a[href="#projeto"]', '#encerramento a[href="#projeto"]',
                  '#projeto h2', '#projeto form', 'footer .footer-company']
                : ['.not-found .lead', '.not-found a.button'];
              for (const selector of [...common, ...sections]) {
                await expect(page.locator(selector), name + ' ' + selector).toBeVisible();
              }
              if (route === 'home') {
                await expect(page.locator('header.site-header a:visible')).toHaveCount(mobile ? 3 : 8);
                await expect(page.locator('#inicio h1 > span:visible')).toHaveCount(2);
                await expect(page.locator('#integracoes li:visible')).toHaveCount(8);
                await expect(page.locator('#processo .workflow article:visible')).toHaveCount(3);
                await expect(page.locator('#solucoes .capabilities article:visible')).toHaveCount(6);
                await expect(page.locator('#aplicacoes article:has(svg:visible)')).toHaveCount(3);
                await expect(page.locator('#perguntas details > summary:visible')).toHaveCount(7);
              }
              for (const issue of await page.evaluate(inspect)) failures.add(name + ' ' + issue);
              if (route === 'home') {
                if (mobile) {
                  const summary = page.locator('header .mobile-menu > summary');
                  await summary.click();
                  await expect(page.locator('header .mobile-menu nav a:visible')).toHaveCount(5);
                  await expect(page.locator('header .mobile-menu a.header-cta')).toBeVisible();
                  await expect(page.locator('header.site-header a:visible')).toHaveCount(8);
                  for (const issue of await page.evaluate(inspect)) failures.add(name + ' menu ' + issue);
                  await summary.click();
                  await expect(page.locator('header .mobile-menu nav')).toBeHidden();
                }
                const first = page.locator('#perguntas details').first();
                await first.evaluate((entry: HTMLDetailsElement) => { entry.open = true; });
                await expect(first.locator('p')).toBeVisible();
                for (const issue of await page.evaluate(inspect)) failures.add(name + ' FAQ ' + issue);
                await first.evaluate((entry: HTMLDetailsElement) => { entry.open = false; });
              }
              if (process.env.TYPOGRAPHY_SHOTS === '1') {
                await page.screenshot({ path: info.outputPath(name + '.png'), animations: 'disabled', fullPage: true });
              }
            }
          }
          expect([...failures]).toEqual([]);
        });
      }
    });
  }
}
