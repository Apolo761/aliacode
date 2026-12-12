import { visionAssets } from './scripts/vision-assets.mjs';
import { defineConfig } from 'astro/config';
import { access, copyFile } from 'node:fs/promises';

export default defineConfig({
  site: 'https://aliacode.com',
  output: 'static',
  trailingSlash: 'always',
  // Keep executable modules external so Pages can forbid inline scripts.
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [{
    name: 'localized-cloudflare-404',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        // Pages looks for a 404.html in the requested directory before falling back to the root.
        await visionAssets(dir);
        const destination = new URL('en/404.html', dir);
        await access(destination).catch(() => copyFile(new URL('en/404/index.html', dir), destination));
      },
    },
  }],
});
