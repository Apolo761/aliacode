import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../../functions/api/metrics.js';
import { campaignSource, isMetric } from '../../src/lib/metrics-schema.js';

const origin = 'https://aliacode.com';
const sample = { event: 'page', locale: 'pt-BR', scenario: 'none', source: 'untagged', consent: true };
const migration = readFileSync(new URL('../../migrations/0001_site_metrics.sql', import.meta.url), 'utf8');

function post(env, payload = sample, options = {}) {
  const { method = 'POST', headers = {}, suffix = '', body = JSON.stringify(payload) } = options;
  const request = new Request(origin + '/api/metrics' + suffix, {
    method, headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: method === 'GET' ? null : body, duplex: 'half',
  });
  return onRequest({ request, env });
}

function database(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(migration);
  db.exec(migration); // Safe to apply twice.
  const env = {
    PUBLIC_METRICS_ENABLED: 'true',
    METRICS_DB: {
      prepare(sql) {
        const statement = db.prepare(sql);
        return { bind: (...params) => ({ run: () => ({ success: statement.run(...params).changes === 1 }) }) };
      },
    },
  };
  const rows = () => db.prepare('SELECT * FROM site_metrics').all().map(row => ({ ...row }));
  return { rows, env, db };
}

test('stays disabled without both an explicit environment flag and the D1 binding', async t => {
  const { env, rows } = database(t);
  for (const config of [{}, { PUBLIC_METRICS_ENABLED: 'true' }, { METRICS_DB: env.METRICS_DB },
    { ...env, PUBLIC_METRICS_ENABLED: 'false' }]) {
    assert.equal((await post(config)).status, 404);
  }
  assert.deepEqual(rows(), []);
});

test('only accepts same-origin POSTs with no DNT, GPC or query parameters', async t => {
  const { env, rows } = database(t);
  const get = await post(env, sample, { method: 'GET' });
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('Allow'), 'POST');
  assert.equal(get.headers.get('Cache-Control'), 'no-store');
  assert.equal(get.headers.has('Access-Control-Allow-Origin'), false);
  for (const headers of [{ Origin: '' }, { Origin: 'null' }, { Origin: 'https://www.aliacode.com' },
    { 'Sec-Fetch-Site': 'cross-site' }, { DNT: '1' }, { 'Sec-GPC': '1' }]) {
    assert.equal((await post(env, sample, { headers })).status, 403);
  }
  assert.equal((await post(env, sample, { suffix: '?utm_source=google' })).status, 400);
  assert.deepEqual(rows(), []);
});

test('limits the actual bytes read even without a reliable Content-Length', async t => {
  const { env, rows } = database(t);
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(150));
      controller.enqueue(new Uint8Array(107));
      controller.close();
    },
  });
  for (const [status, options] of [
    [415, { headers: { 'Content-Type': 'text/plain' } }],
    [413, { headers: { 'Content-Length': '257' } }],
    [413, { body: stream }],
    [413, { body: 'é'.repeat(129), headers: { 'Content-Length': '1' } }],
    [400, { body: '{' }],
    [400, { body: null }],
    [400, { body: new Uint8Array([0xff]) }],
  ]) assert.equal((await post(env, sample, options)).status, status);
  assert.deepEqual(rows(), []);
});

test('requires explicit consent and rejects unknown values, fields and combinations', async t => {
  const { env, rows } = database(t);
  const invalid = [
    { consent: false }, { consent: 'true' }, { consent: undefined }, { locale: 'pt' },
    { source: 'free-text' }, { event: 'unknown' }, { event: ['page'] }, { event: 'scenario' },
    { event: 'estimate', scenario: 'custom' }, { scenario: 'operacao' },
    { visitorId: 1 }, { input: 'private' }, { minutes: 5 }, { day: '2026-01-01' },
  ];
  for (const payload of [null, [], {}, true, ...invalid.map(item => ({ ...sample, ...item }))]) {
    assert.equal((await post(env, payload)).status, 400);
  }
  assert.deepEqual(rows(), []);
});

test('classifies a single campaign source and never sends arbitrary UTM values', () => {
  assert.equal(campaignSource('?customer=private'), 'untagged');
  assert.equal(campaignSource('?utm_source=+LiNkEdIn+&utm_id=private'), 'linkedin');
  assert.equal(campaignSource('?utm_source=google&utm_source=meta'), 'other');
  assert.equal(campaignSource('?utm_source=unknown%40example.com'), 'other');
  assert.equal(campaignSource('?utm_source='), 'other');
  for (const event of ['page', 'nav', 'hero', 'language', 'faq', 'closing']) {
    assert.ok(isMetric({ ...sample, event }));
  }
  for (const event of ['segment', 'scenario', 'exception', 'solution', 'estimate', 'share', 'download']) {
    for (const scenario of ['atendimento', 'operacao', 'conhecimento']) {
      assert.ok(isMetric({ ...sample, event, scenario }));
    }
  }
});

