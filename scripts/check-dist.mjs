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
assert.match(headers, /script-src 'self' 'wasm-unsafe-eval';/);
assert.match(headers, /connect-src 'self';/);
assert.match(headers, /img-src 'self' data: blob:;/);
assert.match(headers, /frame-ancestors 'none'/);
for (const prefix of ['/_astro/', '/fonts/', '/frames/', '/ai/', '/vision/v1/']) {
  assert.ok(headers.includes(prefix + '*\n  Cache-Control: public, max-age=31536000, immutable'), prefix + ' should be immutable');
}
assert.ok(await bytes('fonts/inter-v3.woff2') < 32_000, 'Keep the variable Latin subset below 32 KB');
const sitemap = await read('sitemap.xml');
const origin = 'https://aliacode.com';
const projects = ['sales', 'support', 'scheduling', 'documents', 'knowledge', 'forecast', 'vision'];
const frames = [
  ['avenida-m', 42_000, 68_000],
  ['avenida-s', 32_000, 48_000],
  ['avenida', 55_000, 85_000],
  ['studio', 35_000, 48_000],
];
const assets = await readdir('dist/_astro');
const deferred = {};
for (const name of ['brief', 'intent', 'vision_bundle']) {
  const chunk = assets.find(file => (file.startsWith(name + '.') || file.startsWith(name + '-')) && /\.m?js$/.test(file));
  assert.ok(chunk, name + ' should be a separate module');
  deferred[name] = '_astro/' + chunk;
}

// Follow static imports, including shared entry dependencies, once per page.
// import() calls and Vite's associated preload maps are only used on demand.
async function criticalBytes(path, html) {
  const resources = new Set(Array.from(html.matchAll(/(?:src|href)="\/(?!\/)([^"#?]+\.(?:m?js|css|woff2|png|webp|svg|wasm|tflite))"/g), match => match[1]));
  let critical = await compressed(path);
  for (const asset of resources) {
    assert.ok(!Object.values(deferred).includes(asset) && !asset.startsWith('vision/'), asset + ' loaded before interaction');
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
  const data = html.match(/<script\b[^>]*\bid="projects"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(data, 'Project catalog is missing');
  const catalog = JSON.parse(data);
  for (const id of projects) {
    assert.ok(catalog[id]?.title && catalog[id].steps.length === 3, 'Incomplete project: ' + id);
    assert.ok(html.includes('data-solution="' + id + '"') && html.includes('id="case-' + id + '"'), 'Missing project link or fallback: ' + id);
  }
  assert.ok(html.includes('id="challenge"') && html.includes('data-create') && html.includes('data-download'));
  assert.ok(html.includes('id="laboratorio"') && html.includes('id="photo"') && html.includes('data-run'));
  assert.ok(html.includes('<html lang="' + locale + '"'));
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(sitemap.includes('<loc>' + home + '</loc>'));
  const scripts = Array.from(html.matchAll(/<script\b([^>]*)>/g), ([, attributes]) => attributes);
  const modules = scripts.filter(attributes => !/type="application\/(ld\+)?json"/.test(attributes));
  assert.ok(modules.length && modules.every(attributes => /src="\/_astro\//.test(attributes)), 'Inline scripts would be blocked by CSP');
  const critical = await criticalBytes(path, html);
  assert.ok(critical < 65_000, 'Initial HTML/CSS/JS and font exceed 65 KB: ' + critical);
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

// Each browser selects just one engine. Count the model and bridge in both
// alternatives, using uncompressed bytes for the visitor-facing 17 MB limit.
const model = await readFile('dist/vision/v1/detector.tflite');
assert.equal(model.toString('ascii', 4, 8), 'TFL3');
const bridge = await bytes(deferred.vision_bundle);
for (const variant of ['internal', 'nosimd_internal']) {
  const prefix = 'vision/v1/vision_wasm_' + variant;
  const js = await bytes(prefix + '.js');
  const wasm = await readFile(join('dist', prefix + '.wasm'));
  assert.ok(js > 0 && wasm.toString('ascii', 0, 4) === '\0asm', 'Invalid vision engine: ' + variant);
  const total = bridge + model.byteLength + js + wasm.byteLength;
  assert.ok(total <= 17_000_000, 'First vision analysis exceeds 17 MB: ' + total);
  console.log('On-demand vision (' + variant + '):', total, 'bytes');
}
