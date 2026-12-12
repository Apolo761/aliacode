// node scripts/insights.mjs < resultado.json > painel.html
// Use the JSON output of scripts/engagement.sql. No network, credentials or browser storage.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { isMetric } from '../src/lib/metrics-schema.js';

const maxBytes = 512 * 1024;
const labels = {
  locales: { 'pt-BR': 'Português (Brasil)', en: 'Inglês' },
  sources: {
    google: 'Google', bing: 'Bing', linkedin: 'LinkedIn', instagram: 'Instagram',
    facebook: 'Facebook', meta: 'Meta', youtube: 'YouTube', newsletter: 'Newsletter',
    partner: 'Parceiros', untagged: 'Sem marcação', other: 'Outra origem',
  },
  projects: {
    areas: {
      sales: 'Vendas', support: 'Atendimento', documents: 'Documentos',
      knowledge: 'Conhecimento', forecast: 'Previsão', scheduling: 'Agendamento', vision: 'Visão computacional',
    },
    actions: {
      classified_requests: 'Pedido classificado',
      solution_clicks: 'Projeto aberto por exemplo ou escolha',
      refinements: 'Personalização do projeto',
      lab_interactions: 'Uso do laboratório',
      copied_links: 'Cópia de link',
      pdf_downloads: 'Download de PDF',
    },
  },
  legacy: {
    areas: { atendimento: 'Atendimento', operacao: 'Operação', conhecimento: 'Conhecimento' },
    actions: {
      area_selections: 'Seleção de área',
      solution_clicks: 'Clique em solução',
      examples: 'Escolha de exemplo',
      exception_tests: 'Teste de exceção',
      estimate_edits: 'Ajuste da estimativa',
      copied_links: 'Cópia de link',
      pdf_downloads: 'Download de PDF',
    },
  },
};
const dimensions = ['locale', 'source', 'scenario', 'opted_in_page_views', 'pdf_per_100_opted_in_views'];
const counters = Object.keys({ ...labels.projects.actions, ...labels.legacy.actions });

function validate(condition) {
  if (!condition) throw new Error('invalid engagement export');
}

export function parseExport(text) {
  validate(typeof text === 'string' && Buffer.byteLength(text) <= maxBytes);
  let data = JSON.parse(text.replace(/^\uFEFF/, ''));
  // A single successful D1 statement, or the full array of its rows.
  if (Array.isArray(data) && data.length === 1 && Object.hasOwn(data[0] ?? {}, 'results')) data = data[0];
  if (!Array.isArray(data)) {
    validate(data?.success === true && Array.isArray(data.results));
    data = data.results;
  }
  // Old exports omit the three new counters entirely. A query must have one
  // consistent set of columns, even when both versions contributed records.
  const oldExport = !Object.hasOwn(data[0] ?? {}, 'classified_requests');
  const columns = oldExport ? Object.keys(labels.legacy.actions) : counters;
  const fields = [...dimensions, ...columns];
  const allAreas = { ...labels.legacy.areas, ...labels.projects.areas };
  validate(data.length <= Object.keys(labels.locales).length * Object.keys(labels.sources).length * Object.keys(allAreas).length);

  const seen = new Set();
  for (const row of data) {
    validate(row && typeof row === 'object' && !Array.isArray(row));
    validate(Object.keys(row).length === fields.length && fields.every(field => Object.hasOwn(row, field)));
    const { locale, source, scenario, opted_in_page_views: views, pdf_per_100_opted_in_views: rate } = row;
    validate(isMetric({ locale, source, scenario, event: 'solution', consent: true }));
    validate(Object.hasOwn(labels.locales, locale) && Object.hasOwn(labels.sources, source) && Object.hasOwn(allAreas, scenario));
    const legacy = Object.hasOwn(labels.legacy.areas, scenario);
    validate(!oldExport || legacy);
    const actions = legacy ? labels.legacy.actions : labels.projects.actions;
    const key = [locale, source, scenario].join('/');
    validate(!seen.has(key));
    seen.add(key);
    validate(Number.isSafeInteger(views) && views >= 0);
    for (const field of columns) {
      validate(Number.isSafeInteger(row[field]) && row[field] >= 0);
      validate(Object.hasOwn(actions, field) || row[field] === 0);
    }
    // The SQL rounds to one decimal. Never sum rates or copy a supplied rate to the output.
    if (!views) validate(rate === null);
    else {
      const tenths = (2000n * BigInt(row.pdf_downloads) + BigInt(views)) / (2n * BigInt(views));
      validate(tenths <= BigInt(Number.MAX_SAFE_INTEGER) && rate === Number(tenths) / 10);
    }
  }
  return data;
}

