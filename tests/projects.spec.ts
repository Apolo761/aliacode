import { expect, test } from '@playwright/test';
import { services } from '../src/content/services';
import { servicePaths } from '../src/lib/service-routes';

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

for (const locale of ['pt-BR', 'en'] as const) {
  const path = servicePaths(services[0])[locale];
  for (const js of [true, false]) {
    test.describe(locale + (js ? ' inline' : ' native'), () => {
      test.use({ javaScriptEnabled: js });
      test('the project request only posts on submission and keeps the service context', async ({ page }) => {
        const bodies: string[] = [];
        // Never submit to a remote database or email recipient from CI.
        await page.route('**/api/projetos*', async route => {
          const req = route.request();
          expect(req.method()).toBe('POST');
          expect(req.url()).toBe(new URL('/api/projetos', page.url()).href);
          expect(req.headers()['content-type']).toContain('application/x-www-form-urlencoded');
          bodies.push(req.postData()!);
          if (!js) return route.fulfill({ status: 201, contentType: 'text/html', body: '<h1>Native result</h1>' });
          if (bodies.length === 1) return route.fulfill({ status: 503, json: { ok: false } });
          return route.fulfill({ status: 201, json: { ok: true } });
        });
        await page.goto(path);
        await page.locator('main a[href="#projeto"]').first().click();
        const form = page.locator('#projeto form');
        const submit = form.locator('button[type=submit]');
        await expect(form).toBeVisible();
        await submit.click();
        await expect(form.locator('input[name=name]')).toBeFocused();
        const values = {
          name: 'Hélio Exemplo', email: 'teste+qa@example.com', project: 'Pedido #842 & ERP • ações de teste',
        };
        for (const [key, value] of Object.entries(values)) await form.locator('[name=' + key + ']').fill(value);
        expect(bodies).toHaveLength(0);
        await submit.click();
        if (js) {
          await expect(page.locator('#project-message a')).toBeVisible();
          await expect(form.locator('textarea')).toHaveValue(values.project);
          await submit.click();
          await expect(page.locator('#project-message [data-success]')).toBeVisible();
          await expect(form).toBeHidden();
          await expect(page.locator('#project-message a')).toBeHidden();
        } else await expect(page.locator('h1')).toHaveText('Native result');
        expect(bodies).toHaveLength(js ? 2 : 1);
        for (const body of bodies) {
          expect(Object.fromEntries(new URLSearchParams(body))).toEqual({
            ...values, locale, service: services[0].id, phone: '', company: '', website: '',
          });
        }
      });
    });
  }
}
