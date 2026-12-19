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
assert.match(headers, /style-src 'self';/);
assert.match(headers, /font-src 'self';/);
assert.match(headers, /form-action 'none'(?:;|\s|$)/);
assert.doesNotMatch(headers, /'unsafe-(?:inline|eval)'/);
assert.match(headers, /connect-src 'none';/);
assert.match(headers, /img-src 'self' data:;/);
assert.match(headers, /frame-ancestors 'none'/);
for (const prefix of ['/_astro/', '/fonts/', '/frames/', '/ai/']) {
  assert.ok(headers.includes(prefix + '*\n  Cache-Control: public, max-age=31536000, immutable'), prefix + ' should be immutable');
}
const fonts = [['inter-d3a6684fa201.woff2', 21_000], ['newsreader-ef3883eb0767.woff2', 16_000]];
for (const [name, maximum] of fonts) {
  const data = await readFile(join('dist', 'fonts', name));
  const size = data.byteLength;
  assert.ok(name.endsWith('-' + createHash('sha256').update(data).digest('hex').slice(0, 12) + '.woff2'));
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

function checkAtmosphere(block) {
  assert.match(block, /class="[^"]*\batmosphere\b[^"]*"/);
  const picture = block.match(/<picture\b[^>]*>[\s\S]*?<\/picture>/)?.[0];
  assert.ok(picture, 'Missing atmospheric photograph');
  assert.match(picture, /<source\b[^>]*\ssrcset="\/frames\/presence-1\.avif"/);
  const image = picture.match(/<img\b[^>]*>/)?.[0];
  assert.ok(image, 'Missing WebP fallback');
  assert.match(image, /\ssrc="\/frames\/presence-1\.webp"/);
  assert.match(image, /\swidth="[1-9]\d*"/);
  assert.match(image, /\sheight="[1-9]\d*"/);
  assert.match(image, /fetchpriority="high"/);
  assert.doesNotMatch(image, /loading="lazy"/);
  assert.match(block, /<canvas\b[^>]*aria-hidden="true"/);
}

function checkLinks(html) {
  const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.ok(header, 'Missing header');
  assert.match(header, /<a\b[^>]*class="brand"[^>]*>[\s\S]*?<svg\b[^>]*class="wordmark"/);
  const menu = header.match(/<details\b([^>]*\bclass="mobile-menu"[^>]*)>([\s\S]*?)<\/details>/);
  assert.ok(menu, 'Missing native mobile menu');
  assert.doesNotMatch(menu[1], /\s(?:open|hidden)(?:\s|=|$)|aria-hidden="true"/);
  assert.match(menu[2], /^\s*<summary\b[^>]*aria-label="Menu"[^>]*>[\s\S]*?<\/summary>\s*<nav\b/);
  const desktop = header.replace(menu[0], '');
  assert.equal(desktop.match(/<a\b/g)?.length, 8);
  assert.ok(desktop.includes('href="#inicio"'));
  assert.equal(menu[2].match(/<a\b/g)?.length, 5);
  for (const group of [desktop, menu[2]]) {
    const cta = group.match(/<a\b[^>]*class="[^"]*\bheader-cta\b[^"]*"[^>]*>/)?.[0];
    assert.ok(cta?.includes('href="#aplicacoes"'), 'Missing applications CTA');
    const targets = [...group.matchAll(/<a\b[^>]*\shref="#(?!inicio")([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(targets, ['estudio', 'solucoes', 'processo', 'perguntas', 'aplicacoes']);
  }
  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)) {
    if (href === '/' || href === '/en/') continue;
    assert.ok(href.startsWith('#') && html.includes(' id="' + href.slice(1) + '"'), 'Unexpected or broken link ' + href);
  }
}

function checkQuestions(html) {
  const block = section(html, 'perguntas');
  const items = [...block.matchAll(/<details\b([^>]*)>([\s\S]*?)<\/details>/g)];
  assert.equal(items.length, 7, 'Expected seven native FAQ disclosures');
  // One additional disclosure is the native mobile menu in the header.
  assert.equal(html.match(/<details\b/g)?.length, items.length + 1);
  assert.equal(html.match(/<summary\b/g)?.length, items.length + 1);
  for (const [, attributes, body] of items) {
    assert.doesNotMatch(attributes, /\s(?:open|hidden)(?:\s|=|$)|aria-hidden="true"/);
    for (const tag of ['summary', 'p']) {
      const element = body.match(new RegExp('<' + tag + '\\b([^>]*)>([\\s\\S]*?)</' + tag + '>'));
      assert.ok(element, 'Missing FAQ ' + tag);
      assert.doesNotMatch(element[1], /aria-hidden="true"|\shidden(?:\s|=|$)/);
      assert.ok(element[2].replace(/<[^>]*>/g, '').trim(), 'Empty FAQ ' + tag);
    }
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
  assert.match(hero, /<a\b[^>]*href="#estudio"/);
  checkAtmosphere(hero);
  const priorityImages = html.match(/<link\b[^>]*\bas="image"[^>]*>/g) ?? [];
  assert.equal(priorityImages.length, 1);
  assert.match(priorityImages[0], /href="\/frames\/presence-1\.avif"/);
  assert.match(priorityImages[0], /type="image\/avif"/);
  const closing = section(html, 'encerramento');
  assert.match(closing, /class="signature\b/);
  assert.doesNotMatch(closing, /<a\b/);
  assert.match(priorityImages[0], /fetchpriority="high"/);
  assert.equal(html.match(/<img\b[^>]*fetchpriority="high"/g)?.length, 1);
  for (const tag of ['picture', 'img', 'canvas']) assert.equal(html.match(new RegExp('<' + tag + '\\b','g'))?.length, 1);
  const preloads = html.match(/<link\b[^>]*\sas="font"[^>]*>/g) ?? [];
  assert.equal(preloads.length, fonts.length);
  for (const [name] of fonts) {
    assert.ok(preloads.some(tag => tag.includes('rel="preload"') && tag.includes('crossorigin')
      && tag.includes('href="/fonts/' + name + '"')), 'Missing local font preload ' + name);
  }
  assert.doesNotMatch(html, /<(?:form|input|textarea|button|select|dialog|video|iframe)\b|role="(?:button|switch|tab|checkbox|radio)"|data-metric|data-create|data-download|data-run/);
  assert.equal(section(html, 'integracoes').match(/<li\b/g)?.length, 8);
  const icons = [...section(html, 'integracoes').matchAll(/<use\b[^>]*href="(\/integrations\/marks-[a-f0-9]+\.svg)#([a-z]+)"/g)];
  assert.equal(new Set(icons.map(match => match[1])).size, 1, 'All logos share one SVG');
  assert.equal(new Set(icons.map(match => match[2])).size, 8);
  const sprite = await read(icons[0][1].slice(1));
  for (const [, , id] of icons) assert.ok(sprite.includes('<symbol id="' + id + '"'));
  assert.ok(headers.includes('/integrations/marks-*\n  Cache-Control: public, max-age=31536000, immutable'));
  assert.deepEqual([...html.matchAll(/<section\b[^>]*\sid="([^"]+)"/g)].map(match => match[1]), [
    'inicio', 'manifesto', 'estudio', 'solucoes', 'engenharia', 'aplicacoes',
    'processo', 'integracoes', 'governanca', 'perguntas', 'encerramento',
  ]);
  assert.match(section(html, 'estudio'), /class="studio-art\b/);
  assert.equal(section(html, 'engenharia').match(/<li\b/g)?.length, 5);
  assert.equal(section(html, 'governanca').match(/<li\b/g)?.length, 3);
  const stories = section(html, 'aplicacoes');
  assert.equal(stories.match(/<article\b/g)?.length, 3);
  for (const asset of ['inspection-1.svg','network-1.svg']) {
    assert.ok(stories.includes('href="/frames/' + asset + '"'));
    const size = await bytes('frames/' + asset);
    assert.ok(size > 0 && size < 20_000, asset + ' exceeds 20 KB');
  }
  assert.equal(section(html, 'processo').match(/<article\b/g)?.length, 3);
  assert.equal(section(html, 'solucoes').match(/<article\b/g)?.length, 6);
  assert.match(section(html, 'aplicacoes'), /<h2\b/);
  checkQuestions(html);
  assert.ok(html.includes('<html lang="' + locale + '"'));
  assert.ok(html.includes('rel="canonical" href="' + home + '"'));
  assert.ok(sitemap.includes('<loc>' + home + '</loc>'));
  const scripts = Array.from(html.matchAll(/<script\b([^>]*)>/g), ([, attributes]) => attributes);
  const modules = scripts.filter(attributes => !/type="application\/(ld\+)?json"/.test(attributes));
  assert.ok(modules.length && modules.every(attributes => /src="\/_astro\//.test(attributes)), 'Inline scripts would be blocked by CSP');
  const critical = await criticalBytes(path, html);
  assert.ok(critical < 58_000, 'Initial HTML/CSS/JS and fonts exceed 58 KB: ' + critical);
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
