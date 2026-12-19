import type { APIRoute } from 'astro';
import { pagePairs } from '../lib/service-routes';

export const GET: APIRoute = ({ site }) => {
  // Only static, trusted path segments are used here. Keep each translation reciprocal.
  const xml = pagePairs.flatMap(pair => {
    const links = Object.entries({ ...pair, 'x-default': pair['pt-BR'] })
      .map(([lang, path]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${new URL(path, site)}" />`)
      .join('\n');
    return Object.values(pair).map(path => `  <url>
    <loc>${new URL(path, site)}</loc>
${links}
  </url>`);
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${xml.join('\n')}
</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