// These three functions also provide offline filtering, without evaluating input as code.
export function summarize(rows, locale = '', source = '') {
  const actions = Object.keys({ ...labels.projects.actions, ...labels.legacy.actions });
  const empty = () => Object.fromEntries(actions.map(action => [action, 0]));
  const add = (a, b) => {
    if (!Number.isSafeInteger(a + b)) throw new Error('unsafe total');
    return a + b;
  };
  const segments = new Map();
  const totals = empty();
  const areas = {};
  let views = 0;
  for (const row of rows) {
    if ((locale && row.locale !== locale) || (source && row.source !== source)) continue;
    const key = row.locale + '/' + row.source;
    if (!segments.has(key)) {
      views = add(views, row.opted_in_page_views);
      segments.set(key, { locale: row.locale, source: row.source, views: row.opted_in_page_views, ...empty() });
    }
    const segment = segments.get(key);
    if (segment.views !== row.opted_in_page_views) throw new Error('inconsistent view count');
    if (Object.hasOwn(labels.projects.areas, row.scenario)) segment.hasProjects = true;
    else segment.hasLegacy = true;
    const area = areas[row.scenario] ??= empty();
    for (const field of actions) {
      const value = row[field] ?? 0;
      totals[field] = add(totals[field], value);
      segment[field] = add(segment[field], value);
      area[field] = add(area[field], value);
    }
  }
  const groups = [...segments.values()].sort((a, b) => b.views - a.views || b.pdf_downloads - a.pdf_downloads);
  return { views, totals, areas, groups, incomplete: groups.some(group => !group.views), locale, source };
}

