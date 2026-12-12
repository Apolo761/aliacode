export const areas = ['atendimento', 'operacao', 'conhecimento'] as const;
export type Area = typeof areas[number];
export type Locale = 'pt-BR' | 'en';

export const sections = ['solucoes', 'possibilidades', 'processo', 'sobre'] as const;
export const company = {
  name: 'AliaCode',
  legalName: 'ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA',
  cnpj: '58.056.597/0001-76',
};

export const routes = { 'pt-BR': '/', en: '/en/' } as const;
export const areaNames = {
  'pt-BR': { atendimento: 'Atendimento', operacao: 'Operação', conhecimento: 'Conhecimento' },
  en: { atendimento: 'Customer service', operacao: 'Operations', conhecimento: 'Knowledge' },
};

type Solution = {
  kind: 'agents' | 'flows' | 'software' | 'data';
  title: string;
  text: string;
  area: Area;
};
type SiteCopy = {
  title: string;
  description: string;
  skip: string;
  home: string;
  navLabel: string;
  languageLabel: string;
  nav: [string, string, string, string];
  navCta: string;
  openMenu: string;
  closeMenu: string;
  hero: {
    eyebrow: string;
    lines: [string, string, string];
    description: string;
    cta: string;
    more: string;
    choose: string;
    rotate: string;
    rotateStep: string;
    reset: string;
    descriptions: Record<Area, string>;
  };
  solutionsHeading: { eyebrow: string; lines: [string, string]; action: string };
  solutions: Solution[];
  process: { eyebrow: string; lines: [string, string] };
  steps: [string, string, string][];
  about: { eyebrow: string; lines: [string, string]; intro: string; description: string };
  faq: { eyebrow: string; lines: [string, string] };
  questions: [string, string][];
  closing: { title: string; cta: string };
  footer: {
    home: string;
    rights: string;
    top: string;
    companyLabel: string;
    metrics: string;
    privacy: string;
  };
  notFound: { title: string; eyebrow: string; lines: [string, string]; description: string; back: string };
};

