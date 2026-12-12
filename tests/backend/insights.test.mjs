import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { parseExport, report, summarize } from '../../scripts/insights.mjs';

const row = {
  locale: 'pt-BR', source: 'google', scenario: 'atendimento', opted_in_page_views: 20,
  area_selections: 2, solution_clicks: 4, examples: 4, exception_tests: 1, estimate_edits: 3,
  copied_links: 1, pdf_downloads: 3, pdf_per_100_opted_in_views: 15,
};
const sample = [
  row,
  { ...row, scenario: 'operacao', pdf_downloads: 4, pdf_per_100_opted_in_views: 20 },
  { ...row, scenario: 'conhecimento', locale: 'en', source: 'linkedin',
    opted_in_page_views: 80, pdf_downloads: 5, pdf_per_100_opted_in_views: 6.3 },
];
const json = JSON.stringify(sample);
const legacyColumns = { area_selections: 0, examples: 0, exception_tests: 0, estimate_edits: 0 };
const projectColumns = { classified_requests: 0, refinements: 0, lab_interactions: 0 };
const projectRow = { ...row, ...legacyColumns, scenario: 'sales', classified_requests: 8, refinements: 3, lab_interactions: 2 };
const cli = fileURLToPath(new URL('../../scripts/insights.mjs', import.meta.url));

test('the report consumes the current SQL result and excludes sources with only page views', t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../../migrations/0001_site_metrics.sql', import.meta.url), 'utf8'));
  db.exec(`INSERT INTO site_metrics (day, locale, source, event, scenario, total) VALUES
    (date('now'), 'pt-BR', 'google', 'page', 'none', 80),
    (date('now'), 'pt-BR', 'google', 'download', 'operacao', 5),
    (date('now'), 'pt-BR', 'google', 'estimate', 'conhecimento', 2),
    (date('now'), 'pt-BR', 'google', 'solution', 'atendimento', 6),
    (date('now'), 'pt-BR', 'bing', 'page', 'none', 300)`);
  const sql = readFileSync(new URL('../../scripts/engagement.sql', import.meta.url), 'utf8');
  const rows = parseExport(JSON.stringify(db.prepare(sql).all()));
  assert.equal(rows.length, 3);
  const summary = summarize(rows);
  assert.equal(summary.views, 80);
  assert.equal(summary.groups.length, 1);
  assert.equal(summary.totals.pdf_downloads, 5);
  assert.equal(summary.areas.atendimento.solution_clicks, 6);
  assert.equal(summary.areas.conhecimento.estimate_edits, 2);
  assert.equal(summary.areas.operacao.estimate_edits, 0);
  assert.match(report(JSON.stringify(rows)), /6,3<\/dd>/);
});

test('the query and panel separate current and historical areas without multiplying page views', t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../../migrations/0001_site_metrics.sql', import.meta.url), 'utf8'));
  db.exec("INSERT INTO site_metrics VALUES (date('now'), 'pt-BR', 'page', 'none', 'google', 100)");
  const write = db.prepare("INSERT INTO site_metrics VALUES (date('now'), 'pt-BR', ?, ?, 'google', ?)");
  const areas = ['sales', 'support', 'documents', 'knowledge', 'forecast', 'scheduling', 'vision'];
  for (const area of areas) write.run('demo', area, 1);
  write.run('project', 'support', 10);
  write.run('solution', 'documents', 8);
  write.run('refine', 'knowledge', 4);
  write.run('share', 'sales', 3);
  write.run('download', 'scheduling', 2);
  write.run('estimate', 'atendimento', 4);
  write.run('download', 'atendimento', 1);
  const sql = readFileSync(new URL('../../scripts/engagement.sql', import.meta.url), 'utf8');
  const exported = JSON.stringify(db.prepare(sql).all());
  const rows = parseExport(exported);
  assert.equal(rows.length, areas.length + 1);
  const summary = summarize(rows);
  assert.equal(summary.views, 100);
  assert.equal(summary.totals.lab_interactions, 7);
  assert.equal(summary.areas.vision.lab_interactions, 1);
  assert.equal(summary.areas.support.classified_requests, 10);
  assert.equal(summary.areas.documents.solution_clicks, 8);
  assert.equal(summary.areas.knowledge.refinements, 4);
  assert.equal(summary.areas.sales.copied_links, 3);
  assert.equal(summary.areas.scheduling.pdf_downloads, 2);
  assert.equal(summary.areas.atendimento.estimate_edits, 4);
  assert.equal(summary.totals.pdf_downloads, 3);
  const html = report(exported).split('<script>')[0];
  assert.match(html, /Pedidos classificados<\/dt><dd[^>]*>10<\/dd>/);
  assert.match(html, /PDFs por 100 visualizações<\/dt><dd[^>]*>3,0<\/dd>/);
  assert.match(html, /Projetos por área/);
  assert.match(html, /Visão computacional/);
  assert.match(html, /Simulador anterior/);
  const [projects, legacy] = html.split('Simulador anterior');
  assert.doesNotMatch(projects, /Ajuste da estimativa/);
  assert.doesNotMatch(legacy, /Uso do laboratório/);
  assert.match(legacy, /Ajuste da estimativa/);
});

