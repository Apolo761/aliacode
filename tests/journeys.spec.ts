import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { PDFArray, PDFDocument, PDFHexString, PDFName, PDFRawStream } from 'pdf-lib';

test.use({ reducedMotion: 'reduce' });

const classifier = /\/_astro\/intent[.-][^/]+\.js(?:\?.*)?$/;
const exporter = /\/_astro\/brief[.-][^/]+\.js(?:\?.*)?$/;

async function expectProject(page: Page, intent: string) {
  const project = page.locator('#projeto');
  await expect(project).toBeVisible();
  await expect(project).toHaveAttribute('data-intent', intent);
  await expect(page.locator('#project-type')).toHaveValue(intent);
  await expect(page.locator('[data-step]')).toHaveText([/\S/, /\S/, /\S/]);
  await expect(page.locator('[data-pilot]')).toBeVisible();
  await expect(page.locator('[data-outcome]')).toHaveText(/\S/);
  await expect(page).toHaveURL(new RegExp('[?&]ai=' + intent + '#projeto$'));
}

// Read the actual PDF page operators. Metadata alone does not prove that
// custom Unicode text survived formatting or is available to a screen reader.
function pageContent(pdf: PDFDocument) {
  const contents = pdf.getPage(0).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray() : [contents];
  return streams.map(ref => {
    const stream = pdf.context.lookup(ref);
    if (!(stream instanceof PDFRawStream)) throw new Error('Expected a PDF page content stream');
    const bytes = stream.getContents();
    const compressed = String(stream.dict.get(PDFName.of('Filter'))) === '/FlateDecode';
    return (compressed ? inflateSync(bytes) : Buffer.from(bytes)).toString('latin1');
  }).join('\n');
}

test('a keyboard request becomes a localized project and can be edited', async ({ page }) => {
  const resources: string[] = [];
  page.on('request', request => resources.push(request.url()));
  await page.goto('/');
  const challenge = page.locator('#challenge');
  await expect(challenge).toHaveAttribute('maxlength', '280');
  await expect(page.locator('#projeto')).toBeHidden();
  const first = 'Quero qualificar leads no WhatsApp';
  const second = 'Montar orçamento no HubSpot.';
  await challenge.fill(first);
  await challenge.press('Shift+Enter');
  await page.keyboard.insertText(second);
  await expect(challenge).toHaveValue(first + '\n' + second);
  await expect(page.locator('[data-match]')).toHaveText('Vendas');
  await expect(page.locator('[data-sources]')).toHaveText('WhatsApp · HubSpot');
  await expect(page.locator('#projeto')).toBeHidden();
  await challenge.press('Enter');
  await expectProject(page, 'sales');
  await expect(page.locator('#project-title')).toBeFocused();
  await expect(page.locator('#project-title')).toContainText('vendas');
  await expect(page.locator('[data-problem]')).toHaveText(first + ' ' + second);
  await expect(page.locator('[data-tools] button')).toHaveText(['WhatsApp', 'HubSpot']);
  for (const selector of ['[data-control]', '[data-measure]']) {
    const content = page.locator(selector);
    await content.locator('..').locator('summary').click();
    await expect(content).toBeVisible();
    await expect(content).toHaveText(/\S/);
  }
  await page.locator('[data-edit]').click();
  await expect(challenge).toBeFocused();
  await expect(challenge).toHaveValue(first + '\n' + second);
  await expect(page.locator('[data-match]')).toHaveText('Vendas');
  await expect(page.locator('[data-sources]')).toHaveText('WhatsApp · HubSpot');
  await challenge.fill('Quero agendar consultas pelo WhatsApp');
  await page.locator('[data-create]').click();
  await expectProject(page, 'scheduling');
  await expect(page.locator('[data-tools] button')).toHaveText(['WhatsApp']);
  await expect(page.locator('[data-problem]')).toHaveText('Quero agendar consultas pelo WhatsApp');
  expect(resources.filter(url => exporter.test(url) || url.includes('/api/metrics'))).toEqual([]);
});

