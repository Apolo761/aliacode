// Generate only in the isolated VPS preview. Keep the production CSP intact.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.BASE_URL;
if (!baseURL || !['127.0.0.1', 'localhost'].includes(new URL(baseURL).hostname)) {
  throw new Error('Set BASE_URL to the running preview on the VPS loopback interface.');
}
const browser = await chromium.launch();
try {
  await mkdir('public/share', { recursive: true });
  for (const [lang, path] of [['pt', '/'], ['en', '/en/']]) {
    const page = await browser.newPage({
      baseURL, viewport: { width: 1200, height: 630 },
      reducedMotion: 'reduce', bypassCSP: true,
    });
    await page.goto(path);
    await page.addStyleTag({ content: `
      .nav-shell > :not(.brand), .pitch > :not(h1), .hero ~ *, footer { display:none !important; }
      header.site-header { top:45px; background:none; border:none; backdrop-filter:none; }
      .nav-shell { display:flex; justify-content:center; min-height:48px; }
      .brand .wordmark { width:160px; }
      .hero { --rise:384px; --pane:930px; height:630px; min-height:0; padding-bottom:0; }
      #inicio .pitch h1 { font-size:70px; }
    `});
    await page.evaluate(async () => {
      await document.querySelector('.hero .atmosphere img').decode();
      await document.fonts.ready;
    });
    await page.waitForFunction(() => document.querySelector('.hero canvas').width === 930);
    await page.screenshot({ path: 'public/share/' + lang + '.jpg', quality: 90 });
    await page.close();
  }
} finally {
  await browser.close();
}
