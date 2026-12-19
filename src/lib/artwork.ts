// Decorative continuations of the portrait's type, all drawn in local coordinates.
const glyphs = '·-+=xX0S8%#@';
const steps = 6;
const lastTile = (glyphs.length - 1) * steps;
const { sin, cos, abs, max, min, PI } = Math;
const turn = 2 * PI;
const clamp = (value: number) => min(1, max(0, value));
export type Draw = (delta: number, x: number, y: number, pointer: number) => void;

export function createArtwork(ctx: CanvasRenderingContext2D, name: string): Draw {
  const { canvas } = ctx;
  const dark = name === 'knot';
  const closing = name === 'tide';
  const atlas = document.createElement('canvas').getContext('2d')!;
  const field = name === 'dissolve' ? document.createElement('canvas').getContext('2d') : null;
  let tones: ImageData;
  let seconds = 0, progress: number | undefined;
  let width = 0, height = 0, ratio = 0, cell = 0, font = 0;
  let mx = 0, my = 0, force = 0;
  let light: Uint8ClampedArray | undefined;
  const host = canvas.parentElement!;
  const part = host.querySelector('image');
  const route = host.querySelector<SVGPathElement>('.route');
  const length = route?.getTotalLength() ?? 0;
  const points = route ? Array.from({length:501}, (_, i) => route.getPointAtLength(length * i / 500)) : [];
  const samples = Array.from(host.querySelector('#spectrum')?.getAttribute('d')?.matchAll(/v(\d+)/g) ?? [],
    match => Number(match[1]) / 2);

  // Bake the in-between shades into the atlas so a changing glyph still costs
  // just one copy per frame. Keep the ends of each transition sharp.
  function paintRow(color: string, y: number) {
    atlas.fillStyle = color;
    for (let i = 0; i <= lastTile; i++) {
      const index = Math.floor(i / steps);
      const mix = clamp((i % steps - 1) / (steps - 2));
      const x = (i + .5) * cell;
      atlas.globalAlpha = 1 - mix;
      atlas.fillText(glyphs[index], x, y);
      if (mix) {
        atlas.globalAlpha = mix;
        atlas.fillText(glyphs[index + 1], x, y);
      }
    }
  }

  function prepare(w: number, h: number, scale: number) {
    width = w;
    height = h;
    ratio = scale;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    font = dark ? min(10, max(6, w / 22)) : min(closing ? 16 : 14, max(10, w / 57));
    cell = Math.ceil(font * ratio * 1.4);
    atlas.canvas.width = cell * (lastTile + 1);
    atlas.canvas.height = field ? cell * 2 : cell;
    atlas.globalCompositeOperation = 'lighter';
    atlas.font = font * ratio + 'px ui-monospace, monospace';
    atlas.textAlign = 'center';
    atlas.textBaseline = 'middle';
    paintRow(dark ? '#141412' : '#fff', cell * .5);
    if (field) {
      paintRow('#050505', cell * 1.5);
      field.canvas.width = min(360, Math.ceil(width / 4));
      field.canvas.height = Math.ceil(height / 4);
      tones = field.createImageData(field.canvas.width, field.canvas.height);
    }
  }

  function letter(x: number, y: number, weight: number, opacity: number, inverse = false) {
    if (opacity < .045) return;
    if (!field && force && abs(x - mx) < 105 && abs(y - my) < 105) {
      const pull = force * max(0, 1 - Math.hypot(x - mx, y - my) / 105);
      x += (x - mx) * pull * .45;
      y += (y - my) * pull * .45;
      opacity += pull * .65;
      weight += pull;
    }
    const size = cell / ratio;
    ctx.globalAlpha = clamp(opacity);
    ctx.drawImage(atlas.canvas, Math.round(clamp(weight) * lastTile) * cell, inverse ? cell : 0, cell, cell,
      x - size / 2, y - size / 2, size, size);
  }

  // The paper and its characters share the same moving contour. Sample the
  // underlying ink at low resolution, then place crisp glyphs on either side.
  function dissolve(t: number, progress: number) {
    if (!field) return;
    const { width: cols, height: rows, data } = tones;
    const phase = t * .39;
    const span = min(8.2, 4 + width / 325);
    // Bend the whole edge near the pointer rather than scattering letters
    // away from the boundary. Scrolling down lets the paper rise a little.
    const touch = force * .026 * sin(PI * (my / height - .5)) * clamp(1 - abs(my / height - .5));
    const level = .5 + .045 * (.5 - clamp(progress));
    const edge = (x: number) => {
      const u = span * x;
      const drift = u + .65 * sin(u * 1.38 - phase);
      const bend = touch && touch / (1 + ((x * width - mx) / 95) ** 2);
      return level + bend + .126 * sin(drift + phase * .77) + .046 * cos(2.22*u - phase)
        + .017 * sin(4.1*drift + phase) + .008 * cos(8*u + phase * 1.4);
    };
    // Broaden the blend while keeping both ends flush with their sections.
    const softness = (x: number, boundary: number) =>
      min(.25 + .04 * sin(x * span * 3.2 - phase * 1.25), min(boundary, 1 - boundary) - .05);
    const tone = (x: number, y: number, d: number, soft: number) => {
      if (abs(d) >= soft + .029) return d > 0 ? 1 : 0;
      const eddy = .017 * sin(11*y + span*x*7 - phase) + .012 * sin(32*y - 16*span*x + phase);
      return clamp(.5 + (d + eddy) / (2 * soft));
    };
    for (let i = 0; i < cols; i++) {
      const x = (i+.5) / cols;
      const boundary = edge(x);
      const soft = softness(x, boundary);
      for (let j = 0; j < rows; j++) {
        const v = (j+.5) / rows;
        const p = tone(x, v, v - boundary, soft);
        const gray = p * p * (3 - 2*p);
        const k = 4 * (j*cols + i);
        data[k] = data[k+1] = 5 + 228 * gray;
        data[k+2] = 5 + 226 * gray;
        data[k+3] = 255;
      }
    }
    field.putImageData(tones, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(field.canvas, 0, 0, canvas.width / ratio, canvas.height / ratio);

    // Flow along the contour. Keep each fleck's offset stable as it travels.
    const dx = font * .73, dy = font * .9;
    const n = Math.ceil(.4 * height / dy);
    for (let j = -n; j <= n; j++) {
      const offset = t * (.61 + .4 * sin(j * .73)) + (j+n) * .41;
      for (let i = -1; i <= width / dx; i++) {
        const id = (i - Math.floor(offset)) * 41.72 + j * 73.14;
        const seed = sin(id * 5.12);
        const x = (i + offset % 1 + seed * .19) * dx;
        const u = x / width;
        const d = (j + .31 * cos(id) + .65 * sin(span*u*3 + j*.52 - phase)) * dy / height;
        const boundary = edge(u);
        const y = boundary + d;
        const fade = clamp((min(y, 1-y) - .09) * 11);
        if (!fade) continue;
        // Stagger the ink change so pale and dark glyphs coexist on the
        // same crest. Fade each one through zero as it swaps atlas rows.
        const light = tone(u, y, d, softness(u, boundary)) - .5;
        const ink = light + seed * .33;
        const feather = clamp(1.45 - abs(d) * 4);
        const alpha = clamp(.76 - abs(light)*1.13 + .28*cos(id*4.2) + .18*sin(id+t));
        const strength = .72 - abs(light)*.84 + seed*.32 + .2*sin(id+t);
        letter(x, y * height, strength, fade * feather * alpha * clamp(abs(ink)*12), ink > 0);
      }
    }
  }

  // A ruled surface. The front and back edges have different frequencies,
  // so the threads fan out and fold back across one another as the page moves.
  function fabric(t: number) {
    const cols = min(190, Math.ceil(width / (font * .75)));
    const rows = min(18, Math.round(height / 19));
    const phase = t * .82;
    // The closing SVG keeps its desktop width on phones. Skip the clipped ends.
    const crop = max(0, Math.floor((width - innerWidth) * .5 * cols / width) - 2);
    for (let j = 0; j < rows; j++) {
      const z = j / (rows - 1);
      const offset = t * (1.35 + z) + j * .47;
      const drift = offset % 1;
      const alpha = .2 + .8 * sin(PI * z);
      ctx.beginPath();
      for (let i = crop - 1; i <= cols - crop; i++) {
        const u = (i + drift) / cols;
        const x = width * u;
        const a = u * 6.5 - phase;
        const y = height * (.5 + .21 * sin(a + z * 2) + .12 * cos(a * .65 + phase * .65 - z * 2.8)
          + (z - .5) * (.22 + .16 * sin(a + phase * .36)));
        const glint = .5 + .5 * cos(2.4 * a + z * 4.6 + phase);
        const grain = .5 + .5 * sin(37.1 * (i - Math.floor(offset)) + j * 51.2 + t * 1.2);
        const ink = (.25 + .75 * glint) * alpha;
        if (j % 3 === 0) ctx.lineTo(x, y);
        letter(x, y, .62 * ink + .44 * grain, (.28 + .72 * grain) * ink);
      }
      if (j % 3 === 0) {
        ctx.strokeStyle = '#fff';
        ctx.globalAlpha = .08 * alpha;
        ctx.stroke();
      }
    }
  }

  // Project a rotating trefoil onto the character grid. At crossings, draw only
  // the closest part of the tube, shaded along its curved cross-section.
  const depth = new Float32Array(dark ? 64 * 64 : 0);
  const shade = new Float32Array(depth.length);
  const coverage = new Float32Array(depth.length);
  function knot(t: number) {
    const size = min(width, height) / 7.7;
    const step = font * .77;
    const n = Math.min(64, Math.ceil(min(width, height) / step));
    const tilt = .48 + .55 * sin(t * .5);
    const angle = t * .33;
    const radius = size * .58 / step;
    depth.fill(-10, 0, n*n);
    for (let j = 0; j < 220; j++) {
      const u = turn * j / 220;
      const x = sin(u) + 2 * sin(2*u);
      const y = cos(u) - 2 * cos(2*u);
      const z = -sin(3*u);
      const v = y * cos(tilt) - z * sin(tilt);
      const cx = n/2 + (x * cos(angle) - v * sin(angle)) * size / step;
      const cy = n/2 + (x * sin(angle) + v * cos(angle)) * size / step;
      const cz = y * sin(tilt) + z * cos(tilt);
      for (let row = max(0, Math.ceil(cy-radius)); row < n && row <= cy+radius; row++) {
        for (let col = max(0, Math.ceil(cx-radius)); col < n && col <= cx+radius; col++) {
          const dx = (col-cx) / radius, dy = (row-cy) / radius;
          const r = 1 - dx*dx - dy*dy;
          if (r <= 0) continue;
          const index = col + row*n;
          const face = Math.sqrt(r);
          const distance = cz + face * .58;
          if (distance > depth[index]) {
            depth[index] = distance;
            coverage[index] = clamp(r * radius);
            shade[index] = .32 + .48 * face + .21 * dx + .28 * dy + .12 * cos(u * 4 - 2 * t);
          }
        }
      }
    }
    for (let i = 0; i < n*n; i++) {
      if (depth[i] === -10) continue;
      letter(width/2 + (i % n - n/2) * step, height/2 + (Math.floor(i/n) - n/2) * step,
        shade[i], coverage[i] * (.73 + .12 * depth[i] + .12 * shade[i]));
    }
  }

  function stack(t: number) {
    for (let i = -21; i <= 21; i++) {
      const x = 320 + i * 11.5;
      const top = 296 - abs(x - 320) * .49;
      const flow = (t * (.35 + .11 * cos(i * 5)) + (i + 23) * .73) % 1;
      for (let j = 0; j < 7; j++) {
        const v = 1 - (flow + j / 7) % 1;
        const pulse = .5 + .5 * sin(i * .31 - t * 1.3 + v * 2.2);
        const weight = .47 + .45 * cos(i * 26 + j * 7.6 + t);
        letter(x / 640 * width, (top + 98 * v) / 548 * height, weight,
          (.18 + .7 * pulse) * sin(v * PI) * (.5 + weight * .48));
      }
    }
  }

  function audio(t: number) {
    const cursor = .5 - .5 * cos(t * 1.5);
    const x = width * (56 + 608 * cursor) / 720;
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = .72;
    ctx.fillRect(x, height * .155, 1, height * .69);
    // Extend the static SVG bars and draw their letters in the same pass.
    // This avoids asking WebKit to keep scaling a group within a patterned SVG.
    ctx.beginPath();
    samples.forEach((sample, i) => {
      const col = 1 + (width - 2) * (56 + 8*i) / 720;
      const beat = .5 + .5 * sin(t * 5 - i * .09) * cos(t * 1.7);
      const base = sample * (height - 2) / 500;
      const amp = base * (1 + beat * .2);
      ctx.moveTo(col, height / 2 - amp);
      ctx.lineTo(col, height / 2 - base);
      ctx.moveTo(col, height / 2 + base);
      ctx.lineTo(col, height / 2 + amp);
      if (width < 500 && i % 2) return;
      const d = abs(cursor - i / (samples.length-1));
      if (d > .24) return;
      const intensity = 1 - d / .24;
      const end = min(height * .32, amp + font * (1 + 3 * intensity));
      for (let j = amp + font * .7; j < end; j += font) {
        const weight = .5 + .5 * sin(i * 38 + j + t * 2);
        const alpha = intensity * clamp((end - j) / font);
        letter(col, height / 2 - j, weight, alpha);
        letter(col, height / 2 + j, 1-weight, alpha);
      }
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#f4f4f4';
    ctx.lineWidth = (width - 2) * 3 / 720;
    ctx.stroke();
  }

  function inspection(t: number) {
    // Sample the already loaded SVG image, never fetch or serialise it again.
    const cols = 86, rows = 40;
    if (!light && part) {
      const sample = document.createElement('canvas').getContext('2d');
      if (!sample) return;
      sample.canvas.width = cols;
      sample.canvas.height = rows;
      try {
        sample.drawImage(part, 0, 0, cols, rows);
        light = sample.getImageData(0, 0, cols, rows).data;
      } catch {
        // Some browsers disallow reading pixels of an embedded SVG.
        light = new Uint8ClampedArray();
      }
    }
    if (!light?.length) return;
    const line = .5 - .38 * cos(t * 1.12);
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = .69;
    ctx.fillRect(width * .07, line * height, width * .86, 1);
    const stride = width < 500 ? 2 : 1;
    for (let y = 2; y < rows - 2; y += stride) {
      const v = (y + .5) / rows;
      const a = max(0, 1 - abs(line - v) * 4.9);
      if (!a) continue;
      const py = v * height;
      ctx.globalAlpha = .84 * a;
      ctx.fillStyle = '#080808';
      ctx.fillRect(width * .07, py - height / rows * .5, width * .86, stride * height / rows + .5);
      for (let x = 6; x < cols-6; x += stride) {
        const luma = light[(y * cols + x)*4] / 255;
        const weight = Math.sqrt(luma) + .13 * sin(x * 5 + y + t);
        letter((x + .5) * width / cols, py, weight, a * (.2 + weight));
      }
    }
  }

  function map(t: number) {
    if (!points.length) return;
    const p = (t * .15) % 1;
    ctx.fillStyle = '#fff';
    for (let j = 0; j < 25; j++) {
      const fraction = p - j * .009;
      if (fraction < 0) break;
      const position = (points.length - 1) * fraction;
      const index = Math.floor(position);
      const a = points[index], b = points[index + 1];
      const x = (a.x + (b.x - a.x) * (position - index)) * width / 720;
      const y = (a.y + (b.y - a.y) * (position - index)) * height / 500;
      if (j === 0) {
        for (const radius of [19, 11, 5]) {
          ctx.globalAlpha = radius === 5 ? 1 : .19;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, turn);
          ctx.fill();
        }
      }
      const weight = .5 + .5 * cos(fraction * 176 + t * 3);
      const offset = 18 + j % 3 * font;
      const alpha = (1 - j / 25) * .92;
      letter(x, y - offset, weight, alpha);
      letter(x, y + offset, 1-weight, alpha);
    }
  }

  // Contours of a fingerprint, with an oblique band of light traversing the ridges.
  function fingerprint(t: number) {
    const radius = height * .44;
    const rings = height < 90 ? 5 : 9;
    for (let j = 0; j < rings; j++) {
      const r = radius * (.17 + .82 * j / (rings-1));
      const count = Math.ceil(turn * r / (font * .92));
      for (let i = 0; i < count; i++) {
        const u = i / count * turn;
        const x = r * cos(u) * .89 + .23 * r * sin(u);
        const y = r * sin(u) + .09 * r * sin(2*u);
        if (y > 0 && abs(x + .08*r) < .23*r + .22*j) continue;
        const band = .5 + .5 * cos(3 * (x + .26*y) / radius - t * 1.8);
        letter(width / 2 + x, height / 2 + y, .32 + .63 * band,
          (.36 + .6 * band) * (.8 + .2 * cos(i * j)));
      }
    }
  }

  // Only pointer input and the paper boundary need viewport coordinates.
  let bounds: DOMRectReadOnly | undefined;
  if ('ResizeObserver' in window) {
    new ResizeObserver(([entry]) => { bounds = entry.contentRect; }).observe(canvas);
  }
  const render = ({dissolve, knot, stack, audio, inspection, map, print:fingerprint, tide:fabric})[name]!;
  return (delta, x, y, intensity) => {
    const rect = field || intensity || !bounds ? canvas.getBoundingClientRect() : bounds;
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (!w || !h) return;
    const scale = min(devicePixelRatio, 2, Math.sqrt(1_500_000 / (w*h)));
    if (width !== w || height !== h || ratio !== scale) prepare(w, h, scale);
    mx = x - rect.left;
    my = y - rect.top;
    force = intensity;
    seconds += delta;
    // Only the paper edge follows scroll. A swipe must never scrub or reverse
    // the local clocks of the illustrations. The field covers the full canvas.
    if (field) {
      const target = clamp((innerHeight - rect.top) / (innerHeight + h));
      progress = progress === undefined ? target : progress + (target - progress) * (1 - Math.exp(-delta * 12));
    } else {
      ctx.clearRect(0, 0, w, h);
    }
    render(seconds, progress ?? 0);
    if (!canvas.classList.contains('painted')) canvas.classList.add('painted');
  };
}
