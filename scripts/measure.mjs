/**
 * Laboratório na VPS, com o preview já ativo. Repita nas duas versões.
 * BASE_URL=http://127.0.0.1:4321 SAMPLES=3 node scripts/measure.mjs > resultado.json
 * Com BASELINE_FILE=anterior.json, delta mostra a mediana atual menos a anterior
 * no mesmo idioma e tamanho de tela. Use as mesmas condições de rede e navegador.
 *
 * Chromium sem throttling, um contexto novo por amostra, em série. Mede a
 * abertura até 1 s após load, fontes e foto principal prontas.
 * ttfbMs, heroStartMs e heroResponseMs partem do início da navegação.
 * renderBlocking* conta apenas os recursos marcados como bloqueantes pelo
 * Chromium, exclui o próprio documento e vale null se o campo não existir.
 * bodyBytes inclui o HTML e os corpos HTTP codificados, sem cabeçalhos.
 * jsDecodedBytes soma JS externo descomprimido e executável inline no HTML.
 * As medidas com prefixo full incluem a rolagem até o encerramento.
 * longTaskMs e fullLongTaskMs somam a duração integral das tarefas longas.
 * A saída não inclui URLs, mensagens de console, cabeçalhos ou conteúdo da página.
 */
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const samples = Number(process.env.SAMPLES ?? 3);
if (!Number.isSafeInteger(samples) || samples < 1) throw new Error('SAMPLES deve ser um inteiro positivo.');
const base = URL.parse(process.env.BASE_URL);
if (!base || !['http:', 'https:'].includes(base.protocol) || base.href !== base.origin + '/') {
  throw new Error('Informe BASE_URL com a origem HTTP ou HTTPS do preview.');
}
const baseline = process.env.BASELINE_FILE
  ? JSON.parse(await readFile(process.env.BASELINE_FILE, 'utf8')) : undefined;
if (process.env.BASELINE_FILE && !Array.isArray(baseline?.cases)) {
  throw new Error('BASELINE_FILE deve ser um relatório de medição.');
}

function observe() {
  const marks = { lcpMs: null, cls: 0, longTaskMs: 0 };
  const flush = [];
  window.readLabMarks = () => {
    for (const drain of flush) drain();
    return marks;
  };
  let start = 0, last = 0, score = 0;
  function watch(type, update) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
    const observer = new PerformanceObserver(list => list.getEntries().forEach(update));
    observer.observe({ type, buffered: true });
    flush.push(() => observer.takeRecords().forEach(update));
  }
  watch('largest-contentful-paint', entry => { marks.lcpMs = entry.startTime; });
  watch('longtask', entry => { marks.longTaskMs += entry.duration; });
  watch('layout-shift', ({ startTime, value, hadRecentInput }) => {
    if (hadRecentInput) return;
    if (!score || startTime - last >= 1000 || startTime - start >= 5000) {
      start = startTime;
      score = 0;
    }
    last = startTime;
    score += value;
    marks.cls = Math.max(marks.cls, score);
  });
}