test('accepts every project event for the seven project areas and keeps the previous contract disjoint', async t => {
  const { env, rows } = database(t);
  const events = ['project', 'solution', 'refine', 'share', 'download', 'demo'];
  const areas = ['sales', 'support', 'documents', 'knowledge', 'forecast', 'scheduling', 'vision'];
  for (const scenario of areas) {
    for (const event of events) {
      assert.equal((await post(env, { ...sample, scenario, event })).status, 204);
    }
    for (const event of ['page', 'nav', 'hero', 'closing', 'language', 'faq', 'segment', 'scenario', 'estimate', 'exception']) {
      assert.equal(isMetric({ ...sample, scenario, event }), false);
    }
  }
  for (const event of events) {
    assert.equal(isMetric({ ...sample, event }), false);
    assert.equal(isMetric({ ...sample, event, scenario: 'sales', consent: false }), false);
  }
  for (const event of ['project', 'refine', 'demo']) {
    for (const scenario of ['operacao', 'atendimento', 'conhecimento']) {
      assert.equal(isMetric({ ...sample, event, scenario }), false);
    }
  }
  assert.equal(rows().length, areas.length * events.length);
});

test('rejects private project fields, image data, identifiers and arbitrary classifications before any D1 write', async t => {
  const { env, rows } = database(t);
  const demo = { ...sample, event: 'demo', scenario: 'vision' };
  for (const extra of [
    { text: 'private' }, { prompt: 'private' }, { company: 'Example' }, { systems: ['Example'] },
    { volume: 120 }, { confidence: 0.98 }, { image: 'data:image/png;base64,aGVsbG8=' },
    { filename: 'private.png' }, { label: 'private' }, { scenario: 'vision ' }, { scenario: 'custom' },
    { scenario: 5 }, { source: 'contact@example.com' }, { consent: false },
  ]) assert.equal((await post(env, { ...demo, ...extra })).status, 400);
  assert.deepEqual(rows(), []);
});

test('upserts daily totals and separates each dimension without storing request metadata', async t => {
  const { env, rows } = database(t);
  const headers = { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json; charset=utf-8',
    'User-Agent': 'test', 'CF-Connecting-IP': '192.0.2.1', Cookie: 'unused=value' };
  const estimator = { ...sample, event: 'estimate', scenario: 'operacao' };
  for (const payload of [estimator, estimator, { ...estimator, locale: 'en' }, { ...estimator, source: 'google' },
    { ...estimator, scenario: 'conhecimento' }, { ...estimator, event: 'segment' }]) {
    const result = await post(env, payload, { headers });
    assert.equal(result.status, 204);
    assert.equal(await result.text(), '');
  }
  const totals = rows();
  assert.equal(totals.length, 5);
  assert.equal(totals.reduce((sum, row) => sum + row.total, 0), 6);
  assert.deepEqual(totals.find(row => row.total === 2), {
    day: new Date().toISOString().slice(0, 10), locale: 'pt-BR', event: 'estimate',
    source: 'untagged', scenario: 'operacao', total: 2,
  });
});

test('the write budget recovers each minute and does not count rejected payloads', async t => {
  const { env, rows } = database(t);
  let clock = 60_000;
  t.mock.method(Date, 'now', () => clock);
  assert.equal((await post(env, { ...sample, consent: false })).status, 400);
  for (let count = 0; count < 600; count++) assert.equal((await post(env)).status, 204);
  const limited = await post(env);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  assert.equal(rows()[0].total, 600);
  clock += 60_000;
  assert.equal((await post(env)).status, 204);
  assert.equal(rows()[0].total, 601);
});

test('28-day report handles multiple areas, sources, missing denominators and UTC boundaries', t => {
  const { db } = database(t);
  const report = readFileSync(new URL('../../scripts/engagement.sql', import.meta.url), 'utf8');
  db.exec(`
    INSERT INTO site_metrics VALUES
      (date('now'), 'pt-BR', 'page', 'none', 'google', 8),
      (date('now', '-27 days'), 'pt-BR', 'page', 'none', 'google', 2),
      (date('now', '-28 days'), 'pt-BR', 'page', 'none', 'google', 20),
      (date('now'), 'pt-BR', 'download', 'operacao', 'google', 3),
      (date('now'), 'pt-BR', 'exception', 'operacao', 'google', 7),
      (date('now'), 'pt-BR', 'estimate', 'atendimento', 'google', 2),
      (date('now'), 'pt-BR', 'download', 'operacao', 'partner', 1),
      (date('now'), 'en', 'page', 'none', 'google', 5),
      (date('now'), 'en', 'solution', 'operacao', 'google', 2);
  `);
  const rows = db.prepare(report).all();
  assert.equal(rows.length, 4);
  assert.equal(rows[0].opted_in_page_views, 10);
  assert.equal(rows[0].exception_tests, 7);
  assert.equal(rows[0].pdf_per_100_opted_in_views, 30);
  assert.equal(rows.find(row => row.source === 'partner').pdf_per_100_opted_in_views, null);
  assert.equal(rows.find(row => row.scenario === 'atendimento').estimate_edits, 2);
  assert.equal(rows.find(row => row.locale === 'en').solution_clicks, 2);
});

test('database failures return no details', async () => {
  for (const run of [() => ({ success: false }), () => { throw new Error('private detail'); }]) {
    const METRICS_DB = { prepare: () => ({ bind: () => ({ run }) }) };
    const response = await post({ PUBLIC_METRICS_ENABLED: 'true', METRICS_DB });
    assert.equal(response.status, 503);
    assert.equal(await response.text(), '');
  }
});
