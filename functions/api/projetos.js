const maxBytes = 32 * 1024;
const fields = new Set(['locale', 'service', 'name', 'email', 'company', 'phone', 'project', 'website']);
const services = new Set(['geral', 'sistemas', 'visao', 'voz', 'documentos', 'previsao']);
const mediaType = 'application/x-www-form-urlencoded';

const messages = {
  'pt-BR': {
    success: 'Recebemos sua solicitação.',
    saved: 'Seu projeto foi registrado na AliaCode. Nossa equipe poderá responder pelo e-mail informado.',
    error: 'Não foi possível concluir o envio.',
    invalid: 'Volte ao formulário e confira o nome, o e-mail, o telefone e a descrição do projeto.',
    busy: 'Aguarde um minuto antes de tentar novamente.',
    unavailable: 'Tente novamente em alguns instantes.',
    contact: 'Se preferir, escreva para',
    back: 'Voltar ao formulário',
    home: 'Voltar à AliaCode',
    path: '/',
  },
  en: {
    success: 'We received your request.',
    saved: 'AliaCode has saved your project details. Our team can reply to the email address you provided.',
    error: 'We couldn’t complete your request.',
    invalid: 'Go back to the form and check your name, email address, phone number and project description.',
    busy: 'Please wait a minute before trying again.',
    unavailable: 'Please try again in a few moments.',
    contact: 'You can also email us at',
    back: 'Back to the form',
    home: 'Back to AliaCode',
    path: '/en/',
  },
};

// The native form gets a standalone, localized page without echoing any submitted data.
function reply(status, locale, json) {
  const ok = status === 201 || status === 200;
  const headers = {
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Language': locale,
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  };
  if (status === 405) headers.Allow = 'POST';
  if (status === 429) headers['Retry-After'] = '60';
  if (json) return Response.json({ ok }, { status, headers });

  const copy = messages[locale];
  const title = ok ? copy.success : copy.error;
  const detail = ok ? copy.saved : status === 429 ? copy.busy : status === 503 ? copy.unavailable : copy.invalid;
  const html = `<!doctype html>
<html lang="${locale}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${title} — AliaCode</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#080808;color:#fafafa;font:1.125rem/1.55 system-ui,sans-serif}
main{max-width:42rem;margin:auto;padding:12vh 1.5rem 3rem;overflow-wrap:anywhere}
h1{font:400 clamp(2.4rem,8vw,4rem)/1.1 Georgia,serif;letter-spacing:-.035em}
p{color:#ccc}a{color:white;text-underline-offset:.22em}
main>a{display:inline-block;margin-top:1.25rem;padding:.8rem 1.3rem;background:white;color:#111;border-radius:2rem;text-decoration:none}
a:focus-visible{outline:3px solid white;outline-offset:5px}
</style></head><body><main>
<strong>AliaCode</strong><h1>${title}</h1><p>${detail}</p>
${ok ? '' : `<p>${copy.contact} <a href="mailto:contato@aliacode.com">contato@aliacode.com</a>.</p>`}
<a href="${copy.path}${ok ? '' : '#projeto'}">${ok ? copy.home : copy.back}</a>
</main></body></html>`;
  return new Response(html, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
}

// Cap the actual byte stream even when Content-Length is missing or inaccurate.
async function readForm(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > maxBytes) {
        await reader.cancel();
        return undefined;
      }
      buffer.set(value, size);
      size += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const body = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size));
  const form = Object.create(null);
  for (const pair of body.replace(/\+/g, ' ').split('&')) {
    const separator = pair.indexOf('=');
    if (separator <= 0) return null;
    const key = decodeURIComponent(pair.slice(0, separator));
    if (!fields.has(key) || Object.hasOwn(form, key)) return null;
    form[key] = decodeURIComponent(pair.slice(separator + 1));
  }
  return form;
}

function validEmail(email) {
  const [local, domain, extra] = email.split('@');
  if (extra !== undefined || !domain || !local || local.length > 64 || email.length > 254) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)
      || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  return labels.length > 1 && labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

function validate(form) {
  if (!form || form.website || !services.has(form.service)) return null;
  const { locale, service } = form;
  if (locale !== 'pt-BR' && locale !== 'en') return null;
  const single = [form.name, form.email, form.company ?? '', form.phone ?? ''];
  if (single.some(v => typeof v !== 'string' || /[\p{Cc}\u2028\u2029]/u.test(v))) return null;
  const [name, email, company, phone] = single.map(v => v.trim().normalize('NFC'));
  const project = (form.project ?? '').replace(/\r\n?/g, '\n').trim().normalize('NFC');
  if (name.length < 2 || name.length > 100 || !/\p{L}/u.test(name) || !validEmail(email)) return null;
  if (company.length > 120 || phone.length > 30) return null;
  if (phone && (!/^\+?[\d ().-]+$/.test(phone) || phone.replace(/\D/g, '').length < 7)) return null;
  if (project.length < 10 || project.length > 2000 || /\p{Cc}/u.test(project.replace(/[\n\t]/g, ''))) return null;
  return { locale, service, name, email, company, phone, project };
}

