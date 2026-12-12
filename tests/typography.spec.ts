import { expect, test } from '@playwright/test';

// VPS: TYPOGRAPHY=1 npm run test:e2e -- tests/typography.spec.ts --project=desktop --workers=1
// Add TYPOGRAPHY_SHOTS=1 to keep full pages plus the seven open project panels.
const screens = [
  [320, 640], [390, 844], [768, 1024], [921, 720], [1366, 768], [1920, 1080],
] as const;
const projects = ['sales', 'support', 'documents', 'knowledge', 'forecast', 'scheduling', 'vision'] as const;
// 1366 × 768 physical pixels at 200% browser zoom. CSS media queries must
// reflow at 683 CSS pixels, which a transform on the page would bypass.
const profiles = [
  { name: 'layout', dpr: 1, screens },
  { name: 'zoom-200', dpr: 2, screens: [[683, 384]] },
] as const;

// Inspect rendered line fragments, not bounding boxes of whole paragraphs.
// Multiple lines, nested emphasis, and intentional negative tracking are legal.
async function inspect(scope: string) {
  window.scrollTo({ top: 0, behavior: 'instant' });
  await document.fonts.ready;
  await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  const issues = new Set<string>();
  const viewport = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > viewport + 1) issues.add('horizontal page overflow');

  const range = document.createRange();
  const lines: { rect: DOMRect; label: string }[] = [];
  // Range.getClientRects() can lay out the hidden contents of a closed native
  // disclosure. Check its summary while closed and its children when expanded.
  const excluded = 'svg, script, style, option, .sr-only, .skip-link:not(:focus), [hidden], details:not([open]) > :not(summary)';
  const control = 'a[href], button, summary, [role=button]';
  function intersects(a: DOMRect, b: DOMRect) {
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const em = Math.min(a.height, b.height);
    return x > Math.max(2, .1 * em) && y > .35 * em;
  }
  const elements = document.querySelectorAll<HTMLElement>(scope);
  for (const root of elements) {
    const challenge = root.querySelector<HTMLTextAreaElement>('#challenge');
    if (challenge?.clientWidth && challenge instanceof HTMLTextAreaElement) {
      if (challenge.scrollWidth > challenge.clientWidth + 2) issues.add('horizontal overflow in #challenge');
      if (['clip', 'hidden'].includes(getComputedStyle(challenge).overflowY)
        && challenge.scrollHeight > challenge.clientHeight + 2) issues.add('clipped lines in #challenge');
    }
    // Include controls without text and media in normal flow. Background art
    // and the text's own interactive ancestor may intentionally share an area.
    const obstacles = [...root.querySelectorAll<HTMLElement>(control + ', textarea, input, select, img, video')]
      .filter(el => !el.closest(excluded + ', [aria-hidden=true]') && el.clientWidth
        && getComputedStyle(el).visibility === 'visible'
        && !(el.matches('img, video') && getComputedStyle(el).position === 'absolute'))
      .map(el => ({ el, rect: el.getBoundingClientRect() }));
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement!;
      const value = node.textContent!;
      if (!value.trim() || parent.closest(excluded + ', textarea')) continue;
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
      const heading = parent.closest('h1, h2, h3, h4');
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
  if (!lines.length) issues.add('no visible text in ' + scope);
  return [...issues];
}

if (process.env.TYPOGRAPHY === '1') {
  for (const profile of profiles) {
    test.describe(profile.name, () => {
      test.use({ reducedMotion: 'reduce', deviceScaleFactor: profile.dpr });
      for (const [lang, path] of [['pt-BR', '/'], ['en', '/en/']] as const) {
        test(lang + ' home, navigation, FAQ, AI projects and 404', async ({ page }, info) => {
          test.slow();
          const failures = new Set<string>();
          const titles = new Set<string>();
          for (const route of ['home', '404', ...projects] as const) {
            const home = route === 'home';
            const missing = route === '404';
            const project = !home && !missing;
            // Astro preview does not resolve nearest-directory 404s. On Pages,
            // use a genuine missing URL in each language.
            let url: string = path;
            if (missing) url = lang === 'en' && !process.env.BASE_URL ? '/en/404.html' : path + 'typography-missing/';
            if (project) url = path + '?ai=' + route + '#projeto';
            await page.goto(url, { waitUntil: 'domcontentloaded' });
            await expect(page.locator('html')).toHaveAttribute('lang', lang);
            await expect(page.locator(missing ? 'main h1' : 'header[data-ready]')).toBeVisible();

            if (home) {
              for (const section of ['#inicio h1 span', '#aplicacoes', '#laboratorio', '#estudio', '#perguntas', '.faq details']) {
                await expect(page.locator(section).first()).toBeVisible();
              }
              const field = page.locator('#challenge');
              await expect(field).toBeVisible();
              const sample = lang === 'pt-BR' ? 'Conferir documentos e pedidos. ' : 'Match invoices to purchase orders. ';
              await field.fill(sample.repeat(10).slice(0, 280));
              await field.blur();
              await page.locator('.faq details').evaluateAll(els => {
                for (const el of els) (el as HTMLDetailsElement).open = true;
              });
            }
            if (project) {
              await page.locator('#projeto details, .faq details').evaluateAll(items => {
                for (const item of items) (item as HTMLDetailsElement).open = true;
              });
              const title = page.locator('#projeto h2[data-project-title]');
              await expect(title).toBeVisible();
              await expect(title).toHaveText(/\S/);
              titles.add((await title.innerText()).trim());
            }

            for (const [width, height] of profile.screens) {
              await page.setViewportSize({ width, height });
              const name = [lang, profile.name, route, width].join('-');
              const check = async (scope: string) => {
                for (const issue of await page.evaluate(inspect, scope)) failures.add(name + ' ' + issue);
              };
              if (!project) {
                for (const code of ['pt-BR', 'en']) {
                  await expect(page.locator('header a[lang="' + code + '"]')).toBeVisible();
                }
              }
              // Include adjacent sections for the first open project, then
              // measure only the changing panel for the remaining six routes.
              await check(!project || route === 'sales' ? 'body' : '#projeto');
              if (process.env.TYPOGRAPHY_SHOTS === '1') {
                const options = { path: info.outputPath(name + '.png'), animations: 'disabled' as const };
                if (project) await page.locator('#projeto').screenshot(options);
                else await page.screenshot({ ...options, fullPage: true });
              }
              if (!home) continue;

              const menu = page.locator('.mobile-nav');
              if (await menu.isVisible()) {
                await menu.locator('summary').click();
                await expect(menu.locator('nav a').first()).toBeVisible();
                await check('header'); // The open menu deliberately covers page content.
                await menu.locator('summary').click();
              } else {
                await expect(page.locator('header nav:visible a').first()).toBeVisible();
              }
            }
          }
          expect(titles.size, 'each AI project has its own title').toBe(projects.length);
          expect([...failures]).toEqual([]);
        });
      }
    });
  }
}
