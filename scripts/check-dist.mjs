// Guard the release artefact, including when Cloud Quality targets a deployed URL.
import { strict as assert } from 'node:assert';
import { readFile, stat, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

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

function section(html, id) {
  const block = html.match(new RegExp('<(section|article)\\b[^>]*\\sid="' + id + '"[^>]*>[\\s\\S]*?</\\1>'))?.[0];
  assert.ok(block, 'Missing section #' + id);
  return block;
}

function checkOpening(hero) {
  assert.match(hero, /class="avenue"[\s\S]*?<svg\b[^>]*class="trails\b[^"]*"[^>]*>[\s\S]*?<path\b/);
  assert.match(hero, /<h1\b[^>]*id="hero-title"[^>]*>[\s\S]*?class="lettering"/);
  assert.match(hero, /class="overture"[^>]*>\s*<svg\b[^>]*class="wordmark\b/);
  assert.doesNotMatch(hero, /<canvas\b|class="(?:optics|mark|lens)\b/);
  assert.equal(hero.match(/<img\b/g)?.length, 1, 'Only the avenue photograph belongs in the opening');
  const drawings = hero.match(/<svg\b[^>]*>/g) ?? [];
  assert.equal(drawings.filter(tag => tag.includes('class="wordmark')).length, 1);
  assert.equal(drawings.filter(tag => tag.includes('class="lettering"')).length, 1);
  assert.ok(drawings.every(tag => /class="(?:trails|wordmark|lettering)(?:\s|")/.test(tag)), 'Unexpected opening artwork');
}

// Read the emitted sources, including responsive alternatives and hashed files.
async function checkPhoto(block, id) {
  const images = block.match(/<img\b[^>]*>/g) ?? [];
  assert.ok(images.length, 'Missing image in #' + id);
  for (const tag of images) {
    assert.match(tag, /loading="lazy"/);
    assert.match(tag, /\swidth="[1-9]\d*"/);
    assert.match(tag, /\sheight="[1-9]\d*"/);
    assert.match(tag, /\ssrc="[^"]+"/);
  }
  const sources = new Set();
  for (const tag of block.match(/<(?:img|source)\b[^>]*>/g) ?? []) {
    for (const [, list] of tag.matchAll(/\s(?:src|srcset)="([^"]+)"/g)) {
      for (const candidate of list.split(',')) {
        const url = new URL(candidate.trim().split(/\s+/)[0], origin);
        assert.equal(url.origin, origin, 'Images must be local in #' + id);
        sources.add(url.pathname.slice(1));
      }
    }
  }
  for (const path of sources) {
    const size = await bytes(path);
    assert.ok(size > 0 && size <= 150_000, path + ' exceeds the 150 KB photo budget');
  }
}

function checkQuestions(block) {
  assert.match(block, /<dl\b/);
  assert.doesNotMatch(block, /\shidden(?:\s|=|>)|aria-expanded=/);
  const items = [...block.matchAll(/<(dt|dd)\b([^>]*)>([\s\S]*?)<\/\1>/g)];
  assert.ok(items.length >= 12 && items.length % 2 === 0, 'Expected at least six question and answer pairs');
  for (const [i, [, tag, attrs, text]] of items.entries()) {
    assert.equal(tag, i % 2 ? 'dd' : 'dt');
    assert.doesNotMatch(attrs, /aria-hidden="true"/);
    assert.ok(text.replace(/<[^>]*>/g, '').trim(), 'Questions and answers must be readable without JavaScript');
  }
}

// Follow static imports, including shared entry dependencies, once per page.
// The engraving module is loaded when the illustrations enter the viewport.
async function criticalBytes(path, html) {
  const resources = new Set(Array.from(html.matchAll(/(?:src|href)="\/(?!\/)([^"#?]+\.(?:m?js|css|woff2|png|webp|svg|wasm|tflite))"/g), match => match[1]));
  let critical = await compressed(path);
  for (const asset of resources) {
    assert.ok(asset !== '_astro/' + dynamic, asset + ' must stay deferred');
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
  checkOpening(section(html, 'inicio'));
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
  assert.doesNotMatch(html, /<(?:form|input|textarea|button|select|details|summary|dialog|video|iframe)\b|role="(?:button|switch|tab|checkbox|radio)"|data-metric|data-create|data-download|data-run/);
  assert.equal(html.match(/<canvas\b/g)?.length, 3);
  assert.equal(section(html, 'aplicacoes').match(/<canvas\b[^>]*data-engraving=/g)?.length, 3);
  assert.ok(html.includes('id="logistica"') && html.includes('id="estudio"'));
  for (const id of ['voz', 'demanda']) await checkPhoto(section(html, id), id);
  assert.match(section(html, 'metodo'), /<h2\b[^>]*>[\s\S]+?<\/h2>/);
  checkQuestions(section(html, 'perguntas'));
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
  const coverPath = prefix ? 'share/en.jpg' : 'share/pt.jpg';
  const cover = await readFile(join('dist', coverPath));
  assert.ok(cover.length > 1000 && cover.length < 250_000);
  const hash = createHash('sha256').update(cover).digest('hex').slice(0, 12);
  assert.equal(social, coverPath + '?v=' + hash);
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
