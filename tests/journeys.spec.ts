import { test, expect, type Page } from '@playwright/test';

async function checkSections(page: Page) {
  // Keep project controls confined to the inquiry section.
  await expect(page.locator(':is(button, form, input, select, textarea):not(#projeto *)')).toHaveCount(0);
  await expect(page.locator('dialog, [role=button], [role=tab], [role=switch]')).toHaveCount(0);
  await expect(page.locator('.workflow a, .console-frame, #sistema')).toHaveCount(0);
  await expect(page.locator('#solucoes .capabilities article:has(a[href^="/"])')).toHaveCount(5);
  await expect(page.locator('main')).not.toContainText(/free trial|teste gr[áa]tis|assine agora|per month per user/i);
  expect(await page.locator('main > section').evaluateAll(sections => sections.map(section => section.id))).toEqual([
    'inicio', 'integracoes', 'manifesto', 'estudio', 'solucoes', 'engenharia', 'aplicacoes',
    'processo', 'governanca', 'perguntas', 'encerramento', 'projeto',
  ]);
  const readingOrder = page.locator('main h1, main h2, .studio-art svg, .capabilities, #aplicacoes article, .workflow, #encerramento .signature svg');
  for (const block of await readingOrder.all()) {
    await block.scrollIntoViewIfNeeded();
    await expect(block).toBeInViewport();
  }
  await expect(page.locator('main img')).toHaveCount(1);
  await expect(page.locator('#estudio .studio-art svg').first()).toBeVisible();
  await expect(page.locator('#aplicacoes article:has(svg:visible)')).toHaveCount(3);
  const examples = page.locator('#processo .workflow article, #solucoes .capabilities article, #aplicacoes article');
  await expect(examples).toHaveCount(12);
  for (const example of await examples.all()) {
    await expect(example).toBeVisible();
    await expect(example).toHaveText(/\S/);
  }
  const questions = page.locator('#perguntas details:not([open]) > summary:visible');
  await expect(questions).toHaveCount(7);
  expect(new Set(await questions.allInnerTexts()).size).toBe(7);
  await expect(page.locator('#encerramento h2')).toHaveText(/\S/);
  await expect(page.locator('#encerramento :is(.atmosphere, img, canvas:not([aria-hidden="true"]))')).toHaveCount(0);
  await expect(page.locator('#encerramento a[href="#projeto"]')).toBeVisible();
  await expect(page.locator('#encerramento .signature svg').first()).toBeVisible();
  const company = page.locator('footer .footer-company');
  await company.scrollIntoViewIfNeeded();
  await expect(company).toBeInViewport();
}

test('the entire page reads on scroll without a click or an inference runtime', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(page.locator('#inicio .atmosphere canvas')).toHaveAttribute('aria-hidden', 'true');
  await page.mouse.move(150, 170);
  await page.mouse.move(280, 300);
  await checkSections(page);
  expect(requests.filter(url => /\.wasm$|\.tflite$|vision_bundle|\/api\/|intent\.|brief\./.test(url))).toEqual([]);
  expect(errors).toEqual([]);
});

