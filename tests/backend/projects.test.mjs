import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../../functions/api/projetos.js';

const migration = readFileSync(new URL('../../migrations/projetos/0001_project_requests.sql', import.meta.url), 'utf8');
const origin = 'https://aliacode.com';
const sample = {
  locale: 'pt-BR', service: 'sistemas', name: 'Ana D’Ávila', email: 'ana+loja@example.com',
  company: 'Exemplo & Cia.', phone: '+55 (11) 99999-0000', project: 'Integrar a loja A + B ao ERP.', website: '',
};

function post(env, values = sample, options = {}) {
  const { method = 'POST', headers, suffix = '', waitUntil, body = new URLSearchParams(values) } = options;
  const request = new Request(origin + '/api/projetos' + suffix, {
    method, body: method === 'GET' ? null : body, duplex: 'half',
    headers: {
      Origin: origin, Accept: 'application/json', 'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', ...headers,
    },
  });
  return onRequest({ env, request, waitUntil });
}

// Run the production migration and the handler's SQL, including D1 batch atomicity.
function database(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(migration);
  const binding = {
    prepare(sql) {
      const query = db.prepare(sql);
      const bind = (...args) => ({
        run: () => /^\s*SELECT/.test(sql)
          ? { success: true, results: query.all(...args) }
          : { success: true, results: [], meta: query.run(...args) },
      });
      return { bind, ...bind() };
    },
    batch(statements) {
      db.exec('BEGIN');
      try {
        const results = statements.map(statement => statement.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const rows = () => db.prepare('SELECT * FROM project_requests ORDER BY rowid').all().map(row => ({ ...row }));
  return { env: { PROJECTS_DB: binding }, db, rows };
}

test('stores only the submitted project and delivery state, without tracking visitors', async t => {
  const { env, rows } = database(t);
  const response = await post(env, { ...sample, name: ' Ana D’Ávila ', project: ' Integrar\r\na loja A + B ao ERP. ' }, {
    headers: { DNT: '1', 'Sec-GPC': '1', 'CF-Connecting-IP': '192.0.2.11', Cookie: 'private=yes' },
  });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.match(response.headers.get('X-Robots-Tag'), /noindex/);
  assert.equal(response.headers.has('Set-Cookie'), false);
  assert.deepEqual(await response.json(), { ok: true });
  const [{ id, created_at, ...stored }] = rows();
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.match(created_at, /^\d{4}-\d{2}-\d{2} /);
  const { website, ...expected } = sample;
  assert.deepEqual(stored, {
    ...expected, project: 'Integrar\na loja A + B ao ERP.', notification_status: 'unconfigured', notified_at: null,
  });
});

test('supports all service routes, optional fields and maximum UTF-8 form sizes', async t => {
  const { env, rows } = database(t);
  const { phone, company, ...minimal } = sample;
  for (const service of ['geral', 'sistemas', 'visao', 'voz', 'documentos', 'previsao']) {
    const response = await post(env, { ...minimal, locale: 'en', service });
    assert.equal(response.status, 201);
  }
  assert.equal(rows()[0].phone, '');
  assert.equal(rows()[0].company, '');
  const email = 'a'.repeat(64) + '@' + ['b'.repeat(63), 'c'.repeat(63), 'd'.repeat(61)].join('.');
  assert.equal(email.length, 254);
  const full = { ...sample, name: '新'.repeat(100), company: '新'.repeat(120), project: '新'.repeat(2000), email };
  assert.equal((await post(env, full)).status, 201);
  assert.equal(rows().at(-1).project, full.project);
});

test('rejects other origins, methods, query parameters and unsupported encodings before persistence', async t => {
  const { env, rows } = database(t);
  const get = await post(env, sample, { method: 'GET' });
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('Allow'), 'POST');
  for (const headers of [{ Origin: 'null' }, { Origin: '' }, { Origin: 'https://www.aliacode.com' },
    { Origin: 'https://aliacode.com.example.net' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    const response = await post(env, sample, { headers });
    assert.equal(response.status, 403);
    assert.equal(response.headers.has('Access-Control-Allow-Origin'), false);
    assert.deepEqual(await response.json(), { ok: false });
  }
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(32768));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  for (const [expected, options] of [
    [400, { suffix: '?name=private' }],
    [415, { headers: { 'Content-Type': 'application/json' } }],
    [413, { headers: { 'Content-Length': '32769' } }],
    [413, { body: stream, headers: { 'Content-Length': '5' } }],
    [400, { body: null }],
    [400, { body: new Uint8Array([0xff]) }],
    [400, { body: new URLSearchParams(sample) + '&name=Bob' }],
    [400, { body: new URLSearchParams(sample) + '&%65mail=bob@example.net' }],
    [400, { body: new URLSearchParams(sample) + '&click' }],
    [400, { body: new URLSearchParams(sample).toString().replace('Integrar', '%FF') }],
  ]) assert.equal((await post(env, sample, options)).status, expected);
  assert.deepEqual(rows(), []);
});

test('validates each field, rejects header injection, hidden traps and unrecognized fields', async t => {
  const { env, rows } = database(t);
  for (const change of [
    { name: ' A ' }, { name: 'a'.repeat(101) }, { name: '123' }, { name: 'Alice\nBob' },
    { email: 'foo' }, { email: 'a@@example.org' }, { email: '@example.org' }, { email: 'a@local' },
    { email: 'a..b@example.org' }, { email: 'a b@example.org' }, { email: 'a@-bad.org' },
    { email: 'a'.repeat(65) + '@example.org' }, { email: 'a@example.org\r\nBcc: other@example.org' },
    { company: 'c'.repeat(121) }, { company: 'Company\u0000' }, { phone: 'abcdefghi' },
    { phone: '1'.repeat(31) }, { phone: '++5555555' }, { project: '123456789 ' },
    { project: 'a'.repeat(2001) }, { project: 'bad\u0000data abc' }, { locale: 'fr' },
    { service: 'unknown' }, { website: 'https://test.invalid' }, { recipient: 'other@example.com' },
    { constructor: 'private' }, { notification_status: 'accepted' },
  ]) assert.equal((await post(env, { ...sample, ...change })).status, 400);
  for (const field of ['locale', 'service', 'name', 'email', 'project']) {
    const data = { ...sample };
    delete data[field];
    assert.equal((await post(env, data)).status, 400);
  }
  assert.deepEqual(rows(), []);
});

test('native HTML success and error pages are localized, private and safe to render', async t => {
  const { env } = database(t);
  const options = { headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' } };
  for (const locale of ['pt-BR', 'en']) {
    const values = { ...sample, locale, project: '<script>privateFormData</script>' };
    const response = await post(env, values, options);
    assert.equal(response.status, 201);
    assert.match(response.headers.get('Content-Type'), /text\/html/);
    assert.equal(response.headers.get('Content-Language'), locale);
    assert.match(response.headers.get('Content-Security-Policy'), /default-src 'none'/);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${locale}">`));
    assert.match(html, /<main>.*<h1>.*<\/h1>/s);
    assert.doesNotMatch(html, /privateFormData|<script|example\.com/);
    const error = await post(env, { ...values, email: 'invalid' }, options);
    assert.equal(error.status, 400);
    assert.equal(error.headers.get('Cache-Control'), 'no-store');
    const page = await error.text();
    assert.match(page, /noindex/);
    assert.ok(page.includes(`href="${locale === 'en' ? '/en/' : '/'}#projeto"`));
    assert.match(page, /mailto:contato@aliacode\.com/);
    assert.doesNotMatch(page, /privateFormData/);
  }
});

test('persists before notifying, sends once on concurrent retries and lets the same person send a new project', async t => {
  const { env, db, rows } = database(t);
  const jobs = [];
  const calls = [];
  env.PROJECT_MAILER = {
    async fetch(request) {
      calls.push({ request, pending: rows().at(-1).notification_status });
      return new Response(null, { status: 202 });
    },
  };
  const options = { waitUntil: task => jobs.push(task) };
  const responses = await Promise.all([post(env, sample, options), post(env, sample, options)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201]);
  for (const response of responses) assert.deepEqual(await response.json(), { ok: true });
  assert.equal(jobs.length, 1);
  await Promise.all(jobs);
  assert.equal(rows().length, 1);
  assert.equal(calls.length, 1);
  const [{ request, pending }] = calls;
  assert.equal(pending, 'pending');
  assert.equal(request.url, 'https://mailer.internal/projetos');
  assert.equal(request.method, 'POST');
  const [row] = rows();
  assert.equal(row.notification_status, 'accepted');
  assert.ok(row.notified_at);
  assert.equal(request.headers.get('Idempotency-Key'), row.id);
  const { website, ...expected } = sample;
  assert.deepEqual(await request.json(), { id: row.id, ...expected });
  assert.equal((await post(env, { ...sample, email: sample.email.toUpperCase() })).status, 200);
  assert.equal((await post(env, { ...sample, project: 'Um novo projeto de integração.' })).status, 201);
  db.exec("UPDATE project_requests SET created_at = datetime('now', '-2 hours')");
  assert.equal((await post(env)).status, 201);
  assert.equal(rows().length, 3);
  assert.equal(calls.length, 3);
});

test('database failures never fall back to metrics, claim success or notify', async t => {
  const { env, rows, db } = database(t);
  let calls = 0;
  const mailer = { fetch: () => { calls++; } };
  const broken = { ...env.PROJECTS_DB, batch: async () => [{ success: false }, { success: false }] };
  db.exec('DROP TABLE project_requests');
  for (const binding of [undefined, broken, env.PROJECTS_DB]) {
    const response = await post({ PROJECTS_DB: binding, METRICS_DB: env.PROJECTS_DB, PROJECT_MAILER: mailer });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { ok: false });
  }
  assert.equal(calls, 0);
  db.exec(migration);
  assert.equal((await post({ METRICS_DB: env.PROJECTS_DB })).status, 503);
  assert.deepEqual(rows(), []);
});

test('mailer rejection, transport errors and notification status failures cannot discard the request', async t => {
  const { env, rows, db } = database(t);
  for (const fetch of [() => new Response('Mailer unavailable', { status: 503 }), () => { throw new Error('offline'); }]) {
    env.PROJECT_MAILER = { fetch };
    const response = await post(env, { ...sample, project: sample.project + rows().length });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(rows().at(-1).notification_status, 'failed');
    assert.equal(rows().at(-1).notified_at, null);
  }
  db.exec("CREATE TRIGGER fail_status BEFORE UPDATE ON project_requests BEGIN SELECT RAISE(ABORT, 'offline'); END");
  env.PROJECT_MAILER = { fetch: () => new Response(null, { status: 204 }) };
  assert.equal((await post(env)).status, 201);
  assert.equal(rows().length, 3);
  assert.equal(rows().at(-1).notification_status, 'pending');
});

test('limits bursts without persisting network identifiers and resets each minute', async t => {
  const { env, rows } = database(t);
  let now = 60_000;
  t.mock.method(Date, 'now', () => now);
  const send = (n, ip = '192.0.2.10') => post(env, { ...sample, project: sample.project + n }, {
    headers: { 'CF-Connecting-IP': ip },
  });
  for (let n = 0; n < 6; n++) assert.equal((await send(n)).status, 201);
  const limited = await send(6);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '60');
  assert.equal((await send(7, '192.0.2.12')).status, 201);
  now += 60_000;
  assert.equal((await send(8)).status, 201);
  assert.doesNotMatch(JSON.stringify(rows()), /192\.0\.2/);
});

test('D1 limits notifications to 60 attempts per UTC day without dropping requests', async t => {
  const { env, db, rows } = database(t);
  assert.equal((await post(env)).status, 201);
  const insert = db.prepare(`INSERT INTO project_requests
    (id, locale, service, name, email, project, notification_status)
    VALUES (?, 'pt-BR', 'geral', 'Ana', 'ana@example.org', 'Sample project', ?)`);
  for (let i = 0; i < 59; i++) insert.run(String(i), ['accepted', 'failed', 'pending'][i % 3]);
  let calls = 0;
  env.PROJECT_MAILER = { fetch: () => { calls++; return new Response(null, { status: 202 }); } };
  const send = topic => post(env, { ...sample, project: 'Project request ' + topic });
  const results = await Promise.all([send('A'), send('B')]);
  assert.deepEqual(results.map(response => response.status), [201, 201]);
  assert.equal(rows().length, 62);
  assert.deepEqual(rows().slice(-2).map(r => r.notification_status).sort(), ['accepted', 'pending']);
  assert.equal(calls, 1);
  assert.equal((await send('B')).status, 200);
  assert.equal((await send('C')).status, 201);
  assert.equal(calls, 1);
  assert.equal(rows().at(-1).notification_status, 'pending');
  assert.equal(rows().at(-1).notified_at, null);
  db.exec("UPDATE project_requests SET created_at = datetime('now', '-1 day')");
  assert.equal((await send('D')).status, 201);
  assert.equal(rows().at(-1).notification_status, 'accepted');
  assert.equal(calls, 2);
});
