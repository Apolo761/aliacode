import { expect, test } from '@playwright/test';

// VPS: TYPOGRAPHY=1 npm run test:e2e -- tests/typography.spec.ts --project=desktop --workers=1
// Add TYPOGRAPHY_SHOTS=1 to keep the full home and error pages.
const screens = [
  [320, 640], [390, 844], [768, 1024], [921, 720], [1366, 768], [1920, 1080],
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
  const excluded = 'svg, script, style, .sr-only, .skip-link:not(:focus), [hidden]';
  const control = 'a[href]';
  function intersects(a: DOMRect, b: DOMRect) {
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const em = Math.min(a.height, b.height);
    return x > Math.max(2, .1 * em) && y > .35 * em;
  }

  // The big headline is vector artwork. Its hidden accessible name has no
  // text rectangles to measure, so check the glyphs and the visible SVG.
  for (const title of document.querySelectorAll<SVGSVGElement>('h1 svg.lettering')) {
    const view = title.viewBox.baseVal;
    const ink = title.getBBox();
    const rect = title.getBoundingClientRect();
    if (!rect.width || !rect.height || !ink.width) issues.add('empty headline');
    if (ink.x < view.x - .1 || ink.y < view.y - .1
      || ink.x + ink.width > view.x + view.width + .1
      || ink.y + ink.height > view.y + view.height + .1) issues.add('glyphs outside headline viewBox');
    if (rect.left < -2 || rect.right > viewport + 2) issues.add('headline outside viewport');
    const hero = title.closest('#inicio')!.getBoundingClientRect();
    if (rect.top < hero.top - 2 || rect.bottom > hero.bottom + 2) issues.add('clipped headline');
    lines.push({ rect, label: 'headline artwork' });
  }

  const root = document.body;
  // Ignore full-bleed background photography. Portraits, illustrations and
  // navigation links occupy their own space alongside the text.
  const obstacleSelector = 'a[href], picture.studio-shot, canvas.engraving, #voz img, #demanda img';
  const obstacles = [...root.querySelectorAll<HTMLElement>(obstacleSelector)]
    .filter(el => {
      if (el.closest(excluded) || !el.clientWidth || getComputedStyle(el).visibility !== 'visible') return false;
      if (el.localName !== 'img') return true;
      const frame = el.closest('picture') ?? el;
      const css = getComputedStyle(frame);
      return css.position !== 'absolute' && css.zIndex !== '-1';
    })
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
    const heading = parent.closest('h1, h2, h3, h4, dt');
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
              const common = ['header .brand', 'header a[lang="pt-BR"]', 'header a[lang="en"]', 'main h1'];
              const sections = route === 'home'
                ? ['#inicio .lettering', '#inicio .avenue img', '#inicio .lead', '#aplicacoes h2',
                  '#logistica h2', '#logistica img', '#voz h2', '#voz img', '#demanda h2', '#demanda img',
                  '#estudio picture.studio-shot img', '#estudio h2', '#metodo', '#perguntas',
                  '.closing .credit', 'footer .footer-company']
                : ['.not-found .lead', '.not-found a'];
              for (const selector of [...common, ...sections]) {
                await expect(page.locator(selector), name + ' ' + selector).toBeVisible();
              }
              if (route === 'home') {
                await expect(page.locator('#aplicacoes figure:visible')).toHaveCount(3);
                await expect(page.locator('#aplicacoes h3:visible')).toHaveCount(3);
                await expect(page.locator('#metodo ol > li:visible')).toHaveCount(3);
                const questions = await page.locator('#perguntas dt').count();
                expect(questions).toBeGreaterThanOrEqual(6);
                await expect(page.locator('#perguntas dt:visible + dd:visible')).toHaveCount(questions);
              }
              for (const issue of await page.evaluate(inspect)) failures.add(name + ' ' + issue);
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
