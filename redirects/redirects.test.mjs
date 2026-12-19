import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { request } from 'node:http';
import { test } from 'node:test';

// Only send test requests to an isolated workerd instance on the VPS.
function probe(method, path) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: '127.0.0.1', port: 8787, method, path,
      headers: { Host: 'www.aliacode.com' },
    }, response => {
      response.resume();
      resolve({ status: response.statusCode, location: response.headers.location });
    });
    req.setTimeout(5000, () => req.destroy(new Error('Local worker timed out')));
    req.on('error', reject);
    req.end();
  });
}

test('assets only, no public route outside www', () => {
  const config = JSON.parse(readFileSync(new URL('./wrangler.jsonc', import.meta.url)));
  assert.equal(config.main, undefined);
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.routes, [{ pattern: 'www.aliacode.com/*', zone_name: 'aliacode.com' }]);
  assert.deepEqual(config.assets, { directory: './static' });
  assert.deepEqual(readdirSync(new URL('./static/', import.meta.url)), ['_redirects']);
});

test('GET and HEAD retain the path and query on the fixed HTTPS origin', async () => {
  for (const path of [
    '/', '/en/?utm_source=site&value=one%20two&value=2',
    '/solucoes/integracao-ecommerce-erp/', '/en/solutions/ecommerce-erp-integration/',
    '/sitemap.xml', '/robots.txt', '//other.example/photo',
    '/%2Fother.example/%23a?query=1', '/foo%20bar?msg=%2F%2Fother.example',
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const { status, location } = await probe(method, path);
      assert.equal(status, 301, path);
      assert.equal(location, 'https://aliacode.com' + path);
      assert.equal(new URL(location).origin, 'https://aliacode.com');
    }
  }
});

test('API calls on www do not redirect or forward request bodies', async () => {
  for (const path of ['/api/projetos', '/api/projetos?source=site', '/api/metrics']) {
    for (const method of ['GET', 'POST', 'PUT']) {
      assert.deepEqual(await probe(method, path), { status: 404, location: undefined });
    }
  }
});
