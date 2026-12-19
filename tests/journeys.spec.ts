import { test, expect, type Page } from '@playwright/test';

async function checkSections(page: Page) {
  // All examples and answers are readable in sequence, without choosing a path.
  await expect(page.locator('main :is(button, form, input, select, textarea, details, [role=button], [role=tab])')).toHaveCount(0);
  await expect(page.locator('.console-frame a, .workflow a, .capabilities a')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/free trial|teste gr[áa]tis|assine agora|per month per user/i);
  for (const selector of [
    '#inicio h1', '#integracoes', '#sistema .console-frame', '#processo .workflow',
    '#solucoes .capabilities', '#aplicacoes h2', '#perguntas dl',
  ]) {
    const block = page.locator(selector);
    await block.scrollIntoViewIfNeeded();
    await expect(block).toBeInViewport();
  }
  await expect(page.locator('#sistema .console-frame')).toContainText('#4821');
  const examples = page.locator('#processo .workflow article, #solucoes .capabilities article');
  await expect(examples).toHaveCount(9);
  for (const example of await examples.all()) {
    await expect(example).toBeVisible();
    await expect(example).toHaveText(/\S/);
  }
  const faq = page.locator('#perguntas dl');
  const questions = faq.locator('dt');
  await expect(questions).toHaveCount(7);
  await expect(faq.locator('dd')).toHaveCount(7);
  await expect(faq.locator('dt + dd')).toHaveCount(7);
  for (const entry of await faq.locator('dt, dd').all()) {
    await expect(entry).toBeVisible();
    await expect(entry).toHaveText(/\S/);
  }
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

test('optional navigation stays on the English page with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  const links = page.locator('header.site-header nav a[href^="#"]:visible, #inicio a.button, #encerramento a.button');
  for (const link of await links.all()) {
    const target = await link.getAttribute('href');
    expect(target).toMatch(/^#[a-z-]+$/);
    await link.click();
    await expect(page).toHaveURL('/en/' + target);
    await expect(page.locator(target!)).toBeInViewport();
  }
});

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
    test(path + ' includes all examples, answers and closing text without scripts', async ({ page }) => {
      await page.goto(path);
      await checkSections(page);
    });
  }
});
