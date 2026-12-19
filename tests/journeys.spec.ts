import { test, expect, type Page } from '@playwright/test';

async function checkSections(page: Page) {
  // Only native FAQ disclosures and links are interactive.
  await expect(page.locator('button, form, input, select, textarea, dialog, [role=button], [role=tab], [role=switch]')).toHaveCount(0);
  await expect(page.locator('.workflow a, .capabilities a, .console-frame, #sistema')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/free trial|teste gr[áa]tis|assine agora|per month per user/i);
  for (const selector of [
    '#inicio h1', '#integracoes', '#estudio h2', '#estudio .studio-photo img',
    '#solucoes .capabilities', '#processo .workflow', '#aplicacoes h2', '#perguntas h2',
  ]) {
    const block = page.locator(selector);
    await block.scrollIntoViewIfNeeded();
    await expect(block).toBeInViewport();
    if (selector.endsWith(' img')) {
      await expect.poll(() => block.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    }
  }
  const examples = page.locator('#processo .workflow article, #solucoes .capabilities article');
  await expect(examples).toHaveCount(9);
  for (const example of await examples.all()) {
    await expect(example).toBeVisible();
    await expect(example).toHaveText(/\S/);
  }
  const questions = page.locator('#perguntas details:not([open]) > summary:visible');
  await expect(questions).toHaveCount(7);
  expect(new Set(await questions.allInnerTexts()).size).toBe(7);
  const closing = page.locator('#encerramento a.button');
  await closing.scrollIntoViewIfNeeded();
  await expect(closing).toBeInViewport();
  await expect(closing).toHaveAttribute('href', /^#.+/);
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

test('scroll reveals the studio, solutions and process illustrations only once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const starts = await page.evaluateHandle(() => {
    const animations: string[] = [];
    document.addEventListener('animationstart', event => {
      const element = event.target as Element;
      if (element.matches('.studio-photo, #voz .playhead, .workflow article:first-child path')) {
        animations.push(element.closest('section')!.id);
      }
    });
    return animations;
  });

  for (const selector of ['.studio-photo', '#voz', '.workflow article:first-child']) {
    const element = page.locator(selector);
    const id = await element.evaluate(el => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      return el.closest('section')!.id;
    });
    await expect.poll(() => starts.evaluate(events => events.includes(id))).toBe(true);
  }
  await page.evaluate(() => document.querySelector('.studio-photo')!.scrollIntoView({ behavior: 'instant' }));
  await expect(page.locator('.studio-photo')).toBeInViewport();
  expect(await starts.evaluate(events => events.filter(id => id === 'estudio').length)).toBe(1);
});

test('blurred header keeps navigation visible and centred between desktop actions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#estudio');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const header = page.locator('header.site-header');
  await expect(header).toBeInViewport();
  for (const link of await header.locator('a').all()) await expect(link).toBeInViewport();
  await expect.poll(() => header.evaluate(bar =>
    [bar, ...bar.querySelectorAll('*')].some(el => [null, '::before', '::after'].some(pseudo => {
      const style = getComputedStyle(el, pseudo);
      const filter = style.getPropertyValue('backdrop-filter') || style.getPropertyValue('-webkit-backdrop-filter');
      return /blur\([1-9]/.test(filter);
    })))).toBe(true);
  const spacing = await header.locator('nav a').evaluateAll(links => {
    const boxes = links.map(link => link.getBoundingClientRect());
    return boxes.slice(1).map((box, index) => box.left - boxes[index].right);
  });
  expect(Math.min(...spacing)).toBeGreaterThanOrEqual(10);
  if ((page.viewportSize()?.width ?? 0) < 1024) return;
  const geometry = await header.evaluate(bar => {
    const box = (selector: string) => bar.querySelector(selector)!.getBoundingClientRect();
    const brand = box('a.brand');
    const nav = box('nav');
    const actions = [box('.header-cta'), box('.language-switch')];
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

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? 'enhanced navigation' : 'native navigation', () => {
    test.use({ javaScriptEnabled, reducedMotion: 'reduce' });

    test('links reveal the destination heading below the header with reduced motion', async ({ page }) => {
      await page.goto('/en/');
      await expect(page.locator('html')).not.toHaveCSS('scroll-behavior', 'smooth');
      const links = page.locator('header.site-header nav a, header .header-cta, #inicio a.button, #encerramento a.button');
      await expect(links).toHaveCount(7);
      for (const link of await links.all()) {
        const target = await link.getAttribute('href');
        expect(target).toMatch(/^#[a-z-]+$/);
        await link.click();
        await expect(page).toHaveURL('/en/' + target);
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
      test(path + ' FAQ opens and closes using mouse and keyboard', async ({ page }) => {
        await page.goto(path + '#perguntas');
        const entries = page.locator('#perguntas details');
        await expect(entries).toHaveCount(7);
        await expect(page.locator('details[open]')).toHaveCount(0);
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
