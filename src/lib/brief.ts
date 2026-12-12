import {
  PDFDocument, PDFHexString, PDFName, PDFOperator, PDFOperatorNames, PDFString,
  PageSizes, StandardFonts, endMarkedContent, grayscale,
} from 'pdf-lib';

export type Brief = {
  locale: 'pt-BR' | 'en';
  title: string;
  problem: string;
  systems: string[];
  steps: [string, string, string];
  outcome: string;
  control: string;
  measure: string;
  pilot: string;
  url: string;
};

const labels = {
  'pt-BR': {
    name: 'Projeto de IA', problem: 'Desafio', systems: 'Sistemas', pending: 'A definir',
    workflow: 'Como funciona', stages: ['Informação', 'Ação da IA', 'Entrega'],
    outcome: 'Resultado esperado', control: 'Controle humano', measure: 'Como medir',
    pilot: 'Primeiro piloto', link: 'Abrir exemplo na AliaCode',
  },
  en: {
    name: 'AI project', problem: 'Challenge', systems: 'Systems', pending: 'To be defined',
    workflow: 'How it works', stages: ['Input', 'AI action', 'Delivery'],
    outcome: 'Expected outcome', control: 'Human oversight', measure: 'How to measure',
    pilot: 'First pilot', link: 'Open example on AliaCode',
  },
};

// Source artwork from Logo.astro, kept as paths for sharp print at any resolution.
const wordmark = [
  'M0 66 32 0h15l32 66H64L39.5 15 15 66Z',
  'M83 0h13v50h42l-7 16H83Z',
  'M144 0h13v66h-13Z',
  'm162 66 32-66h15l32 66h-15l-24.5-51L177 66Z',
  'M303 0v16h-42q-6 0-6 8v18q0 8 6 8h42v16h-44q-17 0-17-21V21q0-21 17-21Z',
  'M326 0h34q17 0 17 21v24q0 21-17 21h-34q-17 0-17-21V21q0-21 17-21Zm2 16q-6 0-6 8v18q0 8 6 8h30q6 0 6-8V24q0-8-6-8Z',
  'M386 0h43q18 0 18 21v24q0 21-18 21h-43V25h13v25h28q7 0 7-8V24q0-8-7-8h-41Z',
  'M454 0h61v16h-61Zm0 25h61v16h-61Zm0 25h61v16h-61Z',
];

// Never forward input, identifiers, custom domains, credentials or tracking data.
function projectLink({ locale, url }: Brief) {
  const link = new URL(locale === 'en' ? 'https://aliacode.com/en/' : 'https://aliacode.com/');
  const choices = ['sales', 'support', 'documents', 'knowledge', 'forecast', 'scheduling', 'vision'];
  link.hash = 'projeto';
  try {
    const keys = new URL(url, link).searchParams.getAll('ai');
    if (keys.length === 1 && choices.includes(keys[0])) link.searchParams.set('ai', keys[0]);
  } catch {
    // If the source is malformed, the link still opens the project section.
  }
  return link.href;
}

const clean = (text: string) => text.normalize('NFC')
  .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ')
  .replace(/\s+/gu, ' ').trim();

