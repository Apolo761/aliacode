/**
 * Laboratório na VPS, com o preview já ativo. Repita nas duas versões.
 * BASE_URL=http://127.0.0.1:4321 SAMPLES=3 node scripts/measure.mjs > resultado.json
 *
 * Chromium sem throttling, um contexto novo por amostra, em série. Mede a
 * abertura até 1 s após load, fonte e foto principal prontas, antes da interação.
 * bodyBytes inclui o HTML e os corpos HTTP codificados, sem cabeçalhos.
 * jsDecodedBytes soma JS externo descomprimido e executável inline no HTML.
 * clickMs é o Event Timing de criar projeto, disponível a partir de 16 ms.
 * A mediana dessa duração usa apenas os cliques observados. Não mede INP de campo.
 * projectReadyMs vai do clique ao primeiro frame com o projeto aberto,
 * incluindo a execução local do classificador. projectJsDecodedBytes registra
 * o JS adicional desde o preenchimento do pedido, separado da abertura.
 * As fotos do estúdio e do laboratório são verificadas após as medições.
 * A saída não inclui URLs, mensagens de console, cabeçalhos ou conteúdo da página.
 */
import { chromium } from '@playwright/test';

const samples = Number(process.env.SAMPLES ?? 3);
if (!Number.isSafeInteger(samples) || samples < 1) throw new Error('SAMPLES deve ser um inteiro positivo.');
const base = URL.parse(process.env.BASE_URL);
if (!base || !['http:', 'https:'].includes(base.protocol) || base.href !== base.origin + '/') {
  throw new Error('Informe BASE_URL com a origem HTTP ou HTTPS do preview.');
}

