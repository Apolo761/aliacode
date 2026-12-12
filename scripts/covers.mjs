// Run on the VPS after the static build. The covers use the homepage artwork and type.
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
    // Only the isolated local cover capture needs to inject print styles.
    const page = await browser.newPage({
      baseURL, viewport: { width: 1200, height: 630 },
      reducedMotion: 'reduce', bypassCSP: true,
    });
    // Allow the capture to wait for font and image decoding, but keep site scripts out of the cover.
    await page.route('**/*.js', route => route.fulfill({ contentType:'text/javascript', body:'' }));
    await page.goto(path);
    await page.addStyleTag({ content: `
      body { margin:0; background:var(--ink); }
      header.site-header { position:absolute; left:64px; top:46px; border:0; background:transparent; }
      header.site-header .nav-shell { margin:0; width:auto; min-height:0; }
      .brand .wordmark { width:180px; }
      .nav-shell > :not(.brand), .hero-copy > :not(h1, .eyebrow), .overture,
      .hero ~ *, footer { display:none !important; }
      .hero { min-height:630px; height:630px; padding:0; }
      .hero-stage { width:100%; min-height:630px; padding:0 64px; position:relative; }
      .hero-copy { width:53%; } .hero-copy h1 { margin-top:25px; }
      .hero-copy .eyebrow { font-size:15px; }
      .hero .avenue .trails.landscape { display:block; }
      .hero .avenue .trails.portrait { display:none; }
      .hero .avenue .trails path { opacity:.8; stroke-width:3; stroke-dasharray:19 110; stroke-dashoffset:-33; }
      .hero .avenue .trails path + path { opacity:.6; stroke-width:2; stroke-dashoffset:-48; }
      .hero-stage::after { content:'aliacode.com'; font-size:22px; color:#ccc; position:absolute; left:64px; bottom:52px; }
    `});
    await page.evaluate(async () => {
      const hero = document.querySelector('.hero');
      if (hero.querySelector('canvas') || !hero.querySelector('.avenue .trails path') || !hero.querySelector('h1 .lettering')) {
        throw new Error('Unexpected opening artwork');
      }
      await hero.querySelector('.avenue img').decode();
      await document.fonts.ready;
    });
    await page.screenshot({ path: 'public/share/' + lang + '.jpg', quality: 89 });
    await page.close();
  }
} finally {
  await browser.close();
}
