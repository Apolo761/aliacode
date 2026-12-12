import { campaignSource, isMetric } from './metrics-schema.js';

const preference = 'aliacode:metrics:v1';
const lifetime = 180;
const today = () => Math.floor(Date.now() / 86_400_000);
const sent = new Set<string>();
let input: HTMLInputElement | null = null;
let source: string | undefined;

function privacySignal() {
  const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
  return browser.doNotTrack === '1' || browser.globalPrivacyControl === true;
}

// Store only the UTC expiry day. No ID or precise opt-in timestamp.
function allowed() {
  if (privacySignal()) return false;
  try {
    const stored = localStorage.getItem(preference);
    if (stored === null) return false;
    const expiry = Number(stored);
    const day = today();
    if (Number.isInteger(expiry) && day < expiry && expiry <= day + lifetime) return true;
    localStorage.removeItem(preference);
  } catch {
    // Storage can be denied by browser settings. Stay opted out.
    return undefined;
  }
  return false;
}

/** Explicit calls are useful for successful actions and simulator changes. */
export function trackMetric(event: string, scenario?: string) {
  if (!input?.checked) return;
  if (!scenario && ['estimate', 'share', 'download'].includes(event)) {
    scenario = document.querySelector<HTMLElement>('[data-scenario][aria-pressed="true"]')?.dataset.scenario;
  }
  const key = event + '/' + (scenario ?? 'none');
  if (sent.has(key)) return;
  if (!allowed()) {
    input.checked = false;
    return;
  }
  source ??= campaignSource(location.search);
  const payload = {
    event, locale: document.documentElement.lang, scenario: scenario ?? 'none',
    source, consent: true,
  };
  if (!isMetric(payload)) return;
  sent.add(key);
  void fetch('/api/metrics', {
    method: 'POST', mode: 'same-origin', credentials: 'omit', redirect: 'error',
    referrerPolicy: 'origin', keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => { /* Metrics must never block the interface or retry a write. */ });
}

export function initMetrics() {
  if (import.meta.env.PUBLIC_METRICS_ENABLED !== 'true' || input || privacySignal()) return;
  const controls = document.querySelector<HTMLElement>('[data-metrics-controls]');
  const preferences = document.querySelector<HTMLAnchorElement>('[data-consent-link]');
  const checkbox = controls?.querySelector<HTMLInputElement>('[data-metrics-consent]');
  if (!controls || !checkbox) return;

  input = checkbox;
  const sync = () => {
    const state = allowed();
    controls.hidden = state === undefined || privacySignal();
    if (preferences) preferences.hidden = controls.hidden;
    checkbox.checked = state === true;
    if (!checkbox.checked) source = undefined;
  };
  sync();
  window.addEventListener('pageshow', sync);
  window.addEventListener('storage', ({ key }) => {
    if (key === preference || key === null) {
      sync();
      if (checkbox.checked) trackMetric('page');
    }
  });
  checkbox.addEventListener('change', () => {
    try {
      if (checkbox.checked) localStorage.setItem(preference, String(today() + lifetime));
      else {
        source = undefined;
        localStorage.removeItem(preference);
      }
    } catch {
      checkbox.checked = false;
      controls.hidden = true;
      if (preferences) preferences.hidden = true;
      return;
    }
    if (checkbox.checked) trackMetric('page');
  });
  document.addEventListener('click', ({ target, isTrusted }) => {
    if (!checkbox.checked || !isTrusted || !(target instanceof Element)) return;
    const action = target.closest<HTMLElement>('[data-metric], [data-scenario], [data-language-path]');
    if (!action) return;
    const { metric, segment, solution, scenario, languagePath } = action.dataset;
    if (metric) trackMetric(metric, segment ?? solution);
    else if (scenario) trackMetric('scenario', scenario);
    else if (languagePath && !action.hasAttribute('aria-current')) trackMetric('language');
  });
  document.querySelectorAll<HTMLDetailsElement>('.faq details').forEach(item => {
    item.addEventListener('toggle', () => { if (item.open) trackMetric('faq'); });
  });
  trackMetric('page');
}
