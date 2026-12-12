import { defaults, duration, estimate, fields, valid, type Field, type Inputs } from './estimator';
import { trackMetric } from './metrics';
import type { Area, Locale } from '../content/site';
import type { Flow, Scenario, workflowCopy } from '../content/workflows';

type Settings = {
  locale: Locale;
  copy: typeof workflowCopy[Locale];
  names: Record<Area, string>;
  examples: Record<Area, Scenario>;
  flow: () => Flow;
};

export function calculator({ locale, copy, names, examples, flow }: Settings) {
  const root = document.querySelector<HTMLElement>('.calculator')!;
  const element = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const input = (field: Field) => element<HTMLInputElement>('#' + field);
  const slider = (field: Field) => element<HTMLInputElement>('#range-' + field);
  const download = element<HTMLButtonElement>('[data-download]');
  const fallback = element<HTMLInputElement>('[data-fallback]');
  const message = element('[data-share-status]');
  const values = new Map<Area, Inputs>();
  let active: Area = 'atendimento';
  let requestId = 0;
  let generating = false;

  function read(): Inputs {
    return {
      volume: input('volume').valueAsNumber,
      minutes: input('minutes').valueAsNumber,
      percent: input('percent').valueAsNumber,
    };
  }

  function render() {
    const inputs = read();
    for (const field of fields) {
      const ok = valid(field, inputs[field]);
      input(field).setAttribute('aria-invalid', String(!ok));
      input(field).setAttribute('aria-describedby', 'unit-' + field + (ok ? '' : ' error-' + field));
      element('#error-' + field).hidden = ok;
      if (ok) slider(field).valueAsNumber = inputs[field];
    }
    const time = estimate(inputs);
    if (time) values.set(active, inputs);
    for (const key of ['saved', 'before', 'after'] as const) {
      element('#time-' + key).textContent = time ? duration(time[key], locale) : '—';
    }
    element('[data-quick-estimate]').textContent = element('#time-saved').textContent;
    download.disabled = !time;
    element('[data-projected-bar]').style.width = time ? (100 * time.after / time.before) + '%' : '0%';
    root.classList.toggle('invalid', !time);
    return !!time;
  }

  function load(area: Area) {
    active = area;
    const inputs = values.get(area) ?? defaults[area];
    for (const field of fields) input(field).valueAsNumber = inputs[field];
    element<HTMLSelectElement>('[data-current-area]').value = area;
    requestId++;
    fallback.hidden = true;
    message.textContent = '';
    render();
  }

  for (const field of fields) {
    input(field).addEventListener('input', () => {
      if (render()) trackMetric('estimate', active);
    });
    slider(field).addEventListener('input', () => {
      input(field).valueAsNumber = slider(field).valueAsNumber;
      if (render()) trackMetric('estimate', active);
    });
  }
  element('[data-reset]').addEventListener('click', () => {
    values.delete(active);
    load(active);
  });

  function shareUrl() {
    const url = new URL(document.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href);
    url.searchParams.set('area', active);
    url.hash = 'caso-' + active;
    return url.href;
  }

  element('[data-share]').addEventListener('click', async () => {
    const url = shareUrl();
    const pending = ++requestId;
    fallback.hidden = true;
    try {
      await navigator.clipboard.writeText(url);
      if (requestId !== pending) return;
      trackMetric('share', active);
      message.textContent = copy.shared;
    } catch {
      if (requestId !== pending) return;
      message.textContent = copy.fallback;
      fallback.value = url;
      fallback.hidden = false;
      fallback.select();
      fallback.focus();
    }
  });

  download.addEventListener('click', async () => {
    const inputs = read();
    if (generating || !estimate(inputs)) return;
    const area = active;
    const currentFlow = flow();
    const snapshot = { locale, area, inputs, example: examples[area], flow: currentFlow, names, copy, url: shareUrl() };
    generating = true;
    download.setAttribute('aria-disabled', 'true');
    download.setAttribute('aria-busy', 'true');
    const pending = ++requestId;
    message.textContent = copy.preparing;
    try {
      const { createBrief } = await import('./brief');
      const bytes = await createBrief(snapshot);
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
      const anchor = document.createElement('a');
      anchor.download = 'AliaCode-' + area + '-' + locale + '.pdf';
      anchor.href = URL.createObjectURL(blob);
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 30_000);
      if (pending === requestId) message.textContent = copy.downloaded;
      trackMetric('download', area);
    } catch {
      if (pending === requestId) message.textContent = copy.retry;
    } finally {
      generating = false;
      download.removeAttribute('aria-busy');
      download.removeAttribute('aria-disabled');
      download.disabled = !estimate(read());
    }
  });

  return { load };
}
