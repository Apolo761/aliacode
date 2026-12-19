// Observe the reading line instead of measuring every section on every scroll.
const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav-shell > nav a, .header-actions > .header-cta')];
const menu = document.querySelector<HTMLDetailsElement>('.mobile-menu')!;
const mobileLinks = menu.querySelectorAll('a');

function closeMenu() { menu.open = false; }
document.addEventListener('keydown', event => {
  if (!menu.open || event.key !== 'Escape') return;
  closeMenu();
  menu.querySelector('summary')!.focus();
});
document.addEventListener('click', ({target}) => {
  if (menu.open && target instanceof Element && !target.closest('.mobile-menu summary')) closeMenu();
});
document.addEventListener('focusin', ({target}) => {
  if (menu.open && target instanceof Node && !menu.contains(target)) closeMenu();
});
matchMedia('(max-width:860px)').addEventListener('change', closeMenu);

const targets = links.map(link => document.getElementById(link.hash.slice(1))!);
let active = -1;
let observer: IntersectionObserver | undefined;

function highlight(next: number) {
  if (next === active) return;
  for (const group of [links, mobileLinks]) {
    group[active]?.removeAttribute('aria-current');
    group[next]?.setAttribute('aria-current', 'location');
  }
  active = next;
}

function observe() {
  observer?.disconnect();
  const top = Math.floor(innerHeight * .4);
  const bottom = Math.max(0, innerHeight - top - 1);
  const visible = new Set<Element>();
  const next = new IntersectionObserver(entries => {
    if (next !== observer) return;
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    highlight(targets.findIndex(section => visible.has(section)));
  }, { rootMargin: `-${top}px 0px -${bottom}px 0px` });
  observer = next;
  targets.forEach(target => next.observe(target));
}

if ('IntersectionObserver' in window) {
  observe();
  addEventListener('resize', observe);
} else {
  const update = () => {
    const line = innerHeight * .4;
    highlight(targets.findIndex(section => {
      const { top, bottom } = section.getBoundingClientRect();
      return top <= line && bottom > line;
    }));
  };
  update();
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  document.addEventListener('toggle', update, true);
}