test('the code transition moves between the logos and manifesto and rests offscreen or with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const center = (selector: string) => page.locator(selector).evaluate(el =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await center('#integracoes');
  const transition = page.locator('#integracoes canvas.code-art');
  await expect(transition).toHaveAttribute('aria-hidden', 'true');
  await expect(transition).toHaveCSS('pointer-events', 'none');
  await expect(transition).toHaveClass(/\bin-frame\b/);
  await expect(transition).toHaveCSS('opacity', '1');
  await expect.poll(() => transition.evaluate(canvas => {
    const box = canvas.getBoundingClientRect();
    const seam = document.querySelector('#manifesto')!.getBoundingClientRect().top;
    return {
      fullWidth: Math.abs(box.left) <= 1 && Math.abs(box.right - document.documentElement.clientWidth) <= 1,
      crossesSeam: box.top < seam && box.bottom > seam,
      belowLogos: [...document.querySelectorAll('#integracoes li')].every(li => li.getBoundingClientRect().bottom <= box.top),
      aboveText: [...document.querySelectorAll('#manifesto p, #manifesto h2')].every(el => el.getBoundingClientRect().top >= box.bottom),
    };
  })).toEqual({ fullWidth: true, crossesSeam: true, belowLogos: true, aboveText: true });

  const colors = await transition.evaluate((canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const row = (y: number) => ctx.getImageData(0, y, canvas.width, 1).data;
    const solid = (y: number, rgba: number[]) => row(y).every((channel, i) => channel === rgba[i % 4]);
    const middle = row(Math.floor(canvas.height / 2)).filter((_, i) => i % 4 === 0);
    // Require intermediate tones across the width, even behind the glyphs.
    // A hard split also has the right endpoints and high contrast.
    const sample = document.createElement('canvas').getContext('2d')!;
    sample.canvas.width = 48;
    sample.canvas.height = 40;
    sample.drawImage(canvas, 0, 0, 48, 40);
    const pixels = sample.getImageData(0, 0, 48, 40).data;
    let blendedColumns = 0;
    for (let x = 0; x < 48; x++) {
      let midtones = 0;
      for (let y = 0; y < 40; y++) {
        const light = pixels[4 * (y * 48 + x)];
        if (light > 42 && light < 196) midtones++;
      }
      if (midtones >= 4) blendedColumns++;
    }
    return {
      black: solid(0, [5, 5, 5, 255]),
      white: solid(canvas.height - 1, [233, 233, 231, 255]),
      contrast: Math.max(...middle) - Math.min(...middle),
      blendedColumns,
    };
  });
  expect(colors.black).toBe(true);
  expect(colors.white).toBe(true);
  expect(colors.contrast).toBeGreaterThan(16);
  expect(colors.blendedColumns).toBeGreaterThanOrEqual(43);

  // Compare tiny copies inside the browser, without exporting full frames.
  const sample = await transition.evaluateHandle((canvas: HTMLCanvasElement) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    ctx.canvas.width = 128;
    ctx.canvas.height = 40;
    let last: Uint8ClampedArray | undefined;
    return () => {
      ctx.fillRect(0, 0, 128, 40);
      ctx.drawImage(canvas, 0, 0, 128, 40);
      const pixels = ctx.getImageData(0, 0, 128, 40).data;
      const before = last;
      last = pixels;
      if (!before) return 0;
      let changed = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (Math.abs(pixels[i] - before[i]) > 8) changed++;
      }
      return changed;
    };
  });
  const changes = () => sample.evaluate(read => read());
  for (let i = 0; i < 2; i++) await expect.poll(changes).toBeGreaterThan(32);

  await center('#processo');
  await expect(transition).not.toHaveClass(/\bin-frame\b/);
  await changes();
  await page.evaluate(async () => {
    for (let i = 0; i < 12; i++) await new Promise<number>(resolve => requestAnimationFrame(resolve));
  });
  expect(await changes()).toBe(0);
  await center('#integracoes');
  await expect(transition).toHaveClass(/\bin-frame\b/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(transition).toBeHidden();
  await expect(transition).not.toHaveClass(/\bin-frame\b/);
});

test('the map marker moves continuously at 120 Hz during a change in scroll direction', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Keep the browser's scheduling, but make timestamps independent of CI speed.
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    let previous = -1, time = 0;
    window.requestAnimationFrame = callback => request(stamp => {
      if (stamp !== previous) time += 1000 / 120;
      previous = stamp;
      callback(time);
    });
  });
  await page.goto('/');
  await page.locator('#aplicacoes article').last().locator('.illustration').evaluate(el =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const distances = await page.locator('canvas.map.in-frame.painted').evaluate(async (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext('2d')!;
    const arc = ctx.arc;
    const positions: number[] = [];
    // The marker and both of its halos share the same x coordinate.
    let x = 0;
    ctx.arc = (...args) => {
      x = args[0];
      arc.apply(ctx, args);
    };
    try {
      for (let i = 0; i < 14; i++) {
        if (i === 4 || i === 9) scrollBy({ top: i === 4 ? 55 : -55, behavior: 'instant' });
        await new Promise<number>(resolve => requestAnimationFrame(resolve));
        positions.push(x);
      }
    } finally {
      ctx.arc = arc;
    }
    return positions.slice(1).map((value, i) => value - positions[i]);
  });
  expect(Math.min(...distances)).toBeGreaterThan(0);
  expect(Math.max(...distances)).toBeLessThan(Math.min(...distances) * 1.1);
});

test('scroll reveals the studio, solutions and process illustrations only once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const starts = await page.evaluateHandle(() => {
    const animations: string[] = [];
    document.addEventListener('animationstart', event => {
      const element = event.target as Element;
      if (element.matches('.studio-art, #voz .playhead, .workflow article:first-child path')) {
        animations.push(element.closest('section')!.id);
      }
    });
    return animations;
  });

  for (const selector of ['.studio-art', '#voz', '.workflow article:first-child']) {
    const element = page.locator(selector);
    const id = await element.evaluate(el => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      return el.closest('section')!.id;
    });
    await expect.poll(() => starts.jsonValue()).toContain(id);
  }
  await page.evaluate(() => document.querySelector('.studio-art')!.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.studio-art')).toBeInViewport();
  expect(await starts.evaluate(events => events.filter(id => id === 'estudio').length)).toBe(1);
});