function view(state, labels) {
  const { views, totals, areas, groups, incomplete, locale, source } = state;
  const format = new Intl.NumberFormat('pt-BR');
  const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const num = value => format.format(value);
  const rate = (pdfs, base) => base ? decimal.format(pdfs * 100 / base) : '—';
  const territory = `${labels.locales[locale] || 'Todos os idiomas'} · ${labels.sources[source] || 'Todas as origens'}`;

  if (!groups.length) return `<div class="empty">
    <p class="kicker">${territory}</p>
    <h2>${locale || source ? 'Sem registros para estes filtros' : 'Sem eventos de área no período'}</h2>
    <p>${locale || source ? 'Limpe os filtros para consultar os demais registros.' : 'A consulta não retornou linhas. Isso pode acontecer mesmo quando o site recebeu visualizações.'}</p>
  </div>`;

  const projects = groups.some(group => group.hasProjects);
  const legacy = groups.some(group => group.hasLegacy);
  const kpis = [
    ['Visualizações com aceite', num(views)],
    projects ? ['Pedidos classificados', num(totals.classified_requests)] : ['Ajustes da estimativa', num(totals.estimate_edits)],
    ['Downloads de PDF', num(totals.pdf_downloads)],
    ['PDFs por 100 visualizações', incomplete ? '—' : rate(totals.pdf_downloads, views)],
  ];

  function matrix(catalog, id, title) {
    const areaNames = Object.entries(catalog.areas);
    const chart = Object.entries(catalog.actions).map(([action, name]) => {
      const max = Math.max(1, ...areaNames.map(([key]) => areas[key]?.[action] ?? 0));
      const cells = areaNames.map(([key, label]) => {
        const value = areas[key]?.[action];
        const amount = value === undefined ? '<span aria-hidden="true">—</span><span class="sr">Sem registro</span>' : num(value);
        const width = (100 * (value ?? 0) / max).toFixed(2);
        return `<td><span class="mobile" aria-hidden="true">${label}</span><span class="value">${amount}</span>
          <svg width="100%" height="5" viewBox="0 0 100 5" preserveAspectRatio="none" aria-hidden="true">
            <rect width="100" height="5" fill="#e5e5e5"/><rect width="${width}" height="5" fill="#161616"/>
          </svg></td>`;
      }).join('');
      return `<tr><th scope="row">${name}</th>${cells}</tr>`;
    }).join('');
    return `<section aria-labelledby="${id}">
      <div class="intro"><h2 id="${id}">${title}</h2>
      <p>Compare as barras na mesma linha. A maior contagem de cada ação ocupa a barra inteira. O traço indica uma área sem registro.</p></div>
      <table class="matrix ${id}" aria-labelledby="${id}"><thead><tr><th scope="col">Ação</th>${areaNames.map(([, name]) => `<th scope="col">${name}</th>`).join('')}</tr></thead>
        <tbody>${chart}</tbody></table>
    </section>`;
  }

  const columns = ['Visualizações', projects ? 'Pedidos classificados' : 'Ajustes', 'PDFs', 'PDFs por 100'];
  const detail = groups.map(group => {
    const activity = projects ? (group.hasProjects ? num(group.classified_requests) : '—') : num(group.estimate_edits);
    const values = [num(group.views), activity, num(group.pdf_downloads), rate(group.pdf_downloads, group.views)];
    return `<tr><th scope="row">${labels.sources[group.source]} <span>${labels.locales[group.locale]}</span></th>
      ${values.map((value, index) => `<td><span class="mobile" aria-hidden="true">${columns[index]}</span>${value}</td>`).join('')}</tr>`;
  }).join('');

  return `<p class="print-only">${territory}</p>
    <h2 class="sr">Resumo</h2>
    <dl class="kpis">${kpis.map(([name, value]) => `<div><dt>${name}</dt><dd class="${value.length > 8 ? 'long' : ''}">${value}</dd></div>`).join('')}</dl>
    <p class="note">Só entram combinações de idioma e origem com algum evento de área. As visualizações de cada combinação contam uma única vez, mesmo quando há registros em várias áreas.</p>
    ${incomplete ? '<p class="warning">Há ações sem visualizações correspondentes. A razão por 100 fica indisponível no resumo e nas linhas sem base.</p>' : ''}
    ${projects && legacy ? '<p class="note">O resumo reúne as visualizações e os PDFs das duas versões. Só os projetos da versão atual geram pedidos classificados. As tabelas abaixo separam as ações de cada versão.</p>' : ''}
    ${projects ? matrix(labels.projects, 'project-areas', 'Projetos por área') : ''}
    ${legacy ? matrix(labels.legacy, 'legacy-areas', 'Simulador anterior') : ''}
    <section aria-labelledby="origins-title">
      <div class="intro"><h2 id="origins-title">Origem e idioma</h2>
      <p>A origem vem da marcação de campanha da página. “Sem marcação” indica ausência de <code>utm_source</code>.</p></div>
      <table class="sources" aria-labelledby="origins-title"><thead><tr><th scope="col">Origem</th>${columns.map(name => `<th scope="col">${name}</th>`).join('')}</tr></thead>
        <tbody>${detail}</tbody></table>
    </section>
    <aside><h2>Como ler o relatório</h2>
      <p>Cada ação conta uma vez por área e por carregamento com autorização. Uma página pode registrar ações em várias áreas. Por isso, os downloads por 100 visualizações podem ultrapassar 100.</p>
      <p>Os totais medem interações. Não identificam pessoas, a sequência das ações ou conversões comerciais. Falhas de rede podem reduzir os registros.</p>
    </aside>`;
}

function attach(rows, labels) {
  const locale = document.querySelector('#language');
  const source = document.querySelector('#source');
  const clear = document.querySelector('#clear');
  const report = document.querySelector('#report');
  const status = document.querySelector('#status');
  function refresh() {
    const state = summarize(rows, locale.value, source.value);
    report.innerHTML = view(state, labels);
    clear.disabled = !locale.value && !source.value;
    const pdfs = state.totals.pdf_downloads;
    status.textContent = state.groups.length
      ? `${state.views.toLocaleString('pt-BR')} ${state.views === 1 ? 'visualização' : 'visualizações'} com aceite. ${pdfs.toLocaleString('pt-BR')} ${pdfs === 1 ? 'download' : 'downloads'} de PDF.`
      : 'Sem registros para estes filtros.';
  }
  if (rows.length) {
    locale.addEventListener('change', refresh);
    source.addEventListener('change', refresh);
    clear.addEventListener('click', () => {
      locale.value = source.value = '';
      refresh();
      locale.focus();
    });
  }
  document.querySelector('#print').addEventListener('click', () => window.print());
  document.documentElement.classList.add('js');
}

