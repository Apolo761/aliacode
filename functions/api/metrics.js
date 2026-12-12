import { isMetric } from '../../src/lib/metrics-schema.js';

const maxBytes = 256;

// Best-effort burst protection for D1. Per isolate, with no per-visitor key.
let windowMinute = -1;
let writes = 0;
function reserveWrite() {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== windowMinute) {
    windowMinute = minute;
    writes = 0;
  }
  if (writes >= 600) return false;
  writes++;
  return true;
}

const increment = `
  INSERT INTO site_metrics (day, locale, event, scenario, source, total)
  VALUES (date('now'), ?, ?, ?, ?, 1)
  ON CONFLICT(day, locale, event, scenario, source)
  DO UPDATE SET total = total + 1
`;

function reply(status, headers = {}) {
  return new Response(null, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

// The edge can receive bodies without a Content-Length. Limit actual bytes too.
async function readPayload(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBytes);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.byteLength > maxBytes) {
        await reader.cancel();
        return undefined;
      }
      buffer.set(value, size);
      size += value.byteLength;
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)));
  } finally {
    reader.releaseLock();
  }
}

export async function onRequest({ request, env }) {
  if (env.PUBLIC_METRICS_ENABLED !== 'true' || !env.METRICS_DB) return reply(404);
  if (request.method !== 'POST') return reply(405, { Allow: 'POST' });

  const url = new URL(request.url);
  const { headers } = request;
  const site = headers.get('Sec-Fetch-Site');
  if (headers.get('Origin') !== url.origin || (site && site !== 'same-origin')) return reply(403);
  if (headers.get('DNT') === '1' || headers.get('Sec-GPC') === '1') return reply(403);
  if (url.search) return reply(400);
  if (headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return reply(415);
  if (Number(headers.get('Content-Length')) > maxBytes) return reply(413);

  const payload = await readPayload(request).catch(() => null);
  if (payload === undefined) return reply(413);
  if (!isMetric(payload)) return reply(400);
  if (!reserveWrite()) return reply(429, { 'Retry-After': '60' });
  const { locale, event, scenario, source } = payload;
  try {
    const result = await env.METRICS_DB.prepare(increment).bind(locale, event, scenario, source).run();
    return reply(result.success ? 204 : 503);
  } catch {
    // Never log requests, database details or headers.
    return reply(503);
  }
}