function observe() {
  const marks = { lcpMs: null, cls: 0, clickMs: null, projectReadyMs: null };
  window.labMarks = marks;
  let start = 0, last = 0, score = 0;
  function watch(type, update) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
    const observer = new PerformanceObserver(list => list.getEntries().forEach(update));
    observer.observe({ type, buffered: true, ...(type === 'event' && { durationThreshold: 16 }) });
  }
  watch('largest-contentful-paint', entry => { marks.lcpMs = entry.startTime; });
  watch('event', entry => {
    if (entry.name === 'click' && entry.target?.closest?.('[data-create]')) marks.clickMs = entry.duration;
  });
  document.addEventListener('click', event => {
    if (!event.target.closest?.('[data-create]')) return;
    const start = performance.now();
    requestAnimationFrame(function ready() {
      if (document.querySelector('#projeto[data-intent]:not([hidden])')) {
        marks.projectReadyMs = performance.now() - start;
      } else requestAnimationFrame(ready);
    });
  }, true);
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
  const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
  const scripts = entries.filter(e => e.initiatorType === 'script' || /\.m?js$/.test(new URL(e.name).pathname));
  const inline = [...document.scripts].filter(s => !s.src && (!s.type || /^(module|text\/javascript)$/.test(s.type)));
  const bytes = (items, key) => items.reduce((sum, item) => sum + item[key], 0);
  const inter = [...document.fonts].some(f => f.family.replace(/["']/g, '').toLowerCase() === 'inter' && f.status === 'loaded');
  return {
    ...window.labMarks,
    fcpMs: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
    requests: entries.length,
    bodyBytes: bytes(entries, 'encodedBodySize'),
    decodedBytes: bytes(entries, 'decodedBodySize'),
    jsDecodedBytes: bytes(scripts, 'decodedBodySize') +
      inline.reduce((n, s) => n + new TextEncoder().encode(s.textContent).length, 0),
    interLoaded: inter && document.fonts.check('400 16px Inter', 'Ação'),
  };
}

async function decodedSource(img) {
  await img.decode();
  return new URL(img.currentSrc).pathname;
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
    page.setDefaultTimeout(15_000);
    await page.addInitScript(observe);
    page.on('pageerror', () => errors.push('pageerror'));
    page.on('console', msg => { if (msg.type() === 'error') errors.push('console.error'); });
    page.on('request', req => {
      const { pathname } = new URL(req.url());
      if (/^\/vision\/|\/(?:brief|vision_bundle|pdf-lib)[.-]|\.(?:wasm|tflite)$/.test(pathname)) {
        errors.push('unexpected/vision-or-pdf');
      }
      if (stage !== 'input' && stage !== 'interaction' && /\/intent[.-]/.test(pathname)) errors.push('unexpected/classifier');
      if (pathname === '/api/metrics') errors.push('unexpected/metrics');
    });
    page.on('requestfailed', req => errors.push('requestfailed/' + req.resourceType()));
    page.on('response', res => {
      if (res.status() >= 400) errors.push(res.status() + '/' + res.request().resourceType());
      const coding = res.headers()['content-encoding'];
      if (coding) encodings.add(['br', 'gzip', 'deflate', 'zstd'].includes(coding) ? coding : 'other');
    });
    await page.goto(new URL(path, base).href);
    stage = 'load';
    const hero = await page.locator('.avenue img').evaluate(decodedSource);
    const candidates = viewport.width <= 700 ? ['/frames/avenida-m-1.avif'] : ['/frames/avenida-s-1.avif', '/frames/avenida-1.avif'];
    if (!candidates.includes(hero)) errors.push('hero/source');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForTimeout(1000);
    Object.assign(result, await page.evaluate(capture), {
      httpCompression: [...encodings].sort().join(',') || 'none',
    });
    if (!result.interLoaded) errors.push('font/inter');
    if (result.lcpMs === null || result.fcpMs === null) errors.push('missing-paint');
    stage = 'input';
    const challenge = path === '/' ? 'Quero agendar consultas pelo WhatsApp' : 'Book appointments via WhatsApp';
    await page.locator('#challenge').fill(challenge);
    stage = 'interaction';
    await page.locator('[data-create]').click();
    const project = page.locator('#projeto[data-intent="scheduling"]');
    await project.locator('[data-project-title]').waitFor({ state: 'visible' });
    await page.waitForTimeout(350);
    const after = await page.evaluate(capture);
    result.clickMs = after.clickMs;
    result.projectReadyMs = after.projectReadyMs;
    result.projectJsDecodedBytes = after.jsDecodedBytes - result.jsDecodedBytes;
    if (!Number.isFinite(result.projectReadyMs)) errors.push('project/missing-timing');
    if (result.projectJsDecodedBytes <= 0) errors.push('project/missing-classifier');
    const steps = await project.locator('[data-step]').allTextContents();
    if (steps.length !== 3 || steps.some(step => !step.trim())) errors.push('project/steps');
    if (await project.locator('[data-problem]').textContent() !== challenge) errors.push('project/request');
    if (await project.locator('#project-type').inputValue() !== 'scheduling') errors.push('project/type');
    if (page.url() !== new URL(path + '?ai=scheduling#projeto', base).href) errors.push('project/url');
    for (const [name, selector, source] of [
      ['studio', '#aplicacoes picture img', '/frames/studio-1.avif'],
      ['lab', '#laboratorio img#preview', '/ai/logistics-v1.webp'],
    ]) {
      stage = name;
      const image = page.locator(selector);
      await image.scrollIntoViewIfNeeded();
      await page.waitForFunction(target => document.querySelector(target)?.complete, selector);
      if (await image.evaluate(decodedSource) !== source) errors.push(name + '/source');
    }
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
      const metrics = ['lcpMs', 'cls', 'fcpMs', 'clickMs', 'projectReadyMs', 'projectJsDecodedBytes',
        'requests', 'bodyBytes', 'decodedBytes', 'jsDecodedBytes'];
      const medians = Object.fromEntries(metrics.map(key => [key, median(runs.map(run => run[key]))]));
      const observedClicks = runs.filter(run => Number.isFinite(run.clickMs)).length;
      report.cases.push({ path, viewport, medians, observedClicks, runs });
      if (runs.some(run => run.errors.length)) process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(report, null, 2));
