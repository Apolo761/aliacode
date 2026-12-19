import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const integrations = [
  ['whatsapp', 'WhatsApp'], ['stripe','stripe'], ['hubspot','HubSpot'], ['github','GitHub'],
  ['notion','Notion'], ['shopify','shopify'], ['googlesheets','Google Sheets'], ['zapier','Zapier'],
] as const;

// Build once from the licensed local icons, retaining the original public URLs.
const symbols = integrations.map(([slug]) => {
  const source = readFileSync(`public/integrations/${slug}.svg`, 'utf8');
  const path = source.match(/<path d="[^"]+"\s*\/>/g);
  if (path?.length !== 1 || !source.includes('viewBox="0 0 24 24"')) {
    throw new Error(`Unexpected integration icon: ${slug}`);
  }
  return `<symbol id="${slug}" viewBox="0 0 24 24">${path[0]}</symbol>`;
});
export const sprite = `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join('')}</svg>`;
export const version = createHash('sha256').update(sprite).digest('hex').slice(0, 12);
export const spriteUrl = `/integrations/marks-${version}.svg`;
