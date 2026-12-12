import { readingOrder } from '../content/site';

export function navigation() {
  const bar = document.querySelector<HTMLElement>('[data-header]')!;
  const menu = bar.querySelector<HTMLDetailsElement>('.mobile-nav')!;
  const toggle = menu.querySelector('summary')!;
  const links = [...bar.querySelectorAll<HTMLAnchorElement>('nav a')];
  const sections = readingOrder.map(id => document.getElementById(id))
    .filter((section): section is HTMLElement => section !== null).reverse();

  // A native disclosure keeps the links usable even if the JS module fails.
  function labels() {
    toggle.setAttribute('aria-expanded', String(menu.open));
    toggle.setAttribute('aria-label', (menu.open ? toggle.dataset.closeLabel : toggle.dataset.openLabel)!);
  }
  const close = () => { menu.open = false; };
  labels();
  menu.addEventListener('toggle', labels);
  menu.querySelector('nav')!.addEventListener('click', close);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      close();
      toggle.focus();
    }
  });
  const outside = ({ target }: Event) => {
    if (menu.open && target instanceof Node && !menu.contains(target)) close();
  };
  document.addEventListener('click', outside);
  document.addEventListener('focusin', outside);
  matchMedia('(max-width: 920px)').addEventListener('change', close);
  window.addEventListener('pageshow', close);
  bar.dataset.ready = '';

  let current = '';
  let pending = false;
  const update = () => {
    pending = false;
    const line = bar.offsetHeight + Math.min(96, innerHeight / 5);
    const active = sections.find(section => section.getBoundingClientRect().top <= line);
    bar.toggleAttribute('data-scrolled', scrollY > 18);
    if (!active || current === active.id) return;
    current = active.id;
    for (const link of links) {
      const target = current === 'simulador' && !menu.contains(link) ? 'possibilidades' : current;
      if (link.hash === '#' + target) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  };
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  }
  update();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  return () => {
    update();
    return current;
  };
}