test('blurred header keeps the mobile trigger or centred desktop navigation in view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#estudio');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const header = page.locator('header.site-header');
  await expect(header).toBeInViewport();
  const mobile = page.viewportSize()!.width <= 860;
  const links = header.locator('a:visible');
  await expect(links).toHaveCount(mobile ? 3 : 8);
  for (const link of await links.all()) await expect(link).toBeInViewport();
  await expect.poll(() => header.evaluate(bar =>
    [bar, ...bar.querySelectorAll('*')].some(el => [null, '::before', '::after'].some(pseudo => {
      const style = getComputedStyle(el, pseudo);
      const filter = style.getPropertyValue('backdrop-filter') || style.getPropertyValue('-webkit-backdrop-filter');
      return /blur\([1-9]/.test(filter);
    })))).toBe(true);
  if (mobile) {
    const summary = header.locator('.mobile-menu > summary');
    await expect(summary).toBeInViewport();
    await summary.click();
    await expect(links).toHaveCount(8);
    for (const link of await links.all()) await expect(link).toBeInViewport();
    await summary.click();
    await expect(links).toHaveCount(3);
    return;
  }
  const spacing = await header.locator('.nav-shell > nav a').evaluateAll(links => {
    const boxes = links.map(link => link.getBoundingClientRect());
    return boxes.slice(1).map((box, index) => box.left - boxes[index].right);
  });
  expect(Math.min(...spacing)).toBeGreaterThanOrEqual(10);
  if ((page.viewportSize()?.width ?? 0) < 1024) return;
  const geometry = await header.evaluate(bar => {
    const box = (selector: string) => bar.querySelector(selector)!.getBoundingClientRect();
    const brand = box('a.brand');
    const nav = box('.nav-shell > nav');
    const actions = [box('.header-actions > .header-cta'), box('.language-switch')];
    const middle = (rect: DOMRect) => rect.y + rect.height / 2;
    return {
      brandLeft: brand.right <= nav.left + 1,
      actionsRight: actions.every(rect => rect.left >= nav.right - 1),
      centred: Math.abs(nav.left + nav.width / 2 - document.documentElement.clientWidth / 2)
        <= document.documentElement.clientWidth * .05,
      aligned: [brand, ...actions].every(rect => Math.abs(middle(rect) - middle(nav)) < 4),
    };
  });
  expect(geometry).toEqual({ brandLeft: true, actionsRight: true, centred: true, aligned: true });
});