test('empty and vague requests ask for clarification without inventing a project', async ({ page }) => {
  await page.goto('/en/');
  const request = page.locator('#challenge');
  const clarify = page.locator('[data-clarify]');
  await page.locator('[data-create]').click();
  await expect(clarify.getByRole('status')).toBeFocused();
  await expect(clarify.getByRole('status')).toContainText('closest to your goal');
  await expect(clarify.locator('[data-choose]')).toHaveCount(7);
  await expect(page.locator('#projeto')).toBeHidden();
  const text = 'I need help with Slack <b>PX84</b>';
  await request.fill(text);
  await expect(clarify).toBeHidden();
  await request.press('Enter');
  await expect(clarify).toBeVisible();
  await expect(page).toHaveURL(/\/en\/$/);
  await clarify.locator('[data-choose="knowledge"]').press('Enter');
  await expectProject(page, 'knowledge');
  await expect(clarify).toBeHidden();
  await expect(page.locator('#project-title')).toContainText('knowledge');
  await expect(page.locator('[data-problem]')).toHaveText(text);
  await expect(page.locator('[data-problem] b')).toHaveCount(0);
  await expect(page.locator('[data-tools] button')).toHaveText(['Slack']);
});

test('system edits are bounded, deduplicated and retained when refining a custom request', async ({ page }) => {
  await page.goto('/');
  const text = 'Quero resolver devoluções com Shopify e Zendesk';
  await page.locator('#challenge').fill(text);
  await page.locator('[data-create]').click();
  await expectProject(page, 'support');
  const system = page.locator('#system');
  const tools = page.locator('[data-tools] button');
  await expect(tools).toHaveText(['Shopify', 'Zendesk']);
  await expect(system).toHaveAttribute('maxlength', '32');
  await system.fill('  SHOPIFY  ');
  await system.press('Enter');
  await expect(tools).toHaveCount(2);
  await expect(system).toHaveValue('');
  await system.fill('  Portal <b>QA</b>  ');
  await page.locator('[data-add]').click();
  await expect(tools.locator('b')).toHaveCount(0);
  for (const name of ['ERP', 'Equipe interna']) {
    await system.fill(name);
    await system.press('Enter');
  }
  await expect(tools).toHaveText(['Shopify', 'Zendesk', 'Portal <b>QA</b>', 'ERP', 'Equipe interna']);
  await expect(system).toBeHidden();
  await expect(tools.last()).toBeFocused();
  await page.getByRole('button', { name: 'Remover Portal <b>QA</b>', exact: true }).click();
  await expect(system).toBeFocused();
  const picker = page.locator('#project-type');
  await picker.focus();
  await picker.selectOption('documents');
  await expectProject(page, 'documents');
  await expect(picker).toBeFocused();
  await expect(page.locator('[data-problem]')).toHaveText(text);
  await expect(page.locator('[data-step]').first()).toContainText('arquivo');
  await expect(tools).toHaveText(['Shopify', 'Zendesk', 'ERP', 'Equipe interna']);
});

test('sharing copies only a public template, excluding the private request and custom systems', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', req => sent.push(req.url(), req.postData() ?? ''));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (link: string) => { document.documentElement.dataset.copied = link; } },
    });
  });
  await page.goto('/en/?utm_source=partner&private=omit');
  await page.locator('#challenge').fill('Forecast demand from ERP for QA843771');
  await page.locator('[data-create]').click();
  await expectProject(page, 'forecast');
  await page.locator('#system').fill('Registry5284');
  await page.locator('#system').press('Enter');
  await expect(page.locator('[data-tools] button')).toHaveText(['ERP', 'Registry5284']);
  await page.locator('[data-share]').click();
  await expect(page.locator('[data-status]')).toHaveText('Example link copied.');
  await expect(page.locator('[data-fallback]')).toBeHidden();
  const expected = 'https://aliacode.com/en/?ai=forecast#projeto';
  await expect(page.locator('html')).toHaveAttribute('data-copied', expected);
  const storage = await page.evaluate(() => JSON.stringify([history.state, localStorage, sessionStorage]));
  expect([storage, page.url(), ...sent].join(' ')).not.toMatch(/QA843771|Registry5284/i);
  // Open the same path on the test origin, never on a different deployment.
  const shared = new URL(expected);
  await page.goto(shared.pathname + shared.search + shared.hash);
  await expectProject(page, 'forecast');
  await expect(page.locator('[data-problem]')).not.toContainText('QA843771');
  await expect(page.locator('[data-tools] button')).toHaveText(['ERP', 'Inventory', 'Sales']);
});

