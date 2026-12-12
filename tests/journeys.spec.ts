import { test, expect, type Page } from '@playwright/test';

async function checkSections(page: Page) {
  for (const id of ['voz', 'demanda']) {
    const section = page.locator('#' + id);
    await expect(section.locator('h2')).toBeVisible();
    await expect(section.locator('h2')).toHaveText(/\S/);
    await expect(section.locator('p:visible').first()).toHaveText(/\S/);
    const image = section.locator('img');
    await expect(image).toHaveAttribute('loading', 'lazy');
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  }
  const steps = page.locator('#metodo ol > li');
  await expect(steps).toHaveCount(3);
  await steps.first().scrollIntoViewIfNeeded();
  for (const step of await steps.all()) {
    await expect(step).toBeVisible();
    await expect(step).toHaveText(/\S/);
  }

  // Every answer is available in reading order, without clicking a control.
  const faq = page.locator('#perguntas dl');
  const questions = faq.locator('dt');
  const count = await questions.count();
  expect(count).toBeGreaterThanOrEqual(6);
  await questions.first().scrollIntoViewIfNeeded();
  await expect(faq.locator('dd')).toHaveCount(count);
  await expect(faq.locator('dt + dd')).toHaveCount(count);
  for (const entry of await faq.locator('dt, dd').all()) {
    await expect(entry).toBeVisible();
    await expect(entry).toHaveText(/\S/);
  }
  expect(new Set(await questions.allInnerTexts()).size).toBe(count);
}

test('the whole sequence loads on scroll without a click or an inference runtime', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const requests: string[] = [];
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.goto('/');
  const hero = page.locator('#inicio');
  await expect(hero.locator('.overture')).toBeAttached();
  await expect(hero.locator('.overture')).toBeHidden();
  await expect(hero.locator('canvas')).toHaveCount(0);
  await expect(page.locator('main a, main button, main input, main details')).toHaveCount(0);
  await expect(hero.locator('.avenue .trails path')).toHaveCount(4);
  const photo = hero.locator('.avenue img');
  await expect(photo).toBeVisible();
  await expect(photo).toHaveCSS('filter', 'grayscale(1)');
  const plates = page.locator('#aplicacoes [data-engraving]');
  await expect(plates).toHaveCount(3);
  for (const plate of await plates.all()) {
    await plate.scrollIntoViewIfNeeded();
    await expect.poll(() => plate.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext('2d')!;
      return ctx.getImageData(360, 250, 480, 500).data.some(channel => channel > 20);
    })).toBe(true);
  }
  const photoAnalysis = page.locator('#logistica .negative');
  await photoAnalysis.scrollIntoViewIfNeeded();
  await expect(photoAnalysis).toHaveClass(/exposed/);
  const locations = await photoAnalysis.locator('svg g').evaluateAll(objects => objects.map(object => {
    const box = object.querySelector('rect')!;
    return [object.getAttribute('transform'), box.width.baseVal.value, box.height.baseVal.value];
  }));
  expect(locations).toEqual([
    ['translate(43 261)', 158, 90], ['translate(188 241)', 265, 130],
    ['translate(308 253)', 369, 211], ['translate(562 274)', 564, 368],
  ]);
  await checkSections(page);
  await page.locator('#estudio').scrollIntoViewIfNeeded();
  await page.locator('.closing').scrollIntoViewIfNeeded();
  expect(requests.filter(url => /\.wasm$|\.tflite$|vision_bundle|\/api\/|intent\.|brief\./.test(url))).toEqual([]);
});

test('avenue lighting follows a fine pointer and resets on exit and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/en/');
  const hero = page.locator('#inicio');
  await expect(hero.locator('.overture')).toBeHidden();
  const light = () => hero.locator('.avenue').evaluate((el: HTMLElement) =>
    ['--light-x', '--light-y'].map(key => el.style.getPropertyValue(key).trim()));
  const fine = await page.evaluate(() => matchMedia('(any-hover:hover) and (any-pointer:fine)').matches);
  const heading = hero.locator('h1');
  const position = await heading.boundingBox();
  const lit = [expect.stringMatching(/\S/), expect.stringMatching(/\S/)];
  await page.mouse.move(150, 170);
  if (fine) {
    await expect.poll(light).toEqual(lit);
    const previous = await light();
    await page.mouse.move(280, 300);
    await expect.poll(light).not.toEqual(previous);
    await expect.poll(light).toEqual(lit);
    expect(await heading.boundingBox()).toEqual(position);

    // Move to a different section so pointerleave fires on the actual hero.
    await page.locator('#aplicacoes').evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
    await page.mouse.move(165, 215);
    await expect.poll(light).toEqual(['', '']);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.mouse.move(245, 240);
    await expect.poll(light).toEqual(lit);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(180, 190);
  await expect.poll(light).toEqual(['', '']);
  await expect(hero.locator('.overture')).toBeHidden();
  await expect.poll(() => hero.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  expect(await heading.boundingBox()).toEqual(position);
});

test('the captions and logo survive an unavailable canvas', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
  });
  await page.goto('/');
  await expect(page.locator('#inicio .lettering')).toBeVisible();
  await expect(page.locator('header .brand svg')).toBeVisible();
  const captions = page.locator('#aplicacoes figcaption');
  await expect(captions).toHaveCount(3);
  for (const caption of await captions.all()) {
    await caption.scrollIntoViewIfNeeded();
    await expect(caption.locator('p')).toBeVisible();
  }
  await page.locator('.closing').scrollIntoViewIfNeeded();
  await expect(page.locator('.credit')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('static reading', () => {
  test.use({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  for (const path of ['/', '/en/']) {
    test(path + ' includes voice, forecasting, method and the complete FAQ without scripts', async ({ page }) => {
      await page.goto(path);
      await checkSections(page);
    });
  }
});
