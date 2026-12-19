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
const fonts = [['inter-v3.woff2', 32_000], ['newsreader-1.woff2', 25_000]];
for (const [name, maximum] of fonts) {
  const size = await bytes('fonts/' + name);
  assert.ok(size > 0 && size < maximum, name + ' exceeds its Latin subset budget');
}
const sitemap = await read('sitemap.xml');
const origin = 'https://aliacode.com';
for (const [format, maximum] of [['avif', 55_000], ['webp', 95_000]]) {
  const path = 'frames/presence-1.' + format;
  const size = await bytes(path);
  assert.ok(size > 0 && size < maximum, path + ' exceeds its size budget');
}
const assets = await readdir('dist/_astro');
assert.ok(!assets.some(name => /^(vision_bundle|intent|brief)[.-]|\.wasm$/.test(name)));
assert.ok(!(await readdir('dist')).includes('vision'), 'No runtime model or Wasm on the public site');

function section(html, id) {
  const block = html.match(new RegExp('<(section|article)\\b[^>]*\\sid="' + id + '"[^>]*>[\\s\\S]*?</\\1>'))?.[0];
  assert.ok(block, 'Missing section #' + id);
  return block;
}

function checkAtmosphere(block, priority) {
  assert.match(block, /class="[^"]*\batmosphere\b[^"]*"/);
  const picture = block.match(/<picture\b[^>]*>[\s\S]*?<\/picture>/)?.[0];
  assert.ok(picture, 'Missing atmospheric photograph');
  assert.match(picture, /<source\b[^>]*\ssrcset="\/frames\/presence-1\.avif"/);
  const image = picture.match(/<img\b[^>]*>/)?.[0];
  assert.ok(image, 'Missing WebP fallback');
  assert.match(image, /\ssrc="\/frames\/presence-1\.webp"/);
  assert.match(image, /\swidth="[1-9]\d*"/);
  assert.match(image, /\sheight="[1-9]\d*"/);
  if (priority) {
    assert.match(image, /fetchpriority="high"/);
    assert.doesNotMatch(image, /loading="lazy"/);
  } else {
    assert.match(image, /loading="lazy"/);
  }
  assert.match(block, /<canvas\b[^>]*aria-hidden="true"/);
}

function checkLinks(html) {
  const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.ok(header, 'Missing header');
  assert.match(header, /<a\b[^>]*class="brand"[^>]*>[\s\S]*?<svg\b[^>]*class="wordmark"/);
  for (const id of ['inicio', 'sistema', 'processo', 'solucoes', 'perguntas']) {
    assert.ok(header.includes('href="#' + id + '"'), 'Missing navigation link #' + id);
  }
  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)) {
    if (href === '/' || href === '/en/') continue;
    assert.ok(href.startsWith('#') && html.includes(' id="' + href.slice(1) + '"'), 'Unexpected or broken link ' + href);
  }
}

function checkQuestions(block) {
  assert.match(block, /<dl\b/);
  assert.doesNotMatch(block, /\shidden(?:\s|=|>)|aria-expanded=/);
  const items = [...block.matchAll(/<(dt|dd)\b([^>]*)>([\s\S]*?)<\/\1>/g)];
  assert.equal(items.length, 14, 'Expected seven question and answer pairs');
  for (const [i, [, tag, attrs, text]] of items.entries()) {
    assert.equal(tag, i % 2 ? 'dd' : 'dt');
    assert.doesNotMatch(attrs, /aria-hidden="true"/);
    assert.ok(text.replace(/<[^>]*>/g, '').trim(), 'Questions and answers must be readable without JavaScript');
  }
}

// Follow static imports, including shared entry dependencies, once per page.
async function criticalBytes(path, html) {
  const resources = new Set(Array.from(html.matchAll(/(?:src|href)="\/(?!\/)([^"#?]+\.(?:m?js|css|woff2|png|webp|svg|wasm|tflite))"/g), match => match[1]));
  let critical = await compressed(path);
  for (const asset of resources) {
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
  checkLinks(html);
  const hero = section(html, 'inicio');
  assert.match(hero, /class="pitch"[^>]*>\s*<h1\b[^>]*>\s*<span\b[^>]*>[^<]+<\/span>\s*<span\b[^>]*>[^<]+<\/span>\s*<\/h1>/);
  assert.doesNotMatch(hero, /class="(?:overture|lettering|wordmark)\b/);
  assert.match(hero, /<a\b[^>]*href="#sistema"/);
  checkAtmosphere(hero, true);
  checkAtmosphere(section(html, 'encerramento'), false);
  assert.equal(html.match(/fetchpriority="high"/g)?.length, 1);
  assert.equal(html.match(/<canvas\b/g)?.length, 2);
  const preloads = html.match(/<link\b[^>]*\sas="font"[^>]*>/g) ?? [];
  assert.equal(preloads.length, fonts.length);
  for (const [name] of fonts) {
    assert.ok(preloads.some(tag => tag.includes('rel="preload"') && tag.includes('crossorigin')
      && tag.includes('href="/fonts/' + name + '"')), 'Missing local font preload ' + name);
  }
  assert.doesNotMatch(html, /<(?:form|input|textarea|button|select|details|summary|dialog|video|iframe)\b|role="(?:button|switch|tab|checkbox|radio)"|data-metric|data-create|data-download|data-run/);
  assert.ok(html.includes('id="integracoes"'));
  assert.ok(section(html, 'sistema').includes('#4821'), 'Missing example order');
  assert.equal(section(html, 'processo').match(/<article\b/g)?.length, 3);
  assert.equal(section(html, 'solucoes').match(/<article\b/g)?.length, 6);
  assert.match(section(html, 'aplicacoes'), /<h2\b/);
  checkQuestions(section(html, 'perguntas'));
  assert.ok(html.includes('<html lang="' + locale + '"'));
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(sitemap.includes('<loc>' + home + '</loc>'));
  const scripts = Array.from(html.matchAll(/<script\b([^>]*)>/g), ([, attributes]) => attributes);
  const modules = scripts.filter(attributes => !/type="application\/(ld\+)?json"/.test(attributes));
  assert.ok(modules.length && modules.every(attributes => /src="\/_astro\//.test(attributes)), 'Inline scripts would be blocked by CSP');
  const critical = await criticalBytes(path, html);
  assert.ok(critical < 90_000, 'Initial HTML/CSS/JS and fonts exceed 90 KB: ' + critical);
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