const css = `
:root{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;background:#fafafa;color:#151515;font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
body,h1,h2,dl,dd,p{margin:0}
button,select{font:inherit;cursor:pointer;color:inherit}
:focus-visible{outline:3px solid currentColor;outline-offset:4px}
.wrap{width:min(1152px,calc(100% - 96px));margin-inline:auto}
header{background:#101010;color:white}
.mast,.filters,.brand,.intro{display:flex;align-items:center}
.mast,.intro{justify-content:space-between}
.mast{min-height:80px;border-bottom:1px solid #393939}
.brand{font-size:25px;letter-spacing:-.064em;font-weight:650}
.kicker,thead th,.stamp,footer,#clear{font:500 11px/1.4 ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:.065em;text-transform:uppercase}
.stamp{margin-left:21px;padding-left:21px;border-left:1px solid #555;color:#cacaca}
.hero{position:relative;isolation:isolate;padding:52px 0 56px;overflow:hidden}
.hero .kicker{color:#c6c6c6}
h1{font-size:clamp(52px,6.4vw,96px);line-height:1.04;font-weight:480;letter-spacing:-.065em;margin-top:14px}
h1 em{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:-.055em}
.art{position:absolute;inset:0 0 0 auto;width:43%;height:100%;z-index:-1}
button,select{min-height:44px}
button{border:0;background:none}
#print{gap:10px;border:1px solid #666;border-radius:24px;padding:0 18px;font-size:14px;align-items:center}
#print:hover{background:white;color:#101010}
.interactive,.mobile,.print-only{display:none}
.js .interactive{display:flex}
.filters{gap:26px;padding:18px 0;border-bottom:1px solid #ccc}
.filters label{display:flex;gap:12px;align-items:center;font-size:14px;color:#555}
select{background:white;color:#111;border:1px solid #bdbdbd;border-radius:6px;padding-inline:12px;font-weight:500}
#clear{margin-left:auto;padding:0;text-decoration:underline;text-underline-offset:4px}
#clear:disabled{opacity:.5;cursor:default;text-decoration:none}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:44px 0 24px}
.kpis>div+div{border-left:1px solid #ccc;padding-left:clamp(16px,2vw,32px)}
dt,.mobile{font-size:14px;line-height:1.35;color:#505050}
dd{margin-top:12px;font-size:clamp(38px,4.6vw,66px);line-height:1.08;font-weight:500;letter-spacing:-.06em;overflow-wrap:anywhere}
dd.long{font-size:clamp(22px,2.5vw,34px)}
.note,.warning,.intro p,aside p,.empty p:not(.kicker){font-size:15px;color:#505050;line-height:1.55}
.note,.warning{max-width:82ch}
.warning{color:#141414;border-left:2px solid;padding:4px 0 4px 12px;margin-top:14px}
section,aside{padding-top:36px;margin-top:44px;border-top:1px solid #bdbdbd}
.intro{gap:28px;margin-bottom:24px;align-items:flex-start}
h2{font-size:clamp(30px,3.3vw,48px);line-height:1.08;letter-spacing:-.045em;font-weight:500}
.intro p{width:47%;max-width:58ch}
table{width:100%;border-spacing:0;table-layout:fixed;border-bottom:1px solid #cfcfcf;background:white}
td,th{text-align:right;padding:16px 20px;border-bottom:1px solid #e5e5e5;overflow-wrap:anywhere}
thead th{color:#545454;background:#f0f0f0;border-top:1px solid #ddd}
th:first-child{text-align:left;width:28%}
tbody th{font-weight:500;line-height:1.4}
td{font-size:20px;font-weight:550;letter-spacing:-.025em}
td svg{display:block;margin-top:8px}
tbody tr:hover{background:#f4f4f4}
.sources th span{display:block;color:#606060;font-size:13px;font-weight:400;margin-top:2px}
.sources td{font-size:17px}
@media screen and (min-width:981px),print{
 .project-areas td,.project-areas th{padding-inline:7px}
 .project-areas thead th{font-size:clamp(10px,.95vw,11px);letter-spacing:0}
 .project-areas th:first-child{width:22%}
}
aside{display:grid;grid-template-columns:1fr 1.3fr 1.3fr;gap:32px}
aside h2{font-size:24px}
footer{color:#606060;border-top:1px solid #ccc;margin-top:48px;padding-block:24px 36px}
.empty{padding:72px 0 36px}
.empty h2{margin:16px 0 14px}
.empty p{max-width:60ch}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media screen and (max-width:1000px){
 .wrap{width:calc(100% - 56px)}
 .filters{gap:18px}
 .filters label{display:grid;gap:6px}
 .kpis{grid-template-columns:repeat(2,minmax(0,1fr));row-gap:24px}
 .kpis>div:nth-child(3){padding-left:0;border:0}
 dd{font-size:48px}
 td,th{padding:14px}
 aside{grid-template-columns:1fr;gap:12px}
}
@media screen and (max-width:980px){
 .wrap{width:calc(100% - 36px)}
 .mast{min-height:70px}
 .stamp{display:none}
 #print{padding:0 14px}
 .hero{padding:34px 0}
 h1{font-size:clamp(36px,8vw,55px)}
 .art{width:55%;opacity:.35;right:-16%}
 .filters{flex-wrap:wrap;gap:12px}
 .filters label{flex:1;min-width:0}
 select{width:100%;min-width:0;padding-inline:6px}
 #clear{margin:0}
 .kpis{margin:28px 0 20px;gap:22px 12px}
 dt{font-size:13px;min-height:2.7em}
 dd{margin-top:6px;font-size:clamp(32px,7.5vw,46px)}
 .intro{display:block}
 .intro p{width:auto;margin-top:12px}
 section,aside{margin-top:30px;padding-top:26px}
 .intro{margin-bottom:16px}
 .note,.intro p,.warning,aside p{font-size:14px}
 table,tbody{display:block}
 thead{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
 tbody tr{display:grid;border-top:1px solid #ccc;gap:12px;padding:16px}
 td,th,th:first-child{width:auto;padding:0;border:0}
 tbody th{font-size:17px}
 .mobile{display:block;font-weight:400;text-align:left;letter-spacing:0;font-size:13px}
 .matrix td{display:grid;align-items:center;grid-template-columns:minmax(90px,1.1fr) minmax(20px,2fr) minmax(42px,auto);gap:10px;font-size:16px}
 .matrix td svg{grid-area:1/2;margin:0}
 .matrix .value{grid-area:1/3}
 .sources tr{grid-template-columns:repeat(2,minmax(0,1fr))}
 .sources th{grid-column:1/-1}
 .sources th span{display:inline;margin-left:6px}
 .sources td{text-align:left}
 .sources .mobile{margin-bottom:4px}
 footer{font-size:10px;margin-top:30px}
}
@media screen and (max-width:540px){
 .filters{column-gap:16px}
 .filters label{flex:1 1 100%;grid-template-columns:60px minmax(0,1fr);align-items:center}
 .filters #clear{width:100%;text-align:left}
 .kicker{font-size:10px}
}
@page{size:A4;margin:14mm 12mm}
@media print{
 .js .interactive,.art,footer{display:none!important}
 .wrap{width:100%}
 .print-only{display:block;font-size:10pt}
 :root,header,.kicker,.stamp,.hero .kicker{background:white;color:black}
 .mast{min-height:30px;border-bottom:1px solid #888}
 .brand{font-size:18px}
 .hero{padding:12px 0}
 h1{font-size:34px;margin-top:6px}
 .kpis{margin:15px 0 10px}
 dt,.intro p,.note,.warning,aside p{font-size:9pt}
 dd,dd.long{font-size:21pt;margin-top:4px}
 section,aside{margin-top:18px;padding-top:14px}
 .intro{margin-bottom:10px;break-after:avoid}
 h2,aside h2{font-size:16pt}
 table{font-size:9pt}
 td,th,.sources td,.sources th span,thead th{font-size:9pt;letter-spacing:0;padding:6px 8px}
 .sources th span{padding:0}
 .project-areas thead th{font:600 8pt/1.25 Arial,sans-serif;text-transform:none;padding-inline:2px}
 tr,aside,.kpis{break-inside:avoid}
 td svg{margin-top:3px;height:4px;print-color-adjust:exact}
 aside{grid-template-columns:1fr;gap:5px}
}
`;