test('mobile menu dismisses on Escape, outside interaction and desktop resize', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 860, height: 800 });
  await page.goto('/');
  const menu = page.locator('header details.mobile-menu');
  const summary = menu.locator('summary');
  const links = menu.locator('nav a:visible');
  await expect(summary).toBeVisible();
  await summary.press('Enter');
  await expect(links).toHaveCount(5);
  await links.first().focus();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveJSProperty('open', false);
  await expect(summary).toBeFocused();

  await summary.click();
  await expect(links).toHaveCount(5);
  if (info.project.use.hasTouch) await page.touchscreen.tap(12, 780);
  else await page.mouse.click(12, 780);
  await expect(menu).toHaveJSProperty('open', false);
  await expect(page).toHaveURL('/');

  await summary.click();
  await expect(links).toHaveCount(5);
  await page.setViewportSize({ width: 861, height: 800 });
  await expect(menu).toBeHidden();
  await expect(menu).toHaveJSProperty('open', false);
  await expect(page.locator('header a:visible')).toHaveCount(8);
  await page.setViewportSize({ width: 860, height: 800 });
  await expect(summary).toBeVisible();
  await expect(page.locator('header a:visible')).toHaveCount(3);
});

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? 'enhanced navigation' : 'native navigation', () => {
    test.use({ javaScriptEnabled, reducedMotion: 'reduce' });

    test('links reveal the destination heading below the header with reduced motion', async ({ page }) => {
      await page.goto('/en/');
      await expect(page.locator('html')).not.toHaveCSS('scroll-behavior', 'smooth');
      const mobile = page.viewportSize()!.width <= 860;
      const menu = page.locator('header details.mobile-menu');
      const summary = menu.locator('summary');
      const links = mobile ? menu.locator('nav a')
        : page.locator('header .nav-shell > nav a, header .header-actions > .header-cta');
      await expect(links).toHaveCount(5);
      const destinations = [...await links.all(), page.locator('#inicio a.button'),
        page.locator('#inicio a[href="#projeto"]'), page.locator('#encerramento a[href="#projeto"]')];
      for (const [index, link] of destinations.entries()) {
        const inMenu = mobile && index < 5;
        if (inMenu) {
          await summary.click();
          await expect(menu).toHaveJSProperty('open', true);
          await expect(link).toBeVisible();
        }
        const target = await link.getAttribute('href');
        expect(target).toMatch(/^#[a-z-]+$/);
        if (inMenu && index === 0) await link.press('Enter');
        else await link.click();
        await expect(page).toHaveURL('/en/' + target);
        if (inMenu) {
          if (!javaScriptEnabled) {
            await expect(menu).toHaveJSProperty('open', true);
            await summary.click();
          }
          await expect(menu).toHaveJSProperty('open', false);
          await expect(menu.locator('nav')).toBeHidden();
        }
        const heading = page.locator(target + ' h2').first();
        await expect(heading).toBeInViewport();
        await expect.poll(() => heading.evaluate(el => {
          const header = document.querySelector('header.site-header')!.getBoundingClientRect();
          return el.getBoundingClientRect().top - header.bottom;
        }), { message: target + ' heading is covered' }).toBeGreaterThanOrEqual(-1);
        expect(await heading.evaluate(el => el.getAnimations({ subtree: true }).some(animation =>
          animation.playState === 'running' && Number(animation.effect?.getComputedTiming().activeDuration) > 100))).toBe(false);
      }
    });

    for (const path of ['/', '/en/']) {
      test(path + ' footer links reach engineering and governance by keyboard', async ({ page }) => {
        await page.goto(path);
        for (const target of ['#engenharia', '#governanca']) {
          const link = page.locator('footer a[href="' + target + '"]');
          await expect(link).toHaveAccessibleName(/\S/);
          await link.press('Enter');
          await expect(page).toHaveURL(path + target);
          await expect(page.locator(target + ' h2').first()).toBeInViewport();
        }
      });

      test(path + ' FAQ opens and closes using mouse and keyboard', async ({ page }) => {
        await page.goto(path + '#perguntas');
        const entries = page.locator('#perguntas details');
        await expect(entries).toHaveCount(7);
        await expect(page.locator('#perguntas details[open]')).toHaveCount(0);
        for (const [i, entry] of (await entries.all()).entries()) {
          const summary = entry.locator('summary');
          const answer = entry.locator('p');
          await expect(summary).toHaveText(/\S/);
          await expect(answer).toHaveText(/\S/);
          await expect(answer).toBeHidden();
          await summary.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const toggle = () => i % 2 === 0 ? summary.click() : summary.press(i === 1 ? 'Space' : 'Enter');
          await toggle();
          await expect(entry).toHaveJSProperty('open', true);
          await expect(answer).toBeVisible();
          await toggle();
          await expect(entry).toHaveJSProperty('open', false);
          await expect(answer).toBeHidden();
        }
        await expect(page).toHaveURL(path + '#perguntas');
      });
    }
  });
}

test('photography, text and logo remain available without canvas support', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
  });
  await page.goto('/');
  const photo = page.locator('#inicio .atmosphere img');
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('header .brand svg')).toBeVisible();
  await expect(page.locator('#inicio h1')).toBeVisible();
  await checkSections(page);
  expect(errors).toEqual([]);
});

test.describe('static reading', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  for (const path of ['/', '/en/']) {
    test(path + ' includes all examples, questions and closing text without scripts', async ({ page }) => {
      await page.goto(path);
      await checkSections(page);
    });
  }
});

test('scroll never paints the final heading before its entrance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const heading = page.locator('#estudio h2');
  const samples = await heading.evaluate(async node => {
    await document.fonts.ready;
    const parent = node.closest('[data-motion]')!;
    const opacity = () => Number(getComputedStyle(parent).opacity) * Number(getComputedStyle(node).opacity);
    const values = [opacity()];
    node.scrollIntoView({ behavior:'instant', block:'center' });
    // Sample every rendered frame from the scroll until the final paint.
    for (let i = 0; i < 150; i++) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const value = opacity();
      values.push(value);
      if (value === 1 && !node.getAnimations().length && parent.classList.contains('is-visible')) break;
    }
    return values;
  });
  expect(samples[0]).toBe(0);
  expect(samples.at(-1)).toBe(1);
  expect(samples.some((value, i) => i > 0 && value < samples[i - 1] - .001)).toBe(false);
  await page.locator('header .brand').click();
  await expect(page.locator('#inicio h1')).toBeInViewport();
  await heading.evaluate(el => el.scrollIntoView({ behavior:'instant', block:'center' }));
  await expect(heading).toHaveCSS('opacity', '1');
  expect(await heading.evaluate(el => el.getAnimations().length)).toBe(0);
});