test('accepts either export schema, rejecting ambiguous versions, crossed counters and extra fields', () => {
  const project = report(JSON.stringify([projectRow])).split('<script>')[0];
  assert.match(project, /Projetos por área/);
  assert.doesNotMatch(project, /Simulador anterior/);
  const legacy = report(json).split('<script>')[0];
  assert.match(legacy, /Simulador anterior/);
  assert.doesNotMatch(legacy, /Projetos por área/);
  for (const rows of [
    [row, projectRow], [projectRow, row], [{ ...row, scenario: 'support' }],
    [{ ...projectRow, refinements: undefined }], [{ ...projectRow, lab_interactions: -1 }],
    [{ ...projectRow, estimate_edits: 1 }], [{ ...projectRow, classified_requests: '1' }],
    [{ ...row, ...projectColumns, lab_interactions: 1 }], [{ ...projectRow, company: 'private' }],
  ]) assert.throws(() => report(JSON.stringify(rows)));
});

test('accepts successful Wrangler output or plain rows and strips unrelated metadata', () => {
  const wrapper = { results: sample, success: true, meta: { private: '</script><script>injected()</script>' } };
  const expected = report(json);
  assert.equal(report(JSON.stringify([wrapper])), expected);
  assert.equal(report('\uFEFF' + JSON.stringify(wrapper)), expected);
  assert.doesNotMatch(expected, /injected|private/);
  assert.match(expected, /<html lang="pt-BR">/);
  assert.match(expected, /Só entram combinações de idioma e origem com algum evento de área/);
});

test('counts the denominator once per locale and source, recomputing the overall rate', () => {
  const summary = summarize(parseExport(json));
  assert.equal(summary.views, 100);
  assert.equal(summary.groups.length, 2);
  assert.equal(summary.totals.pdf_downloads, 12);
  assert.equal(summary.totals.estimate_edits, 9);
  assert.equal(summary.groups[0].source, 'linkedin');
  assert.equal(summary.groups[1].pdf_downloads, 7);
  assert.match(report(json), /PDFs por 100 visualizações<\/dt><dd[^>]*>12,0<\/dd>/);
  assert.equal(summarize([...sample, { ...row, locale: 'en' }]).views, 120);
  assert.equal(summarize(sample, 'pt-BR').views, 20);
  assert.equal(summarize(sample, '', 'linkedin').views, 80);
  assert.equal(summarize(sample, 'en', 'google').groups.length, 0);
});

test('does not manufacture observations for empty exports, missing areas or missing denominators', () => {
  for (const empty of [[], [{ success: true, results: [] }]]) {
    const html = report(JSON.stringify(empty));
    assert.match(html, /Sem eventos de área no período/);
    assert.doesNotMatch(html, /<table|<dd\b|<select\b/);
  }
  const orphan = { ...row, source: 'other', opted_in_page_views: 0, pdf_per_100_opted_in_views: null };
  const html = report(JSON.stringify([row, orphan]));
  assert.match(html, /PDFs por 100 visualizações<\/dt><dd[^>]*>—<\/dd>/);
  assert.match(html, /Há ações sem visualizações correspondentes/);
  assert.match(html, /Sem registro/);
  assert.doesNotMatch(html, /Infinity|NaN/);
});

