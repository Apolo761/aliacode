import { areas, readingOrder, type Area, type Locale } from '../content/site';
import type { Scenario, workflowCopy } from '../content/workflows';
import { calculator } from './calculator';
import { trackMetric } from './metrics';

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
  let initialized = false;
  let active: Area = 'atendimento';
  let alternate = false;
  const flow = () => examples[active][alternate ? 'exception' : 'regular'];
  const simulator = calculator({ locale, copy, examples, names, flow });

  // Only carry a known area and section across languages. Discard arbitrary URL data.
  const languages = document.querySelector<HTMLElement>('.language-switch')!;
  const links = languages.querySelectorAll<HTMLAnchorElement>('[data-language-path]');
  function syncLanguages(useViewport = false) {
    const area = areaFromUrl();
    const hash = (useViewport && readingSection()) || location.hash.slice(1);
    const section = hash !== 'inicio' && readingOrder.some(id => id === hash) ? '#' + hash : '';
    links.forEach(link => {
      const href = link.dataset.languagePath! + (area ? '?area=' + area : '') + section;
      if (link.getAttribute('href') !== href) link.setAttribute('href', href);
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
    // The generic introduction and the explicit first area share a workflow.
    // Back/forward can change just the introduction. Keep edits and the exception.
    const segment = buttons.find(button => button.dataset.segment === area);
    const lead = explicit ? segment?.dataset.description ?? intro : intro;
    if (description.textContent !== lead) description.textContent = lead;
    syncLanguages();
    if (initialized && active === area) return;
    initialized = true;
    active = area;
    for (const button of buttons) {
      const selected = (button.dataset.scenario ?? button.dataset.segment) === area;
      button.setAttribute('aria-pressed', String(selected));
    }
    alternate = false;
    document.getElementById('scenario-title')!.textContent = examples[area].title;
    document.getElementById('scenario-description')!.textContent = examples[area].description;
    renderFlow();
    simulator.load(active);
  }

  function change(area: Area) {
    if (active === area && areaFromUrl() === area) return;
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
  window.addEventListener('hashchange', () => {
    if (!openStaticLink()) syncLanguages();
  });
  // A scrollbar drag, keyboard navigation or touch can leave the URL hash stale.
  // Resolve again on activation for browsers without scrollend and focused links.
  const syncVisible = () => syncLanguages(true);
  window.addEventListener('scrollend', syncVisible);
  languages.addEventListener('pointerdown', syncVisible);
  languages.addEventListener('focusin', syncVisible);
  languages.addEventListener('click', syncVisible);
  window.addEventListener('popstate', restore);
  document.querySelectorAll<HTMLElement>('[data-static]').forEach(el => { el.hidden = true; });
  document.querySelectorAll<HTMLElement>('[data-interactive], [data-segments]').forEach(el => { el.hidden = false; });
  if (!openStaticLink()) restore();
}