function ornament() {
  const curves = Array.from({ length: 25 }, (_, i) => {
    const path = `M0 ${240 - i * 5} C136 ${242 - i * 12} 180 ${-110 + i * 19} 297 121 S443 ${370 - i * 12} 560 ${8 + i * 6}`;
    return `<path d="${path}"/>`;
  });
  return `<svg class="art" viewBox="0 0 560 250" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs><linearGradient id="silver"><stop stop-color="#101010"/><stop offset=".6" stop-color="#aaa"/><stop offset="1" stop-color="#333"/></linearGradient></defs>
    <g stroke="url(#silver)" stroke-width=".8">${curves.join('')}</g>
  </svg>`;
}

function choose(id, name, all, choices, available) {
  const options = Object.entries(choices)
    .filter(([key]) => available.has(key))
    .map(([key, label]) => `<option value="${key}">${label}</option>`).join('');
  return `<label>${name}<select id="${id}" autocomplete="off"><option value="">${all}</option>${options}</select></label>`;
}

function inline(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

function hash(content) {
  return 'sha256-' + createHash('sha256').update(content).digest('base64');
}

export function report(text) {
  const rows = parseExport(text);
  const initial = view(summarize(rows), labels);
  const controls = rows.length ? `<div class="filters interactive">
      ${choose('language', 'Idioma', 'Todos os idiomas', labels.locales, new Set(rows.map(row => row.locale)))}
      ${choose('source', 'Origem', 'Todas as origens', labels.sources, new Set(rows.map(row => row.source)))}
      <button type="button" id="clear" disabled>Limpar filtros</button>
    </div>` : '';
  const script = rows.length ? `(() => {
    const labels = ${inline(labels)};
    ${summarize.toString()}
    ${view.toString()}
    ${attach.toString()}
    attach(${inline(rows)}, labels);
  })();`.replace(/\r\n/g, '\n') : `document.querySelector('#print').addEventListener('click', () => window.print());
  document.documentElement.classList.add('js');`;
  const policy = `default-src 'none'; base-uri 'none'; form-action 'none'; img-src data:; style-src '${hash(css)}'; script-src '${hash(script)}'`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${policy}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <link rel="icon" href="data:,">
  <title>Uso das soluções · AliaCode</title>
  <style>${css}</style>
</head>
<body>
  <header>
    <div class="wrap">
      <div class="mast">
        <div class="brand">AliaCode <span class="stamp">Relatório de produto</span></div>
        <button id="print" type="button" class="interactive">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M6 8V3h12v5M6 18H3V8h18v10h-3M6 14h12v8H6zM16 11h2"/>
          </svg>Imprimir
        </button>
      </div>
      <div class="hero">
        <p class="kicker">28 dias até a consulta · UTC</p>
        <h1>Uso das <em>soluções</em></h1>${ornament()}
      </div>
    </div>
  </header>
  <main class="wrap">
    ${controls}
    <p class="sr" id="status" role="status"></p>
    <div id="report">${initial}</div>
  </main>
  <footer class="wrap">AliaCode · Uso interno · Dados agregados</footer>
  <script>${script}</script>
</body>
</html>
`;
}

async function main() {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of process.stdin) {
      size += chunk.length;
      validate(size <= maxBytes);
      chunks.push(chunk);
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
    process.stdout.write(report(text));
  } catch {
    // Do not echo input, JSON parse fragments, query metadata or service messages.
    process.stderr.write('Exportação inválida. Use o JSON de uma única execução bem-sucedida de scripts/engagement.sql, sem alterações (até 512 KiB).\n');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
