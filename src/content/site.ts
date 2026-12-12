export type Locale = 'pt-BR' | 'en';
export const company = {
  name:'AliaCode', legalName:'ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA', cnpj:'58.056.597/0001-76',
};
export const routes = { 'pt-BR':'/', en:'/en/' } as const;

export const content = {
  'pt-BR': {
    title: 'AliaCode — IA para o mundo real',
    description: 'A AliaCode desenvolve software de inteligência artificial sob medida. Visão computacional, agentes de voz e previsão de demanda para empresas.',
    skip:'Pular para o conteúdo', home:'AliaCode — início', languageLabel:'Selecionar idioma',
    hero:{
      label:'Software house de inteligência artificial', first:'IA para o', second:'mundo real.',
      lead:'A AliaCode cria software sob medida para enxergar falhas na fábrica, atender clientes por voz e prever o que vai faltar na prateleira.',
    },
    applications:'Aplicações de IA',
    cases:[
      ['Visão computacional','Um risco na pintura aparece por um segundo na linha de montagem. A câmera registra a passagem e a IA mostra ao inspetor onde olhar.'],
      ['Agentes de voz','Na oficina, o técnico dita o que encontrou no motor. O agente identifica as peças, confirma as quantidades e prepara a ordem de serviço.'],
      ['Previsão de demanda','Um produto começa a vender mais em três lojas. O modelo cruza as vendas com o prazo do fornecedor e sinaliza onde repor primeiro.'],
    ],
    scene:{
      label:'Visão computacional em logística', title:'O pátio, visto pelo software.',
      text:'Nesta cena, o modelo localizou quatro veículos. Com uma câmera na entrada e acesso à agenda de carga, a equipe pode acompanhar a fila de cada turno.',
      caption:'Análise prévia de uma imagem gerada por IA',
      alt:'O modelo marcou quatro veículos junto às docas do galpão.',
    },
    studio:{
      label:'O estúdio', title:'A regra que só sua equipe conhece.',
      about:'Dois riscos podem parecer idênticos. Um faz parte da usinagem. O outro exige que a linha pare. Quem sabe a diferença é o inspetor.',
      craft:'É com ele que escolhemos os exemplos e avaliamos os erros do modelo. Depois, integramos a IA ao sistema que ele já usa para liberar cada peça.',
    },
    night:'São Paulo à noite',
    notFound:{title:'Página não encontrada — AliaCode',description:'Confira o endereço ou volte ao início da AliaCode.',back:'Voltar ao início',label:'Erro 404',heading:'Página não encontrada.'},
  },
  en:{
    title:'AliaCode — AI for the real world',
    description:'AliaCode builds custom AI software for companies. Computer vision, voice agents and demand forecasting for everyday operations.',
    skip:'Skip to content',home:'AliaCode — home',languageLabel:'Select language',
    hero:{
      label:'AI software studio',first:'AI for the',second:'real world.',
      lead:'AliaCode builds custom software that spots defects on the line, answers customer calls and predicts what will sell out next.',
    },
    applications:'AI applications',
    cases:[
      ['Computer vision','A scratch in the paint comes into view for a second on the assembly line. A camera captures the part and the AI shows the inspector where to look.'],
      ['Voice agents','A mechanic describes an engine problem out loud. The agent identifies the parts, confirms quantities and drafts the work order.'],
      ['Demand forecasting','Sales of one item pick up across three stores. The model weighs recent sales against supplier lead times to flag where to restock first.'],
    ],
    scene:{
      label:'Computer vision in logistics', title:'The yard through software’s eyes.',
      text:'The model located four vehicles in this scene. With a gate camera and access to the loading schedule, dispatchers can track the queue across shifts.',
      caption:'Precomputed analysis of an AI-generated image',
      alt:'Four vehicles marked by the model at a warehouse loading dock.',
    },
    studio:{
      label:'The studio',title:'The rule only your team knows.',
      about:'Two marks can look identical. One is part of the machining process. The other should stop the line. The inspector knows the difference.',
      craft:'We work with that inspector to select examples and review the model’s mistakes. Then we integrate the AI into the system they already use to approve each part.',
    },
    night:'São Paulo at night',
    notFound:{title:'Page not found — AliaCode',description:'Check the URL or return to the AliaCode homepage.',back:'Back to home',label:'Error 404',heading:'Page not found.'},
  },
} as const;