// Discard the random salt and all counters together. No IP, visitor ID or
// rate-limit key goes into D1, notifications or application logs.
let burst;
async function reserve(request) {
  const minute = Math.floor(Date.now() / 60_000);
  if (burst?.minute !== minute) burst = { minute, salt: crypto.randomUUID(), counts: new Map(), total: 0 };
  const bucket = burst;
  if (++bucket.total > 180) return false;
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return true;
  const bytes = new TextEncoder().encode(bucket.salt + ip);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const key = digest.slice(0, 12).join('.');
  const count = (bucket.counts.get(key) ?? 0) + 1;
  bucket.counts.set(key, count);
  return count <= 6;
}

// In the same D1 transaction, check the UTC budget before inserting the new
// pending row. Count in-flight and failed attempts as well as accepted mail.
// Over-budget requests stay pending for manual review, without automatic retries.
const budget = `
  SELECT NOT EXISTS (
    SELECT 1 FROM project_requests WHERE created_at >= date('now')
      AND notification_status <> 'unconfigured' LIMIT 1 OFFSET 59
  ) AS can_notify`;

// Only an exact match counts as a retry. A previously used email alone
// never changes the response.
const matching = `
  SELECT id FROM project_requests
  WHERE email = ? COLLATE NOCASE AND created_at >= datetime('now', '-1 hour')
    AND name = ? AND company = ? AND phone = ? AND project = ? AND locale = ? AND service = ?
  LIMIT 1`;
const save = `
  INSERT INTO project_requests (id, email, name, company, phone, project, locale, service, notification_status)
  SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
  WHERE NOT EXISTS (${matching})`;

async function record(db, data, status) {
  const { id, email, name, company, phone, project, locale, service } = data;
  const values = [email, name, company, phone, project, locale, service];
  const [quota, write, check] = await db.batch([
    db.prepare(budget),
    db.prepare(save).bind(id, ...values, status, ...values),
    db.prepare(matching).bind(...values),
  ]);
  if (!quota.success || !write.success || !check.success) return { status: 503 };
  const saved = check.results[0]?.id;
  if (!saved) return { status: 503 };
  if (saved !== id) return { status: 200 };
  return { status: 201, canNotify: quota.results[0]?.can_notify === 1 };
}

async function notify(db, mailer, data) {
  let status = 'failed';
  try {
    const response = await mailer.fetch(new Request('https://mailer.internal/projetos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': data.id },
      body: JSON.stringify(data),
      redirect: 'error',
    }));
    if (response.ok) status = 'accepted';
  } catch {
    // The stored request survives mailer failures.
  }
  try {
    await db.prepare(`
      UPDATE project_requests SET notification_status = ?,
        notified_at = CASE WHEN ? = 'accepted' THEN CURRENT_TIMESTAMP ELSE NULL END
      WHERE id = ? AND notification_status = 'pending'
    `).bind(status, status, data.id).run();
  } catch {
    // Keep the pending row for reconciliation. Never log the submission.
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const { headers } = request;
  const json = headers.get('Accept')?.split(',').some(value => value.split(';')[0].trim().toLowerCase() === 'application/json');
  let locale = /^en\b/i.test(headers.get('Accept-Language') ?? '') ? 'en' : 'pt-BR';
  const respond = status => reply(status, locale, json);
  if (request.method !== 'POST') return respond(405);
  const url = new URL(request.url);
  const site = headers.get('Sec-Fetch-Site');
  if (headers.get('Origin') !== url.origin || (site && site !== 'same-origin')) return respond(403);
  if (url.search) return respond(400);
  if (headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== mediaType) return respond(415);
  if (Number(headers.get('Content-Length')) > maxBytes) return respond(413);
  const form = await readForm(request).catch(() => null);
  if (form === undefined) return respond(413);
  if (form?.locale === 'en' || form?.locale === 'pt-BR') locale = form.locale;
  const values = validate(form);
  if (!values) return respond(400);
  const db = env.PROJECTS_DB;
  if (!db) return respond(503);
  if (!await reserve(request)) return respond(429);
  const data = { id: crypto.randomUUID(), ...values };
  const mailer = env.PROJECT_MAILER;
  const { status, canNotify } = await record(db, data, mailer ? 'pending' : 'unconfigured')
    .catch(() => ({ status: 503 }));
  if (canNotify && mailer) {
    const task = notify(db, mailer, data);
    if (context.waitUntil) context.waitUntil(task);
    else await task;
  }
  return respond(status);
}
