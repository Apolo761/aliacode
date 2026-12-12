import { expect, test } from '@playwright/test';

// VPS: TYPOGRAPHY=1 npm run test:e2e -- tests/typography.spec.ts --project=desktop --workers=1
// Add TYPOGRAPHY_SHOTS=1 to keep one full-page image per size and route.
const screens = [
  [320, 640], [390, 844], [768, 1024], [921, 720], [1366, 768], [1920, 1080],
] as const;

// Inspect rendered line fragments, not bounding boxes of whole paragraphs.
// Multiple lines, nested emphasis, and intentional negative tracking are legal.
async function inspect(scope: string) {
  await document.fonts.ready;
  const issues = new Set<string>();
  const viewport = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > viewport + 1) issues.add('horizontal page overflow');

  const range = document.createRange();
  const lines: { rect: DOMRect; label: string }[] = [];
  const context = document.createElement('canvas').getContext('2d')!;
  const elements = document.querySelectorAll<HTMLElement>(scope);
  for (const root of elements) {
    // Native input and select values are not text nodes in the rendered DOM.
    for (const field of root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input[type=number], select')) {
      if (!field.clientWidth) continue;
      const css = getComputedStyle(field);
      const value = field instanceof HTMLSelectElement ? field.selectedOptions[0]?.text : field.value;
      if (!value) continue;
      const text = css.textTransform === 'uppercase' ? value.toUpperCase() : value;
      context.font = [css.fontStyle, css.fontWeight, css.fontSize, css.fontFamily].join(' ');
      const size = context.measureText(text).width + (parseFloat(css.letterSpacing) || 0) * (text.length - 1);
      const available = field.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      if (size > available + 3) issues.add('control too narrow: ' + text + ' (' + Math.ceil(size - available) + 'px)');
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement!;
      const value = node.textContent!;
      if (!value.trim() || parent.closest('svg, script, style, option, .sr-only, .skip-link:not(:focus), [hidden]')) continue;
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
  }

  // Line boxes include ascender/descender space. Only fail on substantial
  // intersections, and compare nearby lines rather than every pair on the page.
  lines.sort((a, b) => a.rect.top - b.rect.top);
  for (let i = 0; i < lines.length; i++) {
    const a = lines[i].rect;
    for (let j = i + 1; j < lines.length && lines[j].rect.top < a.bottom; j++) {
      const b = lines[j].rect;
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - b.top;
      const em = Math.min(a.height, b.height);
      if (x > Math.max(2, .1 * em) && y > .35 * em) {
        issues.add('overlap: ' + lines[i].label + ' / ' + lines[j].label);
      }
    }
  }
  if (!lines.length) issues.add('no visible text in ' + scope);
  return [...issues];
}

test.use({ reducedMotion: 'reduce' });
if (process.env.TYPOGRAPHY === '1') {
  test('readable copy across breakpoints, locales and workflow states', async ({ page }, info) => {
    test.slow();
    const failures = new Set<string>();
    for (const [lang, path] of [['pt-BR', '/'], ['en', '/en/']] as const) {
      for (const missing of [false, true]) {
        // Astro preview lacks nearest-directory 404 routing. Inspect the English
        // build directly there; the Pages preview also exercises its missing URL.
        const url = missing && lang === 'en' && !process.env.BASE_URL
          ? '/en/404.html' : path + (missing ? 'typography-missing/' : '');
        await page.goto(url);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator(missing ? '.not-found h1' : '.live-workflow')).toBeVisible();
        for (const [width, height] of screens) {
          await page.setViewportSize({ width, height });
          const name = [lang, missing ? '404' : 'home', width].join('-');
          const check = async (scope = 'body') => {
            for (const issue of await page.evaluate(inspect, scope)) failures.add(name + ' ' + issue);
          };
          await page.evaluate(() => {
            window.scrollTo(0, 0);
            document.querySelectorAll<HTMLDetailsElement>('main details').forEach(el => { el.open = true; });
          });
          await check();
          if (process.env.TYPOGRAPHY_SHOTS === '1') {
            await page.screenshot({ path: info.outputPath(name + '.png'), fullPage: true, animations: 'disabled' });
          }
          if (missing) continue;

          const menu = page.locator('.mobile-nav');
          if (await menu.isVisible()) {
            await menu.evaluate(el => { (el as HTMLDetailsElement).open = true; });
            await check('header'); // The menu deliberately covers the page below.
            await menu.evaluate(el => { (el as HTMLDetailsElement).open = false; });
          }
          // Avoid scrolling sticky UI over text during geometric measurements.
          for (const scenario of await page.locator('[data-scenario]').all()) {
            await scenario.evaluate(el => (el as HTMLButtonElement).click());
            await check('.hero, .workflow');
            await page.locator('[data-branch]').evaluate(el => (el as HTMLButtonElement).click());
            await check('.workflow');
          }
          const stress = async (values: string[]) => {
            await page.locator('.calculator input[type=number]').evaluateAll((controls, data) => {
              controls.forEach((control, i) => {
                (control as HTMLInputElement).value = data[i];
                control.dispatchEvent(new Event('input', { bubbles: true }));
              });
            }, values);
            await check('.calculator');
          };
          await stress(['9999', '119', '99']);
          await stress(['', '', '']);
          await page.locator('[data-reset]').evaluate(el => (el as HTMLButtonElement).click());
          // Restore the original hero description and scenario before resizing.
          await page.goto(path);
          await expect(page.locator('.live-workflow')).toBeVisible();
        }
      }
    }
    expect([...failures]).toEqual([]);
  });
}
