import {test,expect} from '@playwright/test';

// Every panel must work without a click. Scroll entries mirror a reader moving
// through the document, including users who have requested reduced motion.
test('the whole sequence loads without a gesture or an inference runtime', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  const requests: string[] = [];
  page.on('request',r=>requests.push(new URL(r.url()).pathname));
  await page.goto('/');
  await expect(page.locator('.lens[data-ready]')).toBeAttached();
  await expect(page.locator('.overture')).toBeHidden();
  await expect(page.locator('.hero a, main button, main input, main details')).toHaveCount(0);
  await expect(page.locator('.trails path')).toHaveCount(4);
  const photo=page.locator('.avenue img');
  expect(await photo.evaluate(img=>getComputedStyle(img).filter)).toBe('grayscale(1)');
  for (const plate of await page.locator('[data-engraving]').all()) {
    await plate.scrollIntoViewIfNeeded();
    await expect.poll(()=>plate.evaluate(element=>{
      const ctx=(element as HTMLCanvasElement).getContext('2d')!;
      return ctx.getImageData(360,250,480,500).data.some(channel=>channel>20);
    })).toBeTruthy();
  }
  await page.locator('.negative').scrollIntoViewIfNeeded();
  await expect(page.locator('.negative')).toHaveClass(/exposed/);
  const locations=await page.locator('.negative svg g').evaluateAll(objects=>objects.map(object=>{
    const box=object.querySelector('rect')!;
    return [object.getAttribute('transform'),box.width.baseVal.value,box.height.baseVal.value];
  }));
  expect(locations).toEqual([['translate(43 261)',158,90],['translate(188 241)',265,130],
    ['translate(308 253)',369,211],['translate(562 274)',564,368]]);
  await page.locator('.closing').scrollIntoViewIfNeeded();
  expect(requests.filter(url=>/\.wasm$|\.tflite$|vision_bundle|\/api\/|intent\.|brief\./.test(url))).toEqual([]);
});

test('motion is optional and only the lens follows a mouse',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/en/');
  const glass=page.locator('.glass');
  await expect(page.locator('.lens[data-ready]')).toBeAttached();
  const wide=await page.evaluate(()=>matchMedia('(any-hover:hover) and (any-pointer:fine)').matches);
  const heading=page.locator('h1');
  const pos=await heading.boundingBox();
  const position=()=>glass.evaluate(el=>(el as HTMLElement).style.transform);
  if (wide) {
    await page.mouse.move(115,125);
    await expect.poll(position).toContain('translate3d');
    const original=await position();
    await page.mouse.move(230,260);
    await expect.poll(position).not.toBe(original);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.mouse.move(164,189);
  await expect.poll(position).toBe('');
  await expect(page.locator('.overture')).toBeHidden();
  expect(await heading.boundingBox()).toEqual(pos);
  expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);
});

test('the copy and logo survive an unavailable canvas',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:()=>null});
  });
  await page.goto('/');
  await expect(page.locator('.lettering')).toBeVisible();
  await expect(page.locator('.mark')).toBeVisible();
  await expect(page.locator('.lens[data-ready]')).toHaveCount(0);
  await page.locator('#aplicacoes').scrollIntoViewIfNeeded();
  await expect(page.locator('#aplicacoes figcaption')).toHaveCount(3);
  await page.locator('.closing').scrollIntoViewIfNeeded();
  await expect(page.locator('.credit')).toBeVisible();
  expect(errors).toEqual([]);
});
