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
assert.match(headers, /connect-src 'none';/);
assert.match(headers, /img-src 'self' data:;/);
assert.match(headers, /frame-ancestors 'none'/);
for (const prefix of ['/_astro/', '/fonts/', '/frames/', '/ai/']) {
  assert.ok(headers.includes(prefix + '*\n  Cache-Control: public, max-age=31536000, immutable'), prefix + ' should be immutable');
}
assert.ok(await bytes('fonts/inter-v3.woff2') < 32_000, 'Keep the variable Latin subset below 32 KB');
const sitemap = await read('sitemap.xml');
const origin = 'https://aliacode.com';
const frames = [
  ['avenida-m', 42_000, 68_000],
  ['avenida-s', 32_000, 48_000],
  ['avenida', 55_000, 85_000],
  ['studio', 35_000, 48_000],
];
const assets = await readdir('dist/_astro');
assert.ok(!assets.some(name => /^(vision_bundle|intent|brief)[.-]|\.wasm$/.test(name)));
assert.ok(!(await readdir('dist')).includes('vision'), 'No runtime model or Wasm on the public site');
const dynamic = assets.find(name => /^engraving[.-].*\.js$/.test(name));
assert.ok(dynamic && await compressed('_astro/'+dynamic)<6500, 'Engravings must stay small and deferred');

// Follow static imports, including shared entry dependencies, once per page.
// import() calls and Vite's associated preload maps are only used on demand.
async function criticalBytes(path, html) {
  const resources = new Set(Array.from(html.matchAll(/(?:src|href)="\/(?!\/)([^"#?]+\.(?:m?js|css|woff2|png|webp|svg|wasm|tflite))"/g), match => match[1]));
  let critical = await compressed(path);
  for (const asset of resources) {
    assert.ok(asset !== '_astro/' + dynamic, asset + ' loaded before interaction');
    const size = await bytes(asset);
    if (asset.endsWith('.woff2')) critical += size;
    if (/\.(?:css|m?js)$/.test(asset)) {
      const source = await read(asset);
      critical += gzipSync(source).byteLength;
      if (asset.endsWith('.css')) continue;
      for (const [, specifier] of source.matchAll(/\b(?:import|export)\s*(?:[^"';()]*?\bfrom\s*)?["']((?:\.{1,2}\/|\/)[^"']+\.m?js)["']/g)) {
        resources.add(new URL(specifier, origin + '/' + asset).pathname.slice(1));
      }
    }
  }
  return critical;
}

for (const [prefix, locale] of [['', 'pt-BR'], ['en/', 'en']]) {
  const path = prefix + 'index.html';
  const html = await read(path);
  const home = origin + '/' + prefix;
  assert.ok(html.includes('class="wordmark"'));
  assert.ok(html.includes('class="avenue"'));
  const pictures = html.match(/<picture\b[^>]*>[\s\S]*?<\/picture>/g) ?? [];
  const avenue = pictures.find(tag => tag.includes('src="/frames/avenida-1.webp"'));
  const studio = pictures.find(tag => tag.includes('src="/frames/studio-1.webp"'));
  assert.ok(avenue?.includes('fetchpriority="high"'), 'Missing high-priority avenue image');
  assert.ok(studio?.includes('srcset="/frames/studio-1.avif"'), 'Missing studio image or WebP fallback');
  assert.equal(html.match(/fetchpriority="high"/g)?.length, 1);
  for (const ext of ['avif', 'webp']) {
    assert.ok(avenue.includes('media="(max-width: 700px)" srcset="/frames/avenida-m-1.' + ext + '"'));
    assert.ok(avenue.includes('/frames/avenida-s-1.' + ext + ' 1280w') && avenue.includes('/frames/avenida-1.' + ext + ' 1860w'));
  }
  const images = html.match(/<img\b[^>]*>/g) ?? [];
  for (const source of ['/frames/studio-1.webp', '/ai/logistics-v1.webp']) {
    assert.ok(images.some(tag => tag.includes('src="' + source + '"') && tag.includes('loading="lazy"')), source + ' should load lazily');
  }
  assert.equal(html.match(/as="font"/g)?.length, 1);
  assert.ok(html.includes('href="/fonts/inter-v3.woff2"'));
  assert.ok(!/<(?:form|input|textarea|button|select|details|video|iframe)\b|data-metrics|data-create|data-download|data-run/.test(html));
  assert.ok(html.includes('id="hero-title"') && html.includes('class="lettering"'));
  assert.ok(html.includes('class="lens"') && html.includes('class="overture"'));
  assert.equal(html.match(/data-engraving=/g)?.length, 3);
  assert.ok(html.includes('id="logistica"') && html.includes('id="estudio"'));
  assert.ok(images.some(tag => tag.includes('/frames/sp-iss-1.webp') && tag.includes('loading="lazy"')));
  assert.ok(html.includes('<html lang="' + locale + '"'));
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(sitemap.includes('<loc>' + home + '</loc>'));
  const scripts = Array.from(html.matchAll(/<script\b([^>]*)>/g), ([, attributes]) => attributes);
  const modules = scripts.filter(attributes => !/type="application\/(ld\+)?json"/.test(attributes));
  assert.ok(modules.length && modules.every(attributes => /src="\/_astro\//.test(attributes)), 'Inline scripts would be blocked by CSP');
  const critical = await criticalBytes(path, html);
  assert.ok(critical < 50_000, 'Initial HTML/CSS/JS and font exceed 50 KB: ' + critical);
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

for (const [name, avif, webp] of frames) {
  for (const [format, maximum] of [['avif', avif], ['webp', webp]]) {
    const path = 'frames/' + name + '-1.' + format;
    const size = await bytes(path);
    assert.ok(size > 0 && size < maximum, path + ' exceeds its size budget');
  }
}
const sample = await bytes('ai/logistics-v1.webp');
assert.ok(sample > 0 && sample < 120_000, 'Vision sample should stay below 120 KB');
assert.ok(await bytes('frames/sp-iss-1.webp') < 125_000);