export const content: Record<Locale, SiteCopy> = {
  'pt-BR': {
    title: 'AliaCode — Agentes de IA, automação e software sob medida',
    description: 'Desenvolvemos agentes de IA e software sob medida. Explore exemplos de atendimento, operação e conhecimento e simule o tempo que sua equipe pode economizar.',
    skip: 'Pular para o conteúdo',
    home: 'AliaCode — início',
    navLabel: 'Navegação principal',
    languageLabel: 'Selecionar idioma',
    nav: ['Soluções', 'Na prática', 'Como trabalhamos', 'Sobre'],
    navCta: 'Simular impacto',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    hero: {
      eyebrow: 'Engenharia de software e IA',
      lines: ['Inteligência', 'artificial.', 'Impacto real.'],
      description: 'Criamos agentes de IA, automações e software sob medida para conectar seus sistemas e simplificar o trabalho da sua equipe.',
      cta: 'Ver na prática',
      more: 'Conhecer soluções',
      choose: 'Escolha uma área',
      rotate: 'Girar a escultura. Arraste na horizontal ou use as setas.',
      rotateStep: 'Girar em 3D',
      reset: 'Restaurar',
      descriptions: {
        atendimento: 'Um agente de IA consulta o pedido, responde ao cliente e encaminha os casos que precisam da sua equipe.',
        operacao: 'Conectamos a entrada de documentos ao seu sistema de gestão. A equipe revisa as divergências antes de aprovar.',
        conhecimento: 'Um assistente busca respostas nos documentos internos, mostra a fonte e respeita as permissões de cada pessoa.',
      },
    },
    solutionsHeading: { eyebrow: '01 / Soluções', lines: ['O que', 'construímos.'], action: 'Ver exemplo' },
    solutions: [
      { kind: 'agents', title: 'Agentes de IA', text: 'Respondem a perguntas, consultam pedidos e encaminham exceções com o histórico da conversa.', area: 'atendimento' },
      { kind: 'flows', title: 'Automação de processos', text: 'Levamos dados de um sistema a outro e sinalizamos o que precisa de revisão humana.', area: 'operacao' },
      { kind: 'software', title: 'Software sob medida', text: 'Criamos painéis e aplicativos para sua equipe acompanhar cada tarefa e decidir o próximo passo.', area: 'operacao' },
      { kind: 'data', title: 'Inteligência de dados', text: 'Reunimos documentos e dados dispersos para que cada resposta venha com uma fonte verificável.', area: 'conhecimento' },
    ],
    process: { eyebrow: '03 / Como trabalhamos', lines: ['Da primeira pergunta', 'ao uso diário.'] },
    steps: [
      ['Mapear', 'Qual tarefa vale mudar?', 'Acompanhamos quem faz o trabalho, identificamos onde o tempo se perde e definimos uma medida de sucesso.'],
      ['Prototipar', 'Como saber se funciona?', 'Testamos um fluxo com a equipe, incluindo exceções, permissões e os pontos em que alguém precisa decidir.'],
      ['Evoluir', 'O que mudou na rotina?', 'Integramos a solução, comparamos os resultados com o ponto de partida e ajustamos o que ainda dá trabalho.'],
    ],
    about: {
      eyebrow: '04 / Sobre a AliaCode',
      lines: ['Antes do código,', 'as pessoas.'],
      intro: 'A AliaCode é uma empresa de desenvolvimento de software e inteligência artificial.',
      description: 'Trabalhamos com as equipes que vão usar o produto. É com elas que decidimos o que automatizar, o que manter sob revisão e como medir se o trabalho ficou mais simples.',
    },
    faq: { eyebrow: '05 / Perguntas frequentes', lines: ['Ainda tem', 'dúvidas?'] },
    questions: [
      ['Por onde começo se ainda não tenho um escopo?', 'Escolha uma tarefa frequente e observe quantas vezes ela acontece, quanto tempo leva e onde costuma travar. O simulador desta página ajuda a registrar esse ponto de partida.'],
      ['Dá para integrar os sistemas que já usamos?', 'Avaliamos as APIs, os formatos de dados e as permissões de cada ferramenta. Quando uma integração direta não é viável, estudamos alternativas como a troca de arquivos ou uma etapa de revisão.'],
      ['Toda solução precisa de inteligência artificial?', 'Não. Regras fixas costumam resolver tarefas previsíveis, como conferir dois valores. A IA pode ajudar quando há texto livre, documentos variados ou perguntas em linguagem natural.'],
      ['Quem decide quando a automação deve parar?', 'A equipe define os limites de atuação. Um dado ausente, uma divergência de valor ou uma ação que exige autorização podem interromper o fluxo e abrir uma revisão humana.'],
      ['O simulador usa dados reais da minha empresa?', 'Os valores iniciais são exemplos que você pode ajustar. O cálculo acontece no seu navegador. A AliaCode não recebe os números, e o link de compartilhamento inclui apenas o idioma e a área escolhida.'],
    ],
    closing: { title: 'Qual tarefa você mudaria primeiro?', cta: 'Simular impacto' },
    footer: {
      home: 'AliaCode — voltar ao início', rights: 'Todos os direitos reservados.', top: 'Voltar ao topo', companyLabel: 'Dados da empresa',
      metrics: 'Permitir métricas de uso',
      privacy: 'Contamos ações por idioma, área e origem da visita. Não enviamos valores da simulação. A permissão dura até 180 dias e pode ser retirada aqui.',
    },
    notFound: {
      title: 'Página não encontrada — AliaCode', eyebrow: 'Erro 404',
      lines: ['Esse caminho ainda', 'não foi construído.'],
      description: 'Confira o endereço ou volte ao início para explorar as soluções da AliaCode.',
      back: 'Voltar ao início',
    },
  },
  en: {
    title: 'AliaCode — AI agents, automation and custom software',
    description: 'We build AI agents and custom software. Explore customer service, operations and knowledge workflows and estimate the time your team could save.',
    skip: 'Skip to content',
    home: 'AliaCode — home',
    navLabel: 'Main navigation',
    languageLabel: 'Select language',
    nav: ['Solutions', 'In practice', 'How we work', 'About'],
    navCta: 'Estimate impact',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    hero: {
      eyebrow: 'Software engineering and AI',
      lines: ['Artificial', 'intelligence.', 'Real impact.'],
      description: 'We build AI agents, automation and custom software to connect your systems and simplify the work your team does every day.',
      cta: 'See it in action',
      more: 'Explore solutions',
      choose: 'Choose an area',
      rotate: 'Rotate the sculpture. Drag horizontally or use the arrow keys.',
      rotateStep: 'Rotate in 3D',
      reset: 'Reset view',
      descriptions: {
        atendimento: 'An AI agent checks the order, replies to the customer and routes cases that need your team’s attention.',
        operacao: 'We connect incoming documents to your business software. Your team reviews any discrepancies before approval.',
        conhecimento: 'An assistant looks up answers in internal documents, cites the source and respects each person’s access permissions.',
      },
    },
    solutionsHeading: { eyebrow: '01 / Solutions', lines: ['What', 'we build.'], action: 'View example' },
    solutions: [
      { kind: 'agents', title: 'AI agents', text: 'Answer questions, check orders and pass exceptions to a person with the conversation history attached.', area: 'atendimento' },
      { kind: 'flows', title: 'Process automation', text: 'Move data between systems and flag the items that need human review.', area: 'operacao' },
      { kind: 'software', title: 'Custom software', text: 'Give your team dashboards and apps to track each task and decide what happens next.', area: 'operacao' },
      { kind: 'data', title: 'Data intelligence', text: 'Bring scattered documents and data together so every answer leads back to a source your team can check.', area: 'conhecimento' },
    ],
    process: { eyebrow: '03 / How we work', lines: ['From the first question', 'to everyday use.'] },
    steps: [
      ['Map', 'Which task should change?', 'We observe the people doing the work, find where time gets lost and agree on a measure of success.'],
      ['Prototype', 'How do we know it works?', 'We test a workflow with your team, including exceptions, permissions and decisions that need a person.'],
      ['Refine', 'What changed for the team?', 'We integrate the solution, compare results with the starting point and improve whatever still slows people down.'],
    ],
    about: {
      eyebrow: '04 / About AliaCode', lines: ['People', 'before code.'],
      intro: 'AliaCode is a software development and artificial intelligence company.',
      description: 'We work with the teams who will use the product. Together we decide what to automate, what needs human review and how to measure whether the work has become simpler.',
    },
    faq: { eyebrow: '05 / FAQ', lines: ['Still have', 'questions?'] },
    questions: [
      ['Where do I start without a project brief?', 'Choose a recurring task. Note how often it happens, how long it takes and where it gets stuck. The calculator on this page helps you record that starting point.'],
      ['Can you integrate the systems we already use?', 'We assess each tool’s APIs, data formats and access permissions. When a direct integration is impractical, we explore alternatives such as exchanging files or adding a review step.'],
      ['Does every solution need artificial intelligence?', 'No. Fixed rules often handle predictable tasks like comparing two amounts. AI can help with free text, varied documents or natural language questions.'],
      ['Who decides when automation should stop?', 'Your team sets the boundaries. Missing information, a discrepancy in an amount or an action that requires approval can all pause a workflow for human review.'],
      ['Does the calculator use real company data?', 'The starting values are examples you can adjust. The calculations run in your browser. AliaCode does not receive your figures, and the share link includes only the language and the selected area.'],
    ],
    closing: { title: 'Which task would you change first?', cta: 'Estimate impact' },
    footer: {
      home: 'AliaCode — back to home', rights: 'All rights reserved.', top: 'Back to top', companyLabel: 'Company information',
      metrics: 'Allow usage metrics',
      privacy: 'We count actions by language, area and traffic source. We never send calculator inputs. Your permission lasts up to 180 days and can be withdrawn here.',
    },
    notFound: {
      title: 'Page not found — AliaCode', eyebrow: 'Error 404',
      lines: ['This path has not', 'been built yet.'],
      description: 'Check the address or go back to explore AliaCode’s solutions.',
      back: 'Back to home',
    },
  },
};
