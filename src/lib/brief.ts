import { PDFDocument, PDFString, PageSizes, StandardFonts, degrees, grayscale } from 'pdf-lib';
import type { Area, Locale } from '../content/site';
import type { Flow, Scenario, workflowCopy } from '../content/workflows';
import { duration, estimate, fields, type Inputs } from './estimator';

type Brief = {
  locale: Locale;
  area: Area;
  inputs: Inputs;
  example: Scenario;
  flow: Flow;
  names: Record<Area, string>;
  copy: typeof workflowCopy[Locale];
  url: string;
};

// The file can be forwarded. Never copy a page's query, fragment or credentials.
function exampleLink(url: string, locale: Locale, area: Area) {
  const origin = new URL(url);
  if (!['https:', 'http:'].includes(origin.protocol)) throw new Error('Invalid example URL');
  const link = new URL(locale === 'en' ? '/en/' : '/', origin.origin);
  link.searchParams.set('area', area);
  link.hash = 'caso-' + area;
  return link;
}

/** One A4 page, generated entirely in the browser after a download request. */
export async function createBrief({
  locale, area, inputs, example, flow, names, copy, url,
}: Brief): Promise<Uint8Array> {
  const time = estimate(inputs);
  if (!time) throw new RangeError('Invalid estimate');
  const link = exampleLink(url, locale, area);
  const doc = await PDFDocument.create();
  doc.setTitle('AliaCode — ' + copy.brief + ' / ' + names[area]);
  doc.setAuthor('AliaCode');
  doc.setCreator('AliaCode');
  doc.setLanguage(locale);

  const page = doc.addPage(PageSizes.A4);
  const { width, height } = page.getSize();
  const [body, bold, italic] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.TimesRomanItalic),
  ]);
  const margin = 40;
  const right = width - margin;
  const span = right - margin;
  const ink = grayscale(0.07), muted = grayscale(0.33), rule = grayscale(0.81), white = grayscale(1);

  // These three standard fonts share WinAnsi. Keep accents and typographic quotes.
  const charset = new Set(body.getCharacterSet());
  function printable(text: string) {
    const normalized = text.normalize('NFC').replace(/\s+/g, ' ').replace(/−/g, '-');
    return Array.from(normalized, c => charset.has(c.codePointAt(0)!) ? c : '?').join('');
  }

  // Measurements use points from the top of the page, with text on its baseline.
  function line(text: string, x: number, y: number, size: number, font = body, color = ink,
                maxWidth = right - x, alignRight = false) {
    const value = printable(text);
    const fit = Math.min(size, maxWidth / font.widthOfTextAtSize(value, 1));
    const length = font.widthOfTextAtSize(value, fit);
    page.drawText(value, { x: alignRight ? x - length : x, y: height - y, font, size: fit, color });
    return length;
  }
  function paragraph(text: string, x: number, y: number, maxWidth: number, size: number,
                     font = body, color = ink) {
    page.drawText(printable(text), {
      x, y: height - y, maxWidth, font, size, color, lineHeight: size * 1.32,
    });
  }
  function rect(x: number, top: number, w: number, h: number, color = rule) {
    if (w > 0) page.drawRectangle({ x, y: height - top - h, width: w, height: h, color });
  }

  line('AliaCode', margin, 50, 19, bold);
  line(copy.brief.toLocaleUpperCase(locale), right, 49, 9.5, bold, muted, 260, true);
  rect(margin, 65, span, 0.8, ink);

  line(names[area].toLocaleUpperCase(locale), margin, 100, 10, bold, muted);
  line(example.title, margin, 140, 38, italic, ink, span - 122);
  // A light vector echo of the site's folded metal sculptures.
  for (let i = 0; i < 21; i++) {
    page.drawEllipse({
      x: right - 61 + i, y: height - 117,
      xScale: 39, yScale: 14, rotate: degrees(3 * i - 16),
      borderWidth: 0.55, borderColor: grayscale(0.12 + i * 0.017),
    });
  }

  rect(margin, 171, span, 126, ink);
  const inset = margin + 20;
  const divider = margin + span / 2;
  const chartX = divider + 20;
  const chartWidth = right - 20 - chartX;
  line(copy.saved, inset, 213, 11, body, grayscale(0.86));
  line(duration(time.saved, locale), inset, 258, 37, bold, white, chartWidth);
  rect(divider, 195, 0.6, 78, grayscale(0.36));
  for (const [index, key] of (['before', 'after'] as const).entries()) {
    const y = 206 + index * 47;
    line(copy[key], chartX, y, 10, body, white, chartWidth * 0.53);
    line(duration(time[key], locale), right - 20, y, 10.5, bold, white, chartWidth * 0.45, true);
    rect(chartX, y + 10, chartWidth, 6, grayscale(0.32));
    rect(chartX, y + 10, chartWidth * time[key] / time.before, 6, white);
  }

  const column = (span + 18) / 3;
  fields.forEach((field, index) => {
    const x = margin + column * index;
    const unit = field === 'percent' ? '%' : ' ' + copy.units[field];
    line(copy.fields[field], x, 327, 10, body, muted, column - 18);
    line(inputs[field].toLocaleString(locale) + unit, x, 351, 16, bold, ink, column - 18);
  });
  paragraph(copy.limits, margin, 377, span, 10.2, body, muted);

  rect(margin, 431, span, 0.8, ink);
  line(copy.choose, margin, 458, 15, bold);
  line(flow.tag, right, 457, 11, bold, muted, span / 2, true);
  [flow.input, flow.action, flow.output].forEach((text, i) => {
    const y = 490 + i * 43;
    if (i) rect(margin, y - 18, span, 0.5);
    line('0' + (i + 1), margin, y, 9.5, body, muted);
    line(copy.steps[i], margin + 27, y, 10.5, bold);
    paragraph(text, margin + 125, y, span - 125, 11);
  });
  line(copy.note, margin, 618, 9.5, body, muted);

  rect(margin, 641, span, 98, grayscale(0.95));
  line(copy.next, inset, 668, 11, bold);
  paragraph(example.check, inset, 694, span - 40, 16.5, italic);

  rect(margin, 765, span, 0.7);
  const label = link.host + link.pathname + link.search + link.hash;
  const length = line(label, margin, 790, 10, body, ink, span - 85);
  rect(margin, 793, length, 0.5, muted);
  page.node.addAnnot(doc.context.register(doc.context.obj({
    Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0],
    Rect: [margin, height - 798, margin + length, height - 776],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(link.href) },
  })));
  line('01  /  01', right, 790, 9.5, bold, muted, 65, true);
  return doc.save();
}
