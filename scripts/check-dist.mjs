// Guard the release artefact, including when Cloud Quality targets a deployed URL.
import { strict as assert } from 'node:assert';
import { readFile, stat, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const read = path => readFile(join('dist', path), 'utf8');
const bytes = async path => (await stat(join('dist', path))).size;
const compressed = async path => gzipSync(await read(path)).byteLength;
const manifest = JSON.parse(await read('_routes.json'));
assert.deepEqual(manifest, { version: 1, include: ['/api/metrics'], exclude: [] });
const headers = await read('_headers');
assert.match(headers, /script-src 'self';/);
assert.match(headers, /frame-ancestors 'none'/);
assert.match(headers, /Cache-Control: public, max-age=31536000, immutable/);
assert.ok(await bytes('fonts/inter-v3.woff2') < 32_000, 'Keep the variable Latin subset below 32 KB');
const sitemap = await read('sitemap.xml');
const origin = 'https://aliacode.com';

for (const [prefix, locale] of [['', 'pt-BR'], ['en/', 'en']]) {
  const path = prefix + 'index.html';
  const html = await read(path);
  const home = origin + '/' + prefix;
  assert.ok(html.includes('class="wordmark"'));
  assert.ok(html.includes('media="(max-width: 700px)" srcset="/frames/avenida-m-1.avif"'));
  assert.equal(html.match(/fetchpriority="high"/g)?.length, 1);
  assert.ok(html.includes('loading="lazy"'));
  assert.equal(html.match(/as="font"/g)?.length, 1);
  assert.ok(!html.includes('/shapes/'));
  assert.ok(html.includes('<html lang="' + locale + '"'));
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(sitemap.includes('<loc>' + home + '</loc>'));
  const scripts = Array.from(html.matchAll(/<script\b([^>]*)>/g), ([, attributes]) => attributes);
  const modules = scripts.filter(attributes => !/type="application\/(ld\+)?json"/.test(attributes));
  assert.ok(modules.length && modules.every(attributes => /src="\/_astro\//.test(attributes)), 'Inline scripts would be blocked by CSP');
  const resources = new Set(Array.from(html.matchAll(/(?:src|href)="\/(?!\/)([^"#?]+\.(?:js|css|woff2|png|webp|svg))"/g), match => match[1]));
  let critical = await compressed(path);
  for (const asset of resources) {
    const size = await bytes(asset);
    if (asset.endsWith('.css') || asset.endsWith('.js')) {
      assert.ok(!/brief\./.test(asset), 'Keep the PDF module off the critical path');
      critical += await compressed(asset);
    } else if (asset.endsWith('.woff2')) critical += size;
  }
  assert.ok(critical < 65_000, 'Initial HTML/CSS/JS and font exceed 65 KB');
  const social = html.match(/property="og:image" content="https:\/\/aliacode\.com\/([^"]+)"/)?.[1];
  assert.equal(social, prefix ? 'share/en.jpg' : 'share/pt.jpg');
  const cover = await bytes(social);
  assert.ok(cover > 1000 && cover < 250_000);
  const fallback = await read(prefix + '404.html');
  assert.ok(fallback.includes('<html lang="' + locale + '"'));
  assert.ok(fallback.includes('name="robots" content="noindex"'));
  assert.ok(!fallback.includes('rel="canonical"'));
  console.log(locale, 'HTML, CSS and JS (gzip) + fonts:', critical, 'bytes');
}

for (const [name, avif, webp] of [
  ['avenida-m', 42_000, 68_000], ['avenida-s', 32_000, 48_000],
  ['avenida', 55_000, 85_000], ['studio', 35_000, 48_000],
]) {
  for (const [format, maximum] of [['avif', avif], ['webp', webp]]) {
    const path = 'frames/' + name + '-1.' + format;
    const size = await bytes(path);
    assert.ok(size > 0 && size < maximum, path + ' exceeds its size budget');
  }
}
const assets = await readdir('dist/_astro');
assert.ok(assets.some(name => name.startsWith('brief.') && name.endsWith('.js')), 'PDF module is missing');
assert.ok(!assets.some(name => name.startsWith('silver.')), 'Unexpected WebGL bundle');
