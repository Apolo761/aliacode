// Private service binding. Pages owns persistence, rate limits and deduplication.
const endpoint = 'https://mailer.internal/projetos';
const maxBytes = 16 * 1024;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fields = new Set(['id', 'name', 'email', 'company', 'phone', 'project', 'locale', 'service']);
const topics = new Map([
  ['geral', 'Software sob medida'],
  ['sistemas', 'Integração de sistemas'],
  ['visao', 'Visão computacional'],
  ['previsao', 'Previsão de demanda'],
  ['documentos', 'Leitura de documentos'],
  ['voz', 'Agentes de voz'],
]);

function validReplyTo(value) {
  const [local, host, extra] = value.split('@');
  if (!local || !host || extra !== undefined || local.length > 64 || value.length > 254) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
      || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = host.split('.');
  return labels.length > 1 && labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

function valid(data, key) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (Object.keys(data).some(k => !fields.has(k))) return false;
  const { id, name, email, company = '', phone = '', project, locale, service } = data;
  if (typeof id !== 'string' || !uuid.test(id) || id !== key) return false;
  if (!topics.has(service) || !['pt-BR', 'en'].includes(locale)) return false;
  if ([name, email, company, phone].some(s =>
    typeof s !== 'string' || s !== s.trim() || /[\p{Cc}\u2028\u2029]/u.test(s))) return false;
  if (name.length < 2 || name.length > 100 || !/\p{L}/u.test(name) || !validReplyTo(email)) return false;
  if (company.length > 120 || phone.length > 30) return false;
  if (phone && (!/^\+?[\d ().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 7)) return false;
  return typeof project === 'string' && project.trim().length >= 10 && project.length <= 2000
    && !/\p{Cc}/u.test(project.replace(/[\n\t]/g, ''));
}

function notification(data) {
  const topic = topics.get(data.service);
  const lines = [
    'Solicitação recebida pelo site da AliaCode',
    '',
    'Referência: ' + data.id,
    'Serviço: ' + topic,
    'Idioma: ' + data.locale,
    '',
    'Nome: ' + data.name,
    'E-mail: ' + data.email,
  ];
  if (data.company) lines.push('Empresa: ' + data.company);
  if (data.phone) lines.push('Telefone: ' + data.phone);
  lines.push('', 'Descrição enviada pelo visitante', '', data.project);
  return {
    from: 'site@projetos.aliacode.com',
    to: 'contato@aliacode.com',
    replyTo: data.email,
    subject: 'AliaCode | Novo projeto · ' + topic,
    text: lines.join('\n'),
  };
}

function reply(status) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    if (request.url !== endpoint) return reply(404);
    if (request.method !== 'POST') return reply(405);
    const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') return reply(415);
    if (Number(request.headers.get('Content-Length')) > maxBytes) return reply(413);
    let data;
    try {
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > maxBytes) return reply(413);
      data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
      return reply(400);
    }
    if (!valid(data, request.headers.get('Idempotency-Key'))) return reply(400);
    if (!env.PROJECT_EMAIL?.send) return reply(503);
    try {
      const result = await env.PROJECT_EMAIL.send(notification(data));
      return reply(typeof result?.messageId === 'string' && result.messageId.trim() ? 202 : 502);
    } catch {
      // Do not expose provider exceptions or submitted data in logs or responses.
      return reply(502);
    }
  },
};
