import { areas, type Area } from '../content/site';
import type { silver } from './silver';

export function sculpture(names: Record<Area, string>) {
  const root = document.querySelector<HTMLElement>('[data-sculpture]')!;
  const poster = root.querySelector('img')!;
  const canvas = root.querySelector('canvas')!;
  const angle = root.querySelector<HTMLInputElement>('.rotate')!;
  const reset = root.querySelector<HTMLButtonElement>('.reset-view')!;
  let active: Area = 'atendimento';
  let draw: ReturnType<typeof silver> = null;
  let loading = false;
  let frame = 0;

  function refresh() {
    const degrees = angle.valueAsNumber;
    reset.querySelector('span')!.textContent = degrees ? reset.dataset.resetLabel! : reset.dataset.rotateLabel!;
    if (!draw || !degrees) {
      canvas.hidden = true;
      return;
    }
    canvas.hidden = false;
    draw(active, degrees, poster.clientWidth);
  }

  function fallback() {
    canvas.hidden = angle.hidden = reset.hidden = true;
    angle.value = '0';
    draw = null;
  }

  function update() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      refresh();
    });
  }

  // WebGL and the shader module are optional and loaded only on interaction.
  async function prepare() {
    if (loading) return;
    loading = true;
    try {
      const { silver } = await import('./silver');
      draw = silver(canvas);
      if (!draw) return fallback();
      refresh();
    } catch { fallback(); }
  }

  if ('WebGL2RenderingContext' in window) {
    angle.hidden = reset.hidden = false;
    angle.addEventListener('input', () => { void prepare(); update(); });
    canvas.addEventListener('webglcontextlost', fallback);
    reset.addEventListener('click', () => {
      angle.value = angle.valueAsNumber ? '0' : '45';
      void prepare();
      update();
    });
    window.addEventListener('resize', () => { if (draw) update(); });
  }

  function select(area: Area) {
    active = area;
    angle.value = '0';
    refresh();
    root.querySelector<HTMLSourceElement>('[data-narrow][type="image/avif"]')!.srcset = '/shapes/' + area + '-720.avif';
    root.querySelector<HTMLSourceElement>('[data-narrow][type="image/webp"]')!.srcset = '/shapes/' + area + '-640.webp';
    root.querySelector<HTMLSourceElement>('[data-wide]')!.srcset = `/shapes/${area}-720.avif 720w, /shapes/${area}-1280.avif 1280w`;
    poster.srcset = `/shapes/${area}-640.webp 640w, /shapes/${area}-1280.webp 1280w`;
    poster.src = `/shapes/${area}-640.webp`;
    root.querySelector('[data-figure]')!.textContent = '0' + (areas.indexOf(area) + 1);
    root.querySelector('[data-figure-area]')!.textContent = names[area];
  }
  return { select };
}
