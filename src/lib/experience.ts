import type { Intent } from './intent';
import type { Brief } from './brief';
import type { projects } from '../content/projects';
import { readingOrder, type Locale } from '../content/site';
import { trackMetric } from './metrics';

export function initExperience(currentSection: () => string) {
  const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
  const locale = document.documentElement.lang as Locale;
  const en = locale === 'en';
  const catalog: typeof projects[Locale] = JSON.parse(find('#projects').textContent!);
  const area = (value?: string | null): Intent | undefined =>
    value && Object.hasOwn(catalog, value) ? value as Intent : undefined;
  const input = find<HTMLTextAreaElement>('#challenge');
  const panel = find('#projeto');
  const picker = find<HTMLSelectElement>('#project-type');
  const title = find('[data-project-title]');
  const tools = find('[data-tools]');
  const extra = find<HTMLInputElement>('#system');
  const ask = find('[data-clarify]');
  const submit = find<HTMLButtonElement>('[data-create]');
  const download = find<HTMLButtonElement>('[data-download]');
  const status = find('[data-status]');
  const fallback = find<HTMLInputElement>('[data-fallback]');
  let active: Intent | undefined;
  let request = '';
  let systems: string[] = [];
  let revision = 0;
  let createId = 0;
  let isExporting = false;
  function resetStatus() {
    revision++;
    fallback.hidden = true;
    status.textContent = '';
  }

  const links = document.querySelectorAll<HTMLAnchorElement>('[data-language-path]');
  function languages(manual = false) {
    const hash = (manual && currentSection()) || location.hash.slice(1);
    const fragment = readingOrder.some(id => id === hash) && hash !== 'inicio' ? '#' + hash : '';
    links.forEach(link => {
      link.href = link.dataset.languagePath! + (active ? '?ai=' + active : '') + fragment;
    });
  }
  const visible = () => languages(true);
  const language = find('.language-switch');
  for (const event of ['focusin','pointerdown','click']) language.addEventListener(event,visible);
  window.addEventListener('scrollend',visible);

  function toolList() {
    tools.replaceChildren(...systems.map(name => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.textContent = name;
      chip.setAttribute('aria-label', tools.dataset.remove + ' ' + name);
      chip.onclick = () => {
        systems = systems.filter(s => s !== name);
        toolList();
        extra.focus({preventScroll:true});
        trackMetric('refine',active);
      };
      return chip;
    }));
    extra.parentElement!.hidden = systems.length >= 5;
    resetStatus();
  }

  function add() {
    const value = extra.value.trim();
    if (!value || systems.length >= 5) { extra.focus(); return; }
    if (!systems.some(s => s.toLowerCase() === value.toLowerCase())) {
      systems.push(value);
      toolList();
      trackMetric('refine',active);
    }
    extra.value = '';
    (systems.length === 5 ? tools.lastElementChild as HTMLButtonElement : extra).focus({preventScroll:true});
  }
  find('[data-add]').onclick = add;
  extra.addEventListener('keydown',e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });

  function openProject(id: Intent, text = '', found: string[] = [], action: 'restore'|'project'|'solution'|'refine' = 'solution') {
    createId++;
    submit.disabled = false;
    const data = catalog[id];
    active = id;
    request = text;
    systems = (found.length ? found : data.systems).slice(0,5);
    if (action !== 'restore') {
      const url = new URL(location.href);
      url.searchParams.set('ai',id);
      url.searchParams.delete('area');
      url.hash = 'projeto';
      if (url.href !== location.href) history[action === 'refine' ? 'replaceState' : 'pushState'](null,'',url);
      trackMetric(action,id);
    }
    picker.value = id;
    panel.dataset.intent = id;
    ask.hidden = true;
    match.hidden = true;
    extra.value = '';
    title.textContent = data.title;
    for (const key of ['outcome','measure','control','pilot'] as const) find('[data-'+key+']').textContent = data[key];
    find('[data-problem]').textContent = text || data.problem;
    panel.querySelectorAll('[data-step]').forEach((el,i) => el.textContent = data.steps[i]);
    find('[data-to-lab]').hidden = id !== 'vision';
    toolList();
    panel.hidden = false;
    languages();
    if (action !== 'refine' && (action !== 'restore' || location.hash === '#projeto')) {
      title.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
  }

  async function create(choice?: Intent) {
    const raw = input.value.trim();
    const token = ++createId;
    submit.disabled = true;
    try {
      const model = await import('./intent');
      if (token !== createId) return;
      const id = choice || model.classify(raw);
      if (id) {
        openProject(id,raw,model.integrations(raw),choice ? 'solution' : 'project');
        return;
      }
    } catch {
      if (token !== createId) return;
      if (choice) { openProject(choice,raw); return; }
    } finally { if (token === createId) submit.disabled = false; }
    match.hidden = true;
    ask.hidden = false;
    ask.querySelector('p')!.focus();
    ask.scrollIntoView({block:'nearest'});
  }
  submit.onclick = () => create();
  input.addEventListener('keydown',event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (!submit.disabled) void create();
    }
  });
  // Show the classification before submission. Never persist a partial prompt.
  const match = find('.live-match');
  let timer = 0;
  input.addEventListener('input',() => {
    createId++;
    submit.disabled = false;
    ask.hidden = true;
    const action = createId;
    const text = input.value.trim();
    window.clearTimeout(timer);
    if (text.length < 4) { match.hidden = true; return; }
    timer = window.setTimeout(async () => {
      if (action !== createId) return;
      try {
        const model = await import('./intent');
        if (action !== createId) return;
        const id = model.classify(text);
        match.hidden = !id;
        if (!id) return;
        find('[data-match]').textContent = catalog[id].name;
        const sources = find('[data-sources]');
        sources.textContent = model.integrations(text).slice(0,3).join(' · ');
        sources.hidden = !sources.textContent;
      } catch { if (action === createId) match.hidden = true; }
    }, 220);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-choose]').forEach(b => b.onclick = () => create(area(b.dataset.choose)));
  document.querySelectorAll<HTMLButtonElement>('[data-example]').forEach(b => {
    b.onclick = () => {
      const id = area(b.dataset.example);
      if (id) openProject(id);
    };
  });
  document.querySelectorAll<HTMLAnchorElement>('[data-solution]').forEach(link => {
    const id=area(link.dataset.solution)!;
    link.href = '?ai='+id+'#projeto';
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      openProject(id);
    };
  });
  picker.onchange = () => openProject(area(picker.value)!,request,request ? systems : [],'refine');
  find('[data-edit]').onclick = () => { if (!input.value && active) input.value = request || catalog[active].problem; };
  document.querySelectorAll<HTMLAnchorElement>('[data-start]').forEach(link=>link.href='#challenge');

  const publicUrl = () => 'https://aliacode.com/' + (en ? 'en/' : '') + '?ai=' + active + '#projeto';
  find('[data-share]').onclick = async () => {
    if (!active) return;
    resetStatus();
    const token = revision, url = publicUrl();
    try {
      await navigator.clipboard.writeText(url);
      if (revision !== token) return;
      status.textContent = en ? 'Example link copied.' : 'Link do exemplo copiado.';
      trackMetric('share',active);
    } catch {
      if (revision !== token) return;
      fallback.value = url;
      fallback.hidden = false;
      fallback.select();
      fallback.focus();
      status.textContent = en ? 'Copy the selected link.' : 'Copie o link selecionado.';
    }
  };
  download.onclick = async () => {
    if (!active || isExporting) return;
    const id = active;
    const data:Brief = { ...catalog[id],locale,problem:request || catalog[id].problem,systems:[...systems],url:publicUrl() };
    resetStatus();
    const token = revision;
    isExporting = true;
    download.setAttribute('aria-busy','true');
    status.textContent = en ? 'Preparing your PDF…' : 'Preparando o PDF…';
    try {
      const {createBrief}=await import('./brief');
      const bytes=await createBrief(data);
      if (token!==revision) return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));
      link.download='AliaCode-'+id+'-'+locale+'.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      status.textContent=en ? 'PDF ready.' : 'PDF pronto.';
      trackMetric('download',id);
    } catch {
      if (token===revision) status.textContent=en ? 'Could not create the PDF. Please try again.' : 'Não foi possível criar o PDF. Tente novamente.';
    } finally {
      isExporting=false;
      download.removeAttribute('aria-busy');
    }
  };

  // Older shared links still lead to an equivalent use case.
  function restore() {
    const url = new URL(location.href);
    const old = new Map<string,Intent>([['operacao','documents'],['atendimento','support'],['conhecimento','knowledge']]);
    const hash = url.hash.slice(1);
    const values = url.searchParams.getAll('ai');
    const legacy = old.get(hash.replace(/^caso-/,'')) || old.get(url.searchParams.get('area') || '');
    const fragment = hash.startsWith('case-') && area(hash.slice(5));
    const id = fragment || (values.length===1 && area(values[0])) || legacy;
    if (fragment || legacy || ['simulador','solucoes','processo','sobre','integracoes','possibilidades'].includes(hash)) {
      url.searchParams.delete('area');
      if (id) url.searchParams.set('ai',id);
      url.hash = id ? 'projeto' : ['processo','sobre'].includes(hash) ? 'estudio' : 'aplicacoes';
      history.replaceState(null,'',url);
    }
    if (id && (active !== id || panel.hidden)) openProject(id,'',[],'restore');
    if (!id) { active=undefined; panel.hidden=true; resetStatus(); }
    if (url.hash && !['#projeto','#inicio'].includes(url.hash) && readingOrder.some(v=>'#'+v===url.hash)) {
      document.getElementById(url.hash.slice(1))?.scrollIntoView();
    }
    languages();
  }
  window.addEventListener('popstate',restore);
  window.addEventListener('hashchange',()=>languages());
  document.querySelectorAll<HTMLElement>('[data-static]').forEach(el=>el.hidden=true);
  document.querySelectorAll<HTMLElement>('[data-enhanced]').forEach(el=>el.hidden=false);
  restore();
}