test('clipboard fallback and the one-page PDF keep the share URL separate from the private brief', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('denied'); } } });
  });
  const text = 'Extrair dados de contratos 🧾 REF932';
  const link = 'https://aliacode.com/?ai=documents#projeto';
  await page.goto('/?utm_source=partner&private=omit');
  await page.locator('#challenge').fill(text);
  await page.locator('[data-create]').click();
  await expectProject(page, 'documents');
  await page.locator('#system').fill('Arquivo932');
  await page.locator('#system').press('Enter');
  await page.locator('[data-share]').click();
  await expect(page.locator('[data-fallback]')).toHaveValue(link);
  await expect(page.locator('[data-fallback]')).toBeFocused();
  await expect(page.locator('[data-status]')).toHaveText('Copie o link selecionado.');
  const pending = page.waitForEvent('download');
  const button = page.locator('[data-download]');
  await button.press('Enter');
  const download = await pending;
  await expect(button).toBeFocused();
  await expect(page.locator('[data-status]')).toHaveText('PDF pronto.');
  await expect(page.locator('[data-fallback]')).toBeHidden();
  expect(download.suggestedFilename()).toBe('AliaCode-documents-pt-BR.pdf');
  const pdf = await PDFDocument.load(await readFile(await download.path()));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getTitle()).toBe('AliaCode — Projeto de IA');
  expect(pdf.getAuthor()).toBe('AliaCode');
  const operators = pageContent(pdf);
  expect(operators).toContain('/ActualText');
  expect(operators).toContain(PDFHexString.fromText(text).toString());
  expect(operators).toContain(Buffer.from('Arquivo932').toString('hex').toUpperCase());
  const annotations = pdf.getPage(0).node.Annots()!;
  expect(annotations.size()).toBe(1);
  const annotation = String(pdf.context.lookup(annotations.get(0)));
  expect(annotation).toContain(link);
  expect(annotation).not.toMatch(/REF932|Arquivo932|private|utm_source/);
});

test('failed model and PDF modules leave manual selection and refinement usable', async ({ page }) => {
  const failures = new Set<string>();
  await page.route(classifier, route => { failures.add('model'); return route.abort(); });
  await page.route(exporter, route => { failures.add('pdf'); return route.abort(); });
  await page.goto('/');
  const request = 'Quero prever vendas';
  await page.locator('#challenge').fill(request);
  await page.locator('[data-create]').click();
  await expect(page.locator('[data-clarify]')).toBeVisible();
  await page.locator('[data-choose="forecast"]').click();
  await expectProject(page, 'forecast');
  await expect(page.locator('[data-problem]')).toHaveText(request);
  const button = page.locator('[data-download]');
  await button.press('Enter');
  await expect(page.locator('[data-status]')).toContainText('Não foi possível criar o PDF');
  await expect(button).toBeFocused();
  await expect(button).not.toHaveAttribute('aria-busy', 'true');
  expect([...failures]).toEqual(['model', 'pdf']);
  await page.locator('#project-type').selectOption('sales');
  await expectProject(page, 'sales');
  await expect(page.locator('[data-status]')).toBeEmpty();
});

test('a superseded request cannot overwrite the latest project or add a stale history entry', async ({ page }) => {
  await page.goto('/');
  let release!: () => void;
  const paused = new Promise<void>(resolve => { release = resolve; });
  await page.route(classifier, async route => {
    await paused;
    await route.continue();
  });
  const input = page.locator('#challenge');
  const create = page.locator('[data-create]');
  const latest = 'Quero agendar consultas pelo WhatsApp';
  try {
    await input.fill('Quero qualificar leads');
    await create.click();
    await expect(create).toBeDisabled();
    await input.fill(latest);
    await expect(create).toBeEnabled();
    await create.click();
  } finally {
    release();
  }
  await expectProject(page, 'scheduling');
  await expect(page.locator('[data-problem]')).toHaveText(latest);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#projeto')).toBeHidden();
});
