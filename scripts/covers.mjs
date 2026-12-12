// Run on the VPS after the static build. The covers use the same artwork and type as the homepage.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.BASE_URL;
if (!baseURL) throw new Error('Set BASE_URL to the running preview on the VPS.');
const browser = await chromium.launch();
try {
  await mkdir('public/share', { recursive: true });
  for (const [lang, path] of [['pt', '/'], ['en', '/en/']]) {
    const page = await browser.newPage({ baseURL, viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
    await page.goto(path);
    await page.addStyleTag({ content: `
      body { margin: 0; background: var(--ink); }
      header.site-header { position:absolute; left:64px; top:46px; border:0; background:transparent; }
      header.site-header .nav-shell { width:auto; min-height:0; }
      .brand .wordmark { width:200px; }
      .nav-shell > :not(.brand), .hero-copy > :not(h1), .art-caption, .segments,
      .hero ~ *, footer { display:none !important; }
      .hero.wrap { width:100%; padding-inline:64px; }
      .hero-stage { min-height:630px; height:630px; padding:0; }
      .hero-copy { margin-top:28px; }
      .hero-copy h1 { font-size:92px; }
      .sculpture .model { width:580px; left:50%; top:50%; }
      .hero-stage::after { content:'aliacode.com'; font-size:23px; color:#bbb; position:absolute; bottom:52px; }
    `});
    await page.evaluate(async () => {
      const poster = document.querySelector('.model img');
      poster.sizes = '1150px';
      await poster.decode();
      await document.fonts.ready;
    });
    await page.screenshot({ path: 'public/share/' + lang + '.jpg', quality: 92 });
    await page.close();
  }
} finally {
  await browser.close();
}
