// Shared by the browser and the Pages Function. No free-form dimensions.
const general = ['page', 'hero', 'nav', 'language', 'faq', 'closing'];
const segmented = ['segment', 'scenario', 'exception', 'solution', 'estimate', 'share', 'download'];
const scenarios = ['atendimento', 'operacao', 'conhecimento'];
const campaigns = ['google', 'bing', 'linkedin', 'instagram', 'facebook', 'meta', 'youtube', 'newsletter', 'partner'];

/** @param {string} search */
export function campaignSource(search) {
  const values = new URLSearchParams(search).getAll('utm_source');
  if (values.length === 0) return 'untagged';
  const source = values[0].trim().toLowerCase();
  return values.length === 1 && campaigns.includes(source) ? source : 'other';
}

/** @param {unknown} payload */
export function isMetric(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
  if (Object.keys(payload).length !== 5) return false;
  const { event, locale, scenario, source, consent } = /** @type {Record<string, unknown>} */ (payload);
  if (consent !== true || (locale !== 'pt-BR' && locale !== 'en')) return false;
  if (typeof event !== 'string' || typeof scenario !== 'string' || typeof source !== 'string') return false;
  if (source !== 'untagged' && source !== 'other' && !campaigns.includes(source)) return false;
  return general.includes(event)
    ? scenario === 'none'
    : segmented.includes(event) && scenarios.includes(scenario);
}
