import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from './worker.mjs';

const endpoint = 'https://mailer.internal/projetos';
const visitor = {
  id: '770098ea-c067-40d1-a565-39f1070fb2ab',
  locale: 'pt-BR', service: 'sistemas', name: 'Pessoa fictícia',
  email: 'reader+pilot@example.invalid', company: 'Exemplo', phone: '+55 (11) 0000-0000',
  project: 'Automatizar pedidos.\nConferir o estoque.',
};

function post(data = visitor, url = endpoint, headers = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': visitor.id, ...headers },
    body: JSON.stringify(data),
  });
}

test('worker has a single restricted binding and no public entry point', () => {
  const config = JSON.parse(readFileSync(new URL('./wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.observability.enabled, false);
  assert.deepEqual(config.routes, []);
  assert.deepEqual(config.send_email, [{ name: 'PROJECT_EMAIL', destination_address: 'contato@aliacode.com' }]);
});

test('accepted notifications use the fixed envelope, validated Reply-To and plain text', async () => {
  const captured = [];
  const env = { PROJECT_EMAIL: { async send(message) {
    captured.push(message);
    return { messageId: 'binding-fixture' };
  } } };
  for (const service of ['geral', 'sistemas', 'visao', 'previsao', 'documentos', 'voz']) {
    const include = service === 'sistemas';
    const data = { ...visitor, service, locale: include ? 'pt-BR' : 'en',
      company: include ? visitor.company : '', phone: include ? visitor.phone : '' };
    const r = await worker.fetch(post(data), env);
    assert.equal(r.status, 202);
    assert.equal(await r.text(), '');
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    const m = captured.at(-1);
    assert.deepEqual(Object.keys(m).sort(), ['from', 'replyTo', 'subject', 'text', 'to']);
    assert.equal(m.to, 'contato@aliacode.com');
    assert.equal(m.from, 'site@projetos.aliacode.com');
    assert.equal(m.replyTo, visitor.email);
    for (const field of ['id', 'name', 'email', 'project', 'locale']) assert.ok(m.text.includes(data[field]));
    assert.ok(!m.subject.includes(data.name) && !m.subject.includes(data.email));
    assert.equal(m.text.includes('Telefone:'), include);
    assert.equal(m.text.includes('Empresa:'), include);
  }
  assert.equal(captured.length, 6);
});

test('invalid envelope, unsupported fields and malformed requests never call the binding', async () => {
  let calls = 0;
  const env = { PROJECT_EMAIL: { send() { calls++; } } };
  for (const patch of [
    { id: 'bad' }, { id: '5b78cda4-3e95-4ff2-adce-f15879226366' },
    { email: 'a@example.com\r\nBcc: victim@example.com' }, { email: 'a@@b.com' },
    { email: 'a..b@example.com' }, { email: 'x@-example.com' }, { email: 'test@test.c,second@example.com' },
    { phone: '1111' }, { company: '\u2028fake' }, { company: 'a'.repeat(121) },
    { service: 'toString' }, { locale: 'pt' }, { name: 'a' }, { name: 'x'.repeat(101) },
    { project: 'short' }, { project: 'a'.repeat(2001) }, { project: 'a'.repeat(30) + '\x00' },
    { project: 0 }, { company: null }, { name: [] }, { to: visitor.email }, { cc: visitor.email },
  ]) assert.equal((await worker.fetch(post({ ...visitor, ...patch }), env)).status, 400);
  for (const [request, status] of [
    [new Request(endpoint), 405],
    [post(visitor, 'https://other.invalid/projetos'), 404],
    [post(visitor, endpoint + '?a'), 404],
    [post(visitor, endpoint, { 'Content-Type': 'text/plain' }), 415],
    [post(visitor, endpoint, { 'Idempotency-Key': '' }), 400],
    [new Request(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' }), 400],
    [post(null), 400], [post('x'.repeat(17000)), 413],
  ]) assert.equal((await worker.fetch(request, env)).status, status);
  assert.equal(calls, 0);
});

test('provider failures and ambiguous receipts never look successful or leak details', async () => {
  assert.equal((await worker.fetch(post(), {})).status, 503);
  for (const send of [async () => { throw new Error(visitor.email); }, async () => null,
    async () => ({}), async () => ({ messageId: ' ' })]) {
    const response = await worker.fetch(post(), { PROJECT_EMAIL: { send } });
    assert.equal(response.status, 502);
    assert.equal(await response.text(), '');
  }
});