function capture() {
  const navigation = performance.getEntriesByType('navigation');
  const resources = performance.getEntriesByType('resource');
  const entries = [...navigation, ...resources];
  const blocking = 'renderBlockingStatus' in PerformanceResourceTiming.prototype
    ? resources.filter(e => e.renderBlockingStatus === 'blocking') : null;
  const hero = document.querySelector('.hero .atmosphere img').currentSrc;
  const photo = resources.find(e => e.name === hero);
  const scripts = entries.filter(e => e.initiatorType === 'script' || /\.m?js$/.test(new URL(e.name).pathname));
  const images = entries.filter(e => e.initiatorType === 'img' || /\.(avif|webp|png|jpe?g|svg)$/.test(new URL(e.name).pathname));
  const inline = [...document.scripts].filter(s => !s.src && (!s.type || /^(module|text\/javascript)$/.test(s.type)));
  const bytes = (items, key) => items.reduce((sum, item) => sum + item[key], 0);
  return {
    ...window.readLabMarks(),
    ttfbMs: navigation[0]?.responseStart ?? null,
    heroStartMs: photo?.startTime ?? null,
    heroResponseMs: photo?.responseEnd ?? null,
    renderBlockingRequests: blocking?.length ?? null,
    renderBlockingBodyBytes: blocking ? bytes(blocking, 'encodedBodySize') : null,
    fcpMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
    requests: entries.length,
    bodyBytes: bytes(entries, 'encodedBodySize'),
    imageBodyBytes: bytes(images, 'encodedBodySize'),
    decodedBytes: bytes(entries, 'decodedBodySize'),
    jsDecodedBytes: bytes(scripts, 'decodedBodySize') +
      inline.reduce((n, s) => n + new TextEncoder().encode(s.textContent).length, 0),
    fontLoaded: ['Inter', 'Newsreader'].every(name =>
      [...document.fonts].some(font => font.family.replace(/["']/g, '') === name && font.status === 'loaded')),
  };
}

async function decodedSource(img) {
  await img.decode();
  const source = new URL(img.currentSrc);
  if (!img.naturalWidth || !img.naturalHeight || source.origin !== location.origin) throw new Error('Invalid image');
  return source.pathname;
}

async function measure(browser, path, viewport) {
  const context = await browser.newContext({
    viewport, isMobile: viewport.width === 390, deviceScaleFactor: viewport.width === 390 ? 3 : 1,
    serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1' },
  });
  const errors = [];
  const encodings = new Set();
  const result = { errors };
  let stage = 'navigation';
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(45_000);
    await page.addInitScript(observe);
    page.on('pageerror', () => errors.push('pageerror'));
    page.on('console', msg => { if (msg.type() === 'error') errors.push('console.error'); });
    page.on('request', req => {
      const { origin, pathname } = new URL(req.url());
      if (origin !== base.origin) errors.push('unexpected/remote');
      if (req.method() !== 'GET') errors.push('unexpected/method');
      if (/^\/vision\/|\/(?:brief|intent|vision_bundle|pdf-lib)[.-]|\.(?:wasm|tflite)$/.test(pathname)) {
        errors.push('unexpected/project-module');
      }
      if (/^\/api\/metrics|\/metrics[.-]/.test(pathname)) errors.push('unexpected/metrics');
    });
    page.on('requestfailed', req => errors.push('requestfailed/' + req.resourceType()));
    page.on('response', res => {
      if (res.status() >= 400) errors.push(res.status() + '/' + res.request().resourceType());
      const coding = res.headers()['content-encoding'];
      if (coding) encodings.add(['br', 'gzip', 'deflate', 'zstd'].includes(coding) ? coding : 'other');
    });
    await page.goto(new URL(path, base).href);
    stage = 'load';
    const hero = await page.locator('.hero .atmosphere img').evaluate(decodedSource);
    if (!/^\/frames\/presence-[\w.-]+\.(avif|webp)$/.test(hero)) errors.push('hero/source');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    if (!await page.locator('header.site-header .brand svg').isVisible()) errors.push('header/logo');
    const compact = page.viewportSize().width <= 860;
    if (await page.locator('header.site-header a:visible').count() !== (compact ? 3 : 8)) errors.push('header/links');
    if (!await page.locator(compact ? '.mobile-menu > summary' : '.header-actions > a.header-cta[href="#aplicacoes"]').isVisible()) errors.push('header/anchor');
    if (!await page.locator('.hero .pitch h1').isVisible()) errors.push('hero/headline');
    if (!await page.locator('.hero .pitch a[href="#estudio"]').isVisible()) errors.push('hero/anchor');
    if (await page.locator('.hero .atmosphere canvas[aria-hidden=true]').count() !== 1) errors.push('hero/canvas');
    stage = 'capture';
    await page.waitForTimeout(1000);
    Object.assign(result, await page.evaluate(capture), {
      httpCompression: [...encodings].sort().join(',') || 'none',
    });
    if (!result.fontLoaded) errors.push('font/missing');
    if (result.lcpMs === null || result.fcpMs === null) errors.push('missing-paint');
    if (!Number.isFinite(result.heroResponseMs)) errors.push('hero/missing-timing');
    const sections = await page.locator('main > section').evaluateAll(items => items.map(item => item.id));
    const expected = [
      'inicio', 'manifesto', 'estudio', 'solucoes', 'engenharia', 'aplicacoes',
      'processo', 'integracoes', 'governanca', 'perguntas', 'encerramento',
    ];
    if (sections.join() !== expected.join()) errors.push('sections/order');
    if (await page.locator('img').count() !== 1) errors.push('unexpected/images');
    for (const id of expected.slice(1)) {
      stage = id;
      const section = page.locator('#' + id);
      await section.evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      if (!await section.isVisible()) errors.push(id + '/hidden');
      if (id === 'estudio' && !await section.locator('.studio-art svg').first().isVisible()) {
        errors.push('estudio/art');
      }
      if (id === 'aplicacoes') {
        const stories = await section.locator('article').all();
        if (stories.length !== 3) errors.push('aplicacoes/count');
        for (const story of stories) {
          await story.scrollIntoViewIfNeeded();
          if (!await story.locator('svg:visible').count()) errors.push('aplicacoes/art');
        }
      }
      if (id === 'encerramento' && !await section.locator('.signature svg').first().isVisible()) {
        errors.push('encerramento/art');
      }
      if (id === 'perguntas') {
        // A entrada escalonada começa com opacidade zero. Verifique as perguntas
        // antes de sair da seção, sem desativar ou encurtar a animação.
        stage = 'faq/content';
        // A última pergunta pode ficar abaixo da dobra em telas mais baixas.
        await section.locator('details').last().scrollIntoViewIfNeeded();
        await page.waitForFunction(() => {
          const items = [...document.querySelectorAll('#perguntas details')];
          return items.length === 7 && items.every(item => {
            const question = item.querySelector('summary');
            const answer = item.querySelector('p');
            return !item.open && question?.textContent.trim() && answer?.textContent.trim()
              && question.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          });
        }, undefined, { timeout: 5_000 });
      }
    }
    stage = 'full';
    await page.waitForTimeout(350);
    const full = await page.evaluate(capture);
    Object.assign(result, {
      fullCls: full.cls,
      fullLongTaskMs: full.longTaskMs,
      fullRequests: full.requests,
      fullBodyBytes: full.bodyBytes,
      fullImageBodyBytes: full.imageBodyBytes,
      fullJsDecodedBytes: full.jsDecodedBytes,
    });
  } catch {
    errors.push(stage + '/failed');
  } finally {
    await context.close();
  }
  return result;
}

function median(series) {
  const values = series.filter(Number.isFinite).sort((a, b) => a - b);
  if (!values.length) return null;
  const mid = Math.floor(values.length / 2);
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
}

const browser = await chromium.launch();
const report = { chromium: browser.version(), samples, cases: [] };
try {
  for (const path of ['/', '/en/']) {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const runs = [];
      for (let i = 0; i < samples; i++) runs.push(await measure(browser, path, viewport));
      const metrics = ['lcpMs', 'cls', 'fcpMs', 'ttfbMs', 'heroStartMs', 'heroResponseMs', 'longTaskMs',
        'renderBlockingRequests', 'renderBlockingBodyBytes',
        'requests', 'bodyBytes', 'decodedBytes', 'jsDecodedBytes', 'imageBodyBytes',
        'fullCls', 'fullLongTaskMs', 'fullRequests', 'fullBodyBytes', 'fullImageBodyBytes', 'fullJsDecodedBytes'];
      const medians = Object.fromEntries(metrics.map(key => [key, median(runs.map(run => run[key]))]));
      const entry = { path, viewport, medians, runs };
      if (baseline) {
        const previous = baseline.cases.find(item => item.path === path &&
          item.viewport?.width === viewport.width && item.viewport?.height === viewport.height);
        if (!previous?.medians) throw new Error('Falta um caso equivalente em BASELINE_FILE.');
        entry.delta = Object.fromEntries(metrics
          .filter(key => Number.isFinite(medians[key]) && Number.isFinite(previous.medians[key]))
          .map(key => [key, medians[key] - previous.medians[key]]));
      }
      report.cases.push(entry);
      if (runs.some(run => run.errors.length)) process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(report, null, 2));