/** Called from the lazy PDF entry point. No network access or persistent storage. */
export async function createBrief(data: Brief): Promise<Uint8Array> {
  const copy = labels[data.locale];
  const doc = await PDFDocument.create();
  doc.setTitle('AliaCode — ' + copy.name);
  doc.setAuthor('AliaCode');
  doc.setCreator('AliaCode');
  doc.setLanguage(data.locale);
  const page = doc.addPage(PageSizes.A4);
  const { width, height } = page.getSize();
  const [body, bold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);
  const ink = grayscale(.05), muted = grayscale(.32), white = grayscale(1);
  const rule = grayscale(.79), light = grayscale(.76);
  const margin = 36, right = width - margin, span = right - margin;

  function rect(x: number, top: number, w: number, h: number, color = rule) {
    page.drawRectangle({ x, y: height - top - h, width: w, height: h, color });
  }
  function label(text: string, x: number, baseline: number, size: number, color = ink, font = bold) {
    page.drawText(text, { x, y: height - baseline, size, color, font });
  }

  // PDF standard fonts use WinAnsi. Render only unsupported lines with browser
  // fonts, retaining their actual Unicode text for extraction and screen readers.
  const charset = new Set(body.getCharacterSet());
  const supported = (char: string) => charset.has(char.codePointAt(0)!);
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(data.locale, { granularity: 'grapheme' }) : undefined;
  const graphemes = (text: string) => segmenter
    ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);

  async function block(text: string, x: number, top: number, w: number, h: number,
                       preferred: number, color = ink, font = body) {
    const value = clean(text) || copy.pending;
    const normal = Array.from(value).every(supported);
    const ctx = !normal && typeof document !== 'undefined'
      ? document.createElement('canvas').getContext('2d') : null;
    const face = (px: number) => (font === bold ? 'bold ' : '') + px + 'px Arial, sans-serif';
    if (ctx) ctx.font = face(64);

    // Wrap based on glyph advance, including long strings with no word breaks.
    const widths = new Map<string, number>();
    function advance(char: string) {
      if (!widths.has(char)) {
        const unit = ctx ? ctx.measureText(char).width / 64
          : font.widthOfTextAtSize(Array.from(char, c => supported(c) ? c : '?').join(''), 1);
        widths.set(char, unit);
      }
      return widths.get(char)!;
    }
    const words = value.split(' ').map(word => ({ word, chars: graphemes(word) }));
    function wrap(size: number) {
      const lines: string[] = [];
      let line = '', used = 0;
      const limit = w / size;
      for (const { word, chars } of words) {
        const length = chars.reduce((sum, c) => sum + advance(c), 0);
        if (line && used + advance(' ') + length > limit) {
          lines.push(line);
          line = '';
          used = 0;
        }
        if (line) { line += ' '; used += advance(' '); }
        if (length <= limit) {
          line += word;
          used += length;
          continue;
        }
        for (const c of chars) {
          if (line && used + advance(c) > limit) {
            lines.push(line);
            line = '';
            used = 0;
          }
          line += c;
          used += advance(c);
        }
      }
      return [...lines, line];
    }

    const leading = font === bold ? 1.13 : 1.31;
    let size = preferred;
    let lines = wrap(size);
    while (lines.length * size * leading > h) {
      size -= .25;
      if (size < 6) throw new RangeError('Project text exceeds the single-page layout');
      lines = wrap(size);
    }
    for (const [i, line] of lines.entries()) {
      const baseline = top + size * (.91 + i * leading);
      if (Array.from(line).every(supported)) {
        label(line, x, baseline, size, color, font);
        continue;
      }
      // The operator receives only a hex-encoded string, never raw user input.
      const actual = PDFHexString.fromText(line);
      page.pushOperators(PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence,
        [PDFName.of('Span'), '<< /ActualText', actual, '>>']));
      const fallback = Array.from(line, c => supported(c) ? c : '?').join('');
      page.drawText(fallback, {
        x, y: height - baseline, size: Math.min(size, w / font.widthOfTextAtSize(fallback, 1)),
        color, font, opacity: ctx ? 0 : 1,
      });
      page.pushOperators(endMarkedContent());
      if (ctx) {
        const scale = 4;
        ctx.canvas.width = Math.ceil((w + 4) * scale);
        ctx.canvas.height = Math.ceil(size * 1.6 * scale);
        ctx.scale(scale, scale);
        ctx.font = face(size);
        ctx.fillStyle = 'hsl(0, 0%, ' + color.gray * 100 + '%)';
        ctx.fillText(line, 2, size * 1.1, w);
        // System emoji fonts can override the specified text colour.
        const pixels = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
        const rgba = pixels.data;
        for (let p = 0; p < rgba.length; p += 4) {
          const gray = Math.round(.2126 * rgba[p] + .7152 * rgba[p + 1] + .0722 * rgba[p + 2]);
          rgba[p] = rgba[p + 1] = rgba[p + 2] = gray;
        }
        ctx.putImageData(pixels, 0, 0);
        const image = await doc.embedPng(ctx.canvas.toDataURL('image/png'));
        page.drawImage(image, {
          x: x - 2, y: height - baseline + size * 1.1 - image.height / scale,
          width: image.width / scale, height: image.height / scale,
        });
      }
    }
    return top + lines.length * size * leading;
  }

  // Masthead and project scope.
  for (const path of wordmark) page.drawSvgPath(path, { x: margin, y: height - 31, scale: .212, color: ink });
  const heading = copy.name.toLocaleUpperCase(data.locale);
  label(heading, right - bold.widthOfTextAtSize(heading, 10), 43, 10, muted);
  rect(margin, 61, span, .7);
  const titleBottom = await block(data.title, margin, 77, span, 57, 28, ink, bold);
  const challenge = titleBottom + 21;
  label(copy.problem, margin, challenge, 11);
  const bottom = await block(data.problem, margin, challenge + 9, span, 76, 12);
  const systemsTop = bottom + 14;
  label(copy.systems, margin, systemsTop + 10, 10.5, muted);
  const systems = data.systems.map(clean).filter(Boolean).join('   /   ');
  const systemsEnd = await block(systems, margin + 82, systemsTop, span - 82, 32, 11, ink, bold);

  // The three rows use any spare space from a shorter title or challenge.
  const flowTop = Math.max(239, systemsEnd + 18);
  const flowEnd = 481;
  const row = (flowEnd - flowTop - 52) / 3;
  rect(margin, flowTop, span, flowEnd - flowTop, ink);
  rect(margin, flowTop, 5, 40, light);
  label(copy.workflow, margin + 20, flowTop + 27, 16, white);
  for (const [i, step] of data.steps.entries()) {
    const y = flowTop + 42 + i * row;
    rect(margin + 20, y, span - 40, .55, muted);
    label('0' + (i + 1), margin + 20, y + 21, 10, light);
    label(copy.stages[i], margin + 48, y + 21, 11, white);
    await block(step, margin + 145, y + 11, span - 165, row - 14, 11.5, white);
  }

  label(copy.outcome, margin, 512, 13);
  await block(data.outcome, margin, 522, span, 48, 12.5);
  const half = (span - 28) / 2;
  for (const [i, key] of (['control', 'measure'] as const).entries()) {
    const x = margin + i * (half + 28);
    rect(x, 580, half, .7);
    label(copy[key], x, 602, 12);
    await block(data[key], x, 611, half, 67, 11, muted);
  }

  rect(margin, 690, span, 79, grayscale(.94));
  label(copy.pilot, margin + 17, 712, 12);
  await block(data.pilot, margin + 17, 720, span - 34, 40, 11.5);

  const link = projectLink(data);
  const length = bold.widthOfTextAtSize(copy.link, 10.5);
  label(copy.link, margin, 804, 10.5);
  rect(margin, 807, length, .6, ink);
  page.drawSvgPath('M0 9 9 0M1 0h8v8', {
    x: margin + length + 7, y: height - 796, borderWidth: 1.2, borderColor: ink,
  });
  page.node.addAnnot(doc.context.register(doc.context.obj({
    Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0],
    Rect: [margin, height - 813, margin + length + 20, height - 790],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(link) },
  })));
  label('01  /  01', right - 34, 804, 9.5, muted);
  return doc.save();
}