test('rejects ambiguous or incomplete output, invalid dimensions, counters, rates and extra keys', () => {
  const invalid = [
    [], [row], 'google', null, { source: '</script><script>alert(1)</script>' }, { source: '__proto__' },
    { scenario: 'none' }, { scenario: 'operacao ' }, { locale: 'pt' }, { email: 'secret' },
    { area_selections: -1 }, { examples: '4' }, { copied_links: null }, { pdf_downloads: 1.2 },
    { solution_clicks: Number.MAX_SAFE_INTEGER + 1 }, { exception_tests: undefined },
    { pdf_per_100_opted_in_views: 14.9 }, { pdf_per_100_opted_in_views: null },
    { pdf_per_100_opted_in_views: '15' }, { opted_in_page_views: 0 },
  ];
  for (const item of invalid) {
    const value = item && typeof item === 'object' && !Array.isArray(item) ? { ...row, ...item } : item;
    assert.throws(() => report(JSON.stringify([value])));
  }
  for (const data of [
    null, row, { success: false, results: [] }, { results: [] }, { success: true, results: 1 },
    [{ success: true, results: [] }, { success: true, results: [] }],
    [row, row],
    [row, { ...row, scenario: 'operacao', opted_in_page_views: 10, pdf_per_100_opted_in_views: 30 }],
    [row, { ...row, scenario: 'operacao', estimate_edits: Number.MAX_SAFE_INTEGER }],
  ]) assert.throws(() => report(JSON.stringify(data)));
  assert.throws(() => report(' '.repeat(512 * 1024) + '[]'));
});

test('emits a self-contained document with hashes for its exact script and stylesheet', () => {
  for (const html of [report(json), report('[]')]) {
    assert.match(html, /default-src 'none'/);
    assert.match(html, /@media print/);
    assert.match(html, /@media screen and \(max-width:540px\)/);
    assert.doesNotMatch(html, /https?:\/\/|unsafe-inline|unsafe-eval|fetch\(|localStorage|sessionStorage|XMLHttpRequest/);
    for (const type of ['script', 'style']) {
      const matches = [...html.matchAll(new RegExp('<' + type + '>([\\s\\S]*?)</' + type + '>', 'g'))];
      assert.equal(matches.length, 1);
      const hash = createHash('sha256').update(matches[0][1]).digest('base64');
      assert.ok(html.includes(type + "-src 'sha256-" + hash + "'"));
    }
  }
});

test('offline controls update the mixed view, announce a filter with no records, reset and print', () => {
  // Only run the script produced from the fixed fixture above, with a minimal DOM.
  const elements = new Map();
  const document = {
    documentElement: { classList: { add() {} } },
    querySelector(id) {
      if (!elements.has(id)) elements.set(id, {
        value: '', focus() {}, addEventListener(type, callback) { this[type] = callback; },
      });
      return elements.get(id);
    },
  };
  let printed = false;
  const mixed = [...sample.map(item => ({ ...item, ...projectColumns })),
    { ...projectRow, pdf_downloads: 0, pdf_per_100_opted_in_views: 0 }];
  const script = report(JSON.stringify(mixed)).match(/<script>([\s\S]*?)<\/script>/)[1];
  runInNewContext(script, { document, window: { print() { printed = true; } } }, { timeout: 2000 });
  elements.get('#language').value = 'pt-BR';
  elements.get('#language').change();
  assert.match(elements.get('#report').innerHTML, /35,0<\/dd>/);
  assert.match(elements.get('#report').innerHTML, /Projetos por área/);
  assert.match(elements.get('#report').innerHTML, /Simulador anterior/);
  assert.match(elements.get('#status').textContent, /20 visualizações/);
  elements.get('#source').value = 'linkedin';
  elements.get('#source').change();
  assert.match(elements.get('#report').innerHTML, /Sem registros para estes filtros/);
  elements.get('#language').value = 'en';
  elements.get('#language').change();
  assert.doesNotMatch(elements.get('#report').innerHTML, /Projetos por área/);
  assert.match(elements.get('#report').innerHTML, /Simulador anterior/);
  elements.get('#clear').click();
  assert.match(elements.get('#report').innerHTML, /12,0<\/dd>/);
  assert.equal(elements.get('#clear').disabled, true);
  elements.get('#print').click();
  assert.equal(printed, true);
});

test('CLI streams HTML on success and emits only a generic message for an invalid export', () => {
  const run = input => spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
  const valid = run(json);
  assert.equal(valid.status, 0);
  assert.equal(valid.stderr, '');
  assert.equal(valid.stdout, report(json));
  for (const input of ['{"secret":"sensitive",', Buffer.from([0xff])]) {
    const invalid = run(input);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, '');
    assert.match(invalid.stderr, /Exportação inválida/);
    assert.doesNotMatch(invalid.stderr, /secret|sensitive|SyntaxError/);
  }
});
