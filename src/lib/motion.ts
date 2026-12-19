import styleURL from '../styles/motion.css?url';
import { createArtwork, type Draw } from './artwork';

// Astro otherwise adds even the dynamic chunk's stylesheet to the initial page.
const sheet = document.createElement('link');
sheet.rel = 'stylesheet';
sheet.href = styleURL;
sheet.onload = mount;
document.head.append(sheet);

function mount() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set<Element>();
  const drawings = new Map<Element, Draw>();
  const playing = new Set<Draw>();
  const pointer = { x: 0, y: 0, at: -Infinity };
  let frame = 0, last = 0;

  // The SVGs run on CSS time. Only the visible code illustrations need a clock.
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    // Draw on every refresh, but don't jump ahead after a stalled frame.
    const delta = last ? Math.min(1 / 30, (now - last) / 1000) : 0;
    last = now;
    const intensity = Math.max(0, 1 - (now - pointer.at) / 1050);
    for (const draw of playing) draw(delta, pointer.x, pointer.y, intensity);
  }

  function update(element: Element) {
    const active = visible.has(element) && !document.hidden && !reduced.matches;
    element.classList.toggle('in-frame', active);
    const draw = drawings.get(element);
    if (!draw) return;
    if (active) playing.add(draw);
    else playing.delete(draw);
    if (!playing.size && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (playing.size && !frame) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  const viewport = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      update(target);
    }
  });
  document.querySelectorAll('.capabilities article, #engenharia ol, .workflow article, .studio-art')
    .forEach(element => viewport.observe(element));

  function add(selector: string, name: string) {
    const host = document.querySelector(selector);
    if (!host) return;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'code-art ' + name;
    host.append(canvas);
    drawings.set(canvas, createArtwork(ctx, name));
    viewport.observe(canvas);
  }
  add('#integracoes', 'dissolve');
  add('#manifesto .wrap', 'knot');
  add('.studio-art', 'stack');
  add('#aplicacoes article:nth-child(1) .illustration', 'audio');
  add('#aplicacoes article:nth-child(2) .illustration', 'inspection');
  add('#aplicacoes article:nth-child(3) .illustration', 'map');
  add('.safeguards .section-head', 'print');
  add('.signature', 'tide');

  const resume = () => visible.forEach(update);
  reduced.addEventListener('change', resume);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pointermove', event => {
    if (playing.size && event.pointerType === 'mouse') {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.at = performance.now();
    }
  }, { passive: true });
}
