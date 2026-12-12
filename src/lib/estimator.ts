export const fields = ['volume', 'minutes', 'percent'] as const;
export type Field = typeof fields[number];
export type Inputs = Record<Field, number>;
export const bounds = {
  volume: [1, 10_000],
  minutes: [1, 120],
  percent: [0, 100],
} as const;

// Illustrative assumptions only. They are never included in analytics or URLs.
export const defaults = {
  atendimento: { volume: 1200, minutes: 6, percent: 40 },
  operacao: { volume: 600, minutes: 12, percent: 50 },
  conhecimento: { volume: 400, minutes: 9, percent: 30 },
} as const;

export function valid(field: Field, value: number) {
  const [min, max] = bounds[field];
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

export function estimate(inputs: Inputs) {
  if (!fields.every(field => valid(field, inputs[field]))) return null;
  const { volume, minutes, percent } = inputs;
  const before = volume * minutes;
  // Round once so the projected and saved time always add up to the original.
  const saved = Math.round(before * percent / 100);
  return { before, after: before - saved, saved };
}

export function duration(minutes: number, locale: string) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [];
  if (hours || !rest) parts.push(hours.toLocaleString(locale) + ' h');
  if (rest) parts.push(rest + ' min');
  return parts.join(' ');
}
