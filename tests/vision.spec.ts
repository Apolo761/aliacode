import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('vision loads only on request and detects vehicles locally', async ({page})=>{
  const hits: string[] = [];
  const outgoing: string[] = [];
  page.on('request',request=>{
    const url = request.url();
    if (url.includes('/vision/') || url.includes('vision_bundle')) hits.push(url);
    if (request.method()!=='GET' || /^https?:/.test(url) && new URL(url).origin !== new URL(page.url()).origin && page.url()!=='about:blank') {
      outgoing.push(request.method()+' '+url);
    }
  });
  await page.goto('/#laboratorio');
  const run=page.locator('[data-run]');
  await expect(run).toBeVisible();
  await expect(page.locator('header[data-ready]')).toBeVisible();
  expect(hits).toEqual([]);
  await run.click();
  await expect(page.locator('[data-total]')).toHaveText('4',{timeout:30000});
  await expect(page.locator('[data-overlay] .boundary')).toHaveCount(4);
  await expect(page.locator('[data-classes]')).toContainText('3 caminhões');
  expect(hits.filter(url=>url.endsWith('detector.tflite')).length).toBe(1);
  expect(hits.filter(url=>url.endsWith('.wasm')).length).toBe(1);
  const upload=page.locator('#photo');
  await upload.setInputFiles({name:'invalid.jpg',mimeType:'image/jpeg',buffer:Buffer.from('invalid')});
  await expect(page.locator('[data-progress]')).toContainText('Não foi possível');
  await expect(page.locator('[data-overlay] .boundary')).toHaveCount(0);
  await upload.setInputFiles({name:'internal-4882.webp',mimeType:'image/webp',buffer:await readFile('public/frames/sp-iss-1.webp')});
  await expect(page.locator('#preview')).toHaveAttribute('src',/^blob:/);
  await expect(page.locator('[data-filename]')).toHaveText('Sua foto');
  await run.click();
  await expect(page.locator('[data-total]')).toHaveText('0',{timeout:20000});
  await expect(page.locator('[data-analysis]')).toBeVisible();
  await page.locator('[data-reset-image]').click();
  await expect(page.locator('[data-analysis]')).toBeHidden();
  await expect(page.locator('#preview')).toHaveAttribute('src',/logistics-v1.webp$/);
  expect(outgoing).toEqual([]);
  expect(page.url()).not.toContain('internal-4882');
});

test('a missing vision module never fabricates a result or locks the page',async ({page})=>{
  await page.route('**/*vision_bundle*.js',route=>route.abort());
  await page.goto('/en/#laboratorio');
  await page.locator('[data-run]').click();
  await expect(page.locator('[data-progress]')).toContainText('Analysis unavailable');
  await expect(page.locator('[data-run]')).toBeEnabled();
  await expect(page.locator('[data-upload]')).toBeEnabled();
  await expect(page.locator('[data-analysis]')).toBeHidden();
  await page.locator('[data-solution=vision]').click();
  await expect(page.locator('#projeto')).toHaveAttribute('data-intent','vision');
});
