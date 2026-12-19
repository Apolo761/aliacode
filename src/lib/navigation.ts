// Observe the reading line instead of measuring every section on every scroll.
const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav-shell nav a, .header-cta')];
const targets = links.map(link => document.getElementById(link.hash.slice(1))!);
let active = -1;
let observer: IntersectionObserver | undefined;

function highlight(next: number) {
  if (next === active) return;
  links[active]?.removeAttribute('aria-current');
  links[next]?.setAttribute('aria-current', 'location');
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
