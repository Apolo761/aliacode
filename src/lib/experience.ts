import { areas, type Area, type Locale } from '../content/site';
import type { Scenario, workflowCopy } from '../content/workflows';
import { calculator } from './calculator';
import { trackMetric } from './metrics';
import { sculpture } from './sculpture';

type Data = {
  examples: Record<Area, Scenario>;
  names: Record<Area, string>;
  copy: typeof workflowCopy[Locale];
};

function areaFromUrl() {
  const values = new URLSearchParams(location.search).getAll('area');
  return values.length === 1 ? areas.find(area => area === values[0]) : undefined;
}

export function initExperience(readingSection: () => string) {
  const { examples, names, copy }: Data = JSON.parse(document.getElementById('workflow-data')!.textContent!);
  const locale = document.documentElement.lang as Locale;
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-segment], [data-scenario]')];
  const branch = document.querySelector<HTMLButtonElement>('[data-branch]')!;
  const description = document.querySelector<HTMLElement>('[data-hero-description]')!;
  const intro = description.textContent;
  const art = sculpture(names);
  let active: Area = 'atendimento';
  let alternate = false;
  const flow = () => examples[active][alternate ? 'exception' : 'regular'];
  const simulator = calculator({ locale, copy, examples, names, flow });

  // Only carry a known area and section across languages. Discard arbitrary URL data.
  let scrolled = false;
  const sections = ['inicio', 'solucoes', 'possibilidades', 'simulador', 'processo', 'sobre', 'perguntas'];
  function syncLanguages(manual = false) {
    const area = areaFromUrl();
    const explicit = location.hash.slice(1);
    const visible = manual && (scrolled || !explicit) ? readingSection() : '';
    const hash = visible || explicit;
    const section = hash !== 'inicio' && sections.includes(hash) ? '#' + hash : '';
    document.querySelectorAll<HTMLAnchorElement>('[data-language-path]').forEach(link => {
      link.href = link.dataset.languagePath! + (area ? '?area=' + area : '') + section;
    });
  }

  function renderFlow() {
    const item = flow();
    for (const field of ['input', 'action', 'output', 'tag'] as const) {
      document.getElementById('scenario-' + field)!.textContent = item[field];
    }
    branch.querySelector('span')!.textContent = alternate ? copy.regular : copy.exception;
    document.getElementById('flow')!.classList.toggle('exception', alternate);
  }

  function select(area: Area, explicit: boolean) {
    const changed = active !== area;
    active = area;
    for (const button of buttons) {
      const selected = (button.dataset.scenario ?? button.dataset.segment) === area;
      button.setAttribute('aria-pressed', String(selected));
      if (selected && button.dataset.segment) {
        description.textContent = explicit ? button.dataset.description! : intro;
      }
    }
    alternate = false;
    document.getElementById('scenario-title')!.textContent = examples[area].title;
    document.getElementById('scenario-description')!.textContent = examples[area].description;
    renderFlow();
    simulator.load(active);
    if (changed) art.select(area);
    syncLanguages();
  }

  function change(area: Area) {
    const url = new URL(location.href);
    url.searchParams.set('area', area);
    history.replaceState(history.state, '', url);
    select(area, true);
  }

  for (const button of buttons) {
    button.addEventListener('click', () => change((button.dataset.scenario ?? button.dataset.segment) as Area));
  }

  const picker = document.querySelector<HTMLSelectElement>('[data-current-area]')!;
  picker.addEventListener('change', () => {
    const area = areas.find(value => value === picker.value);
    if (!area) return;
    const top = document.getElementById('simulador')!.getBoundingClientRect().top;
    change(area);
    // Different examples can occupy a different height above the calculator.
    const delta = document.getElementById('simulador')!.getBoundingClientRect().top - top;
    if (delta) window.scrollBy({ top: delta, behavior: 'instant' });
    trackMetric('scenario', area);
  });

  function showScenario(area: Area, focus: boolean) {
    const control = document.querySelector<HTMLButtonElement>('[data-scenario="' + area + '"]')!;
    if (focus) control.focus({ preventScroll: true });
    const section = document.getElementById('possibilidades')!;
    const required = control.getBoundingClientRect().bottom - section.getBoundingClientRect().top;
    const available = innerHeight - document.querySelector<HTMLElement>('[data-header]')!.offsetHeight;
    if (required + 16 > available) control.scrollIntoView({ block: 'center' });
    else section.scrollIntoView();
  }

  // Static fragment links still point to the correct article if scripts fail.
  // With JS, open the same example in the interactive version instead.
  function openStaticLink() {
    const area = areas.find(value => location.hash === '#caso-' + value);
    if (!area) return false;
    const url = new URL(location.href);
    url.searchParams.set('area', area);
    url.hash = 'possibilidades';
    history.replaceState(history.state, '', url);
    select(area, true);
    showScenario(area, false);
    return true;
  }

  document.querySelectorAll<HTMLAnchorElement>('[data-solution]').forEach(link => {
    const area = link.dataset.solution as Area;
    link.href = '?area=' + area + '#caso-' + area;
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
      event.preventDefault();
      const url = new URL(location.href);
      url.searchParams.set('area', area);
      url.hash = 'possibilidades';
      scrolled = false;
      history.pushState(null, '', url);
      select(area, true);
      showScenario(area, true);
    });
  });
  branch.addEventListener('click', () => {
    alternate = !alternate;
    renderFlow();
    if (alternate) trackMetric('exception', active);
  });

  function restore() {
    const area = areaFromUrl();
    select(area ?? 'atendimento', !!area);
  }
  const moved = () => { scrolled = true; };
  window.addEventListener('wheel', moved, { passive: true });
  window.addEventListener('touchmove', moved, { passive: true });
  window.addEventListener('keydown', event => {
    if (['PageDown', 'PageUp', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) moved();
  });
  window.addEventListener('hashchange', () => {
    scrolled = false;
    if (!openStaticLink()) syncLanguages();
  });
  const languages = document.querySelector('.language-switch')!;
  languages.addEventListener('pointerdown', () => syncLanguages(true));
  languages.addEventListener('focusin', () => syncLanguages(true));
  window.addEventListener('popstate', () => {
    if ((areaFromUrl() ?? 'atendimento') !== active) restore();
    else syncLanguages();
  });
  document.querySelectorAll<HTMLElement>('[data-static]').forEach(el => { el.hidden = true; });
  document.querySelectorAll<HTMLElement>('[data-interactive], [data-segments]').forEach(el => { el.hidden = false; });
  if (!openStaticLink()) restore();
}
