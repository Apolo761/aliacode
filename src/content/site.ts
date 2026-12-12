export const areas = ['atendimento', 'operacao', 'conhecimento'] as const;
export type Area = typeof areas[number];
export type Locale = 'pt-BR' | 'en';

export const sections = ['solucoes', 'possibilidades', 'integracoes', 'processo', 'sobre'] as const;
export const readingOrder = ['inicio', 'solucoes', 'possibilidades', 'simulador', 'integracoes', 'processo', 'sobre', 'perguntas'] as const;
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
  nav: [string, string, string, string, string];
  navCta: string;
  openMenu: string;
  closeMenu: string;
  hero: {
    eyebrow: string;
    lines: [string, string];
    description: string;
    cta: string;
    more: string;
    choose: string;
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
    nav: ['Soluções', 'Demonstração', 'Integrações', 'Processo', 'Sobre'],
    navCta: 'Simular economia',
    openMenu: 'Abrir menu',
    closeMenu: 'Fechar menu',
    hero: {
      eyebrow: 'Software sob medida e agentes de IA',
      lines: ['Sua equipe tem', 'mais o que fazer.'],
      description: 'A AliaCode conecta seus sistemas para automatizar tarefas como rastrear pedidos, conferir notas fiscais e buscar informações em documentos.',
      cta: 'Ver demonstração',
      more: 'Soluções',
      choose: 'Explore por área',
      descriptions: {
        atendimento: 'Um agente de IA consulta o pedido, responde ao cliente e encaminha os casos que precisam da sua equipe.',
        operacao: 'Conectamos a entrada de documentos ao seu sistema de gestão. A equipe revisa as divergências antes de aprovar.',
        conhecimento: 'Um assistente busca respostas nos documentos internos, mostra a fonte e respeita as permissões de cada pessoa.',
      },
    },
    solutionsHeading: { eyebrow: 'Soluções', lines: ['O que sua equipe ainda', 'faz à mão?'], action: 'Ver exemplo' },
    solutions: [
      { kind: 'agents', title: 'Agentes de IA', text: 'O cliente pergunta sobre a entrega. O agente consulta o pedido e responde com a previsão da transportadora.', area: 'atendimento' },
      { kind: 'flows', title: 'Automação de processos', text: 'Cada nota recebida é comparada ao pedido de compra. Se o valor divergir, o financeiro recebe um alerta.', area: 'operacao' },
      { kind: 'software', title: 'Software sob medida', text: 'Um painel reúne pedidos, notas e divergências. A equipe vê o que está pendente e registra cada aprovação.', area: 'operacao' },
      { kind: 'data', title: 'Busca em documentos', text: 'Sua equipe faz perguntas sobre políticas e contratos. A resposta traz o trecho de origem para conferência.', area: 'conhecimento' },
    ],
    process: { eyebrow: 'Processo', lines: ['Como testamos uma ideia', 'antes de ampliar o uso.'] },
    steps: [
      ['Escolher a tarefa', 'Mapa do processo', 'Acompanhamos um caso do início ao fim e medimos o tempo gasto em cada etapa. A equipe escolhe onde vale intervir.'],
      ['Testar as exceções', 'Protótipo funcional', 'Repetimos casos que deram trabalho, como uma cobrança duplicada. Definimos quando o sistema pode agir e quando deve pedir ajuda.'],
      ['Medir o resultado', 'Piloto com a equipe', 'Comparamos o tempo por tarefa, o volume de erros e os pedidos de revisão. Só então decidimos o que levar para outras áreas.'],
    ],
    about: {
      eyebrow: 'Sobre a AliaCode',
      lines: ['Quem faz o trabalho', 'ajuda a desenhar o software.'],
      intro: 'Somos uma empresa brasileira de desenvolvimento de software. Trabalhamos com quem atende o cliente, confere a nota e aprova a compra.',
      description: 'Uma diferença de centavos pode ser só arredondamento ou o primeiro sinal de um erro. É com essas pessoas que aprendemos a distinguir um caso do outro.',
    },
    faq: { eyebrow: 'Perguntas frequentes', lines: ['Antes de', 'começar.'] },
    questions: [
      ['Por onde começo se ainda não tenho um escopo?', 'Escolha uma tarefa frequente e observe quantas vezes ela acontece, quanto tempo leva e onde costuma travar. O simulador desta página ajuda a registrar esse ponto de partida.'],
      ['Dá para integrar os sistemas que já usamos?', 'Avaliamos as APIs, os formatos de dados e as permissões de cada ferramenta. Quando uma integração direta não é viável, estudamos alternativas como a troca de arquivos ou uma etapa de revisão.'],
      ['Toda solução precisa de inteligência artificial?', 'Não. Regras fixas costumam resolver tarefas previsíveis, como conferir dois valores. A IA pode ajudar quando há texto livre, documentos variados ou perguntas em linguagem natural.'],
      ['Quem decide quando a automação deve parar?', 'A equipe define os limites de atuação. Um dado ausente, uma divergência de valor ou uma ação que exige autorização podem interromper o fluxo e abrir uma revisão humana.'],
      ['O simulador usa dados reais da minha empresa?', 'Os valores iniciais são exemplos que você pode ajustar. O cálculo acontece no seu navegador. A AliaCode não recebe os números, e o link de compartilhamento inclui apenas o idioma e a área escolhida.'],
    ],
    closing: { title: 'Quantas horas sua equipe gasta nessa tarefa?', cta: 'Simular economia' },
    footer: {
      home: 'AliaCode — voltar ao início', rights: 'Todos os direitos reservados.', top: 'Voltar ao topo', companyLabel: 'Dados da empresa',
      metrics: 'Permitir métricas de uso',
      privacy: 'Contamos ações por idioma, área e origem da visita. Não enviamos valores da simulação. A permissão dura até 180 dias e pode ser retirada aqui.',
    },
    notFound: {
      title: 'Página não encontrada — AliaCode', eyebrow: 'Erro 404',
      lines: ['Página não', 'encontrada.'],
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
    nav: ['Solutions', 'Demo', 'Integrations', 'Process', 'About'],
    navCta: 'Estimate time saved',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    hero: {
      eyebrow: 'Custom software and AI agents',
      lines: ['Give your team', 'time back.'],
      description: 'AliaCode connects your systems to automate routine work like tracking orders, checking invoices and finding answers in company documents.',
      cta: 'See a demo',
      more: 'Solutions',
      choose: 'Explore by team',
      descriptions: {
        atendimento: 'An AI agent checks the order, replies to the customer and routes cases that need your team’s attention.',
        operacao: 'We connect incoming documents to your business software. Your team reviews any discrepancies before approval.',
        conhecimento: 'An assistant looks up answers in internal documents, cites the source and respects each person’s access permissions.',
      },
    },
    solutionsHeading: { eyebrow: 'Solutions', lines: ['What does your team still', 'do by hand?'], action: 'View example' },
    solutions: [
      { kind: 'agents', title: 'AI agents', text: 'When a customer asks about a delivery, an agent looks up the order and replies with the carrier’s estimate.', area: 'atendimento' },
      { kind: 'flows', title: 'Process automation', text: 'Each invoice is matched to a purchase order. If the amounts differ, the finance team gets an alert.', area: 'operacao' },
      { kind: 'software', title: 'Custom software', text: 'A dashboard puts orders, invoices and discrepancies in one place. Your team can see pending items and record approvals.', area: 'operacao' },
      { kind: 'data', title: 'Document search', text: 'Your team can ask about contracts and policies. Each answer includes a passage they can check in the original document.', area: 'conhecimento' },
    ],
    process: { eyebrow: 'Process', lines: ['How we test an idea', 'before rolling it out.'] },
    steps: [
      ['Choose the task', 'Process map', 'We follow one case from start to finish and time each step. Your team chooses where a change could help.'],
      ['Test the exceptions', 'Working prototype', 'We replay difficult cases like a duplicate charge and define when the system can act and when it needs a person.'],
      ['Measure the result', 'Team pilot', 'We compare time per task, errors and requests for review. The results tell us which changes to bring to other teams.'],
    ],
    about: {
      eyebrow: 'About AliaCode', lines: ['The people doing the work', 'help design the software.'],
      intro: 'AliaCode is a Brazilian software studio. We work with the people answering customer questions, checking invoices and approving purchases.',
      description: 'A few cents can be a rounding difference or the first sign of a billing error. Those people teach us how to tell the difference.',
    },
    faq: { eyebrow: 'FAQ', lines: ['Before you', 'start.'] },
    questions: [
      ['Where do I start without a project brief?', 'Choose a recurring task. Note how often it happens, how long it takes and where it gets stuck. The calculator on this page helps you record that starting point.'],
      ['Can you integrate the systems we already use?', 'We assess each tool’s APIs, data formats and access permissions. When a direct integration is impractical, we explore alternatives such as exchanging files or adding a review step.'],
      ['Does every solution need artificial intelligence?', 'No. Fixed rules often handle predictable tasks like comparing two amounts. AI can help with free text, varied documents or natural language questions.'],
      ['Who decides when automation should stop?', 'Your team sets the boundaries. Missing information, a discrepancy in an amount or an action that requires approval can all pause a workflow for human review.'],
      ['Does the calculator use real company data?', 'The starting values are examples you can adjust. The calculations run in your browser. AliaCode does not receive your figures, and the share link includes only the language and the selected area.'],
    ],
    closing: { title: 'How many hours does this task take your team?', cta: 'Estimate time saved' },
    footer: {
      home: 'AliaCode — back to home', rights: 'All rights reserved.', top: 'Back to top', companyLabel: 'Company information',
      metrics: 'Allow usage metrics',
      privacy: 'We count actions by language, area and traffic source. We never send calculator inputs. Your permission lasts up to 180 days and can be withdrawn here.',
    },
    notFound: {
      title: 'Page not found — AliaCode', eyebrow: 'Error 404',
      lines: ['Page not', 'found.'],
      description: 'Check the address or go back to explore AliaCode’s solutions.',
      back: 'Back to home',
    },
  },
};
