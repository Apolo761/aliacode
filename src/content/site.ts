export type Locale = 'pt-BR' | 'en';
export const sections = ['aplicacoes','laboratorio','estudio','perguntas'] as const;
export const readingOrder = ['inicio','aplicacoes','projeto','laboratorio','estudio','perguntas'] as const;
export const company = {
  name:'AliaCode', legalName:'ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA', cnpj:'58.056.597/0001-76',
};
export const routes = { 'pt-BR':'/', en:'/en/' } as const;

export const content = {
  'pt-BR': {
    title: 'AliaCode — Software sob medida e inteligência artificial',
    description: 'Criamos agentes de IA, modelos preditivos e sistemas de visão computacional para empresas. Descreva um desafio e monte o primeiro escopo do seu projeto.',
    skip:'Pular para o conteúdo', home:'AliaCode — início', navLabel:'Navegação principal', languageLabel:'Selecionar idioma',
    nav:['Aplicações','Laboratório','Estúdio','Perguntas'], navCta:'Criar projeto', openMenu:'Abrir menu',closeMenu:'Fechar menu',
    hero:{
      label:'Software house de inteligência artificial', first:'Construímos IA', second:'sob medida.',
      lead:'Um agente que transforma conversas em propostas. Uma câmera que conta veículos no pátio. A AliaCode cria o software que leva a IA para a rotina da sua empresa.',
      prompt:'Ex. Preparar propostas no HubSpot a partir do WhatsApp', create:'Montar projeto', privacy:'Seu texto fica neste navegador.',
      demo:'Ver a IA em ação', more:'Criar meu projeto',
    },
    gallery:{
      label:'Aplicações', title:'Que tarefa você daria à sua IA?',
      about:'Conte como sua equipe trabalha e quais sistemas usa. Você recebe um plano de teste com as integrações e uma forma de medir o resultado.',
      cases:['Qualificar leads','Ler contratos','Prever demanda','Resolver trocas','Agendar consultas','Buscar em manuais'],
    },
    studio:{
      label:'O estúdio', title:'Do primeiro teste ao software em produção.',
      about:'Desenvolvemos o produto inteiro, da escolha dos dados e do modelo até a tela que sua equipe abre toda manhã.',
      details:[
        ['Dados da sua empresa','Definimos quais sistemas a IA pode consultar, quem tem acesso e onde ela precisa pedir autorização.'],
        ['Um piloto com casos reais','Separamos exemplos que o modelo nunca viu e comparamos suas decisões com as da equipe. Os erros guiam os ajustes.'],
        ['Software em produção','Integramos a IA ao seu produto ou criamos uma aplicação própria. Acompanhamos custo, tempo de resposta e qualidade das decisões.'],
      ],
    },
    faq:'Perguntas frequentes',
    questions:[
      ['Posso manter os sistemas que já uso?', 'Sim. Começamos pelas integrações disponíveis no seu CRM, ERP e canais de atendimento. Se uma ferramenta não tem API, avaliamos como importar os dados de forma controlada.'],
      ['Preciso ter dados organizados para começar?', 'Traga uma tarefa e alguns exemplos de como a equipe resolve casos fáceis e difíceis. A primeira etapa revela quais dados precisam de organização antes do piloto.'],
      ['Como vocês medem se o projeto vale a pena?', 'Escolhemos com a equipe uma métrica ligada ao problema. Em vendas pode ser o tempo até uma proposta qualificada. Em documentos pode ser quantos erros de conferência chegam ao financeiro.'],
      ['O que acontece com o que eu digito aqui?', 'O navegador compara o texto com exemplos de sete tipos de projeto. A proposta combina o tipo identificado com os sistemas que você mencionar. O PDF pode incluir o que você escreveu. O link compartilha só o tipo de projeto e o idioma.'],
      ['Minhas fotos são enviadas para a AliaCode?', 'Não. Ao iniciar o laboratório, seu navegador baixa o modelo e analisa a imagem no próprio dispositivo. A foto e as detecções ficam fora das métricas.'],
    ],
    close:'Vamos desenhar sua IA?', back:'Voltar ao topo', consent:'Permitir métricas de uso',
    privacy:'Contamos ações por tipo de projeto, idioma e origem da visita. O consentimento dura até 180 dias e pode ser retirado aqui.',
    notFound:{title:'Página não encontrada — AliaCode',description:'Confira o endereço ou volte ao início da AliaCode.',back:'Voltar ao início',label:'Erro 404',heading:'Página não encontrada.'},
  },
  en:{
    title:'AliaCode — Custom AI software studio',
    description:'We build AI agents, forecasting models and computer vision software for businesses. Describe a challenge and outline your first AI project.',
    skip:'Skip to content',home:'AliaCode — home',navLabel:'Main navigation',languageLabel:'Select language',
    nav:['Applications','Lab','Studio','FAQ'],navCta:'Start a project',openMenu:'Open menu',closeMenu:'Close menu',
    hero:{
      label:'AI software studio',first:'Custom AI for',second:'your business.',
      lead:'An agent that turns conversations into quotes. A camera that counts vehicles in a yard. AliaCode builds the software that brings AI into your daily operations.',
      prompt:'E.g. Use WhatsApp chats to draft quotes in HubSpot',create:'Outline project',privacy:'Your text stays in this browser.',
      demo:'See AI in action',more:'Start my project',
    },
    gallery:{
      label:'Applications',title:'What would you ask your AI to do?',
      about:'Describe how your team works and the tools you use. Get a pilot plan with proposed integrations and a way to measure results.',
      cases:['Qualify leads','Read contracts','Forecast demand','Handle returns','Book appointments','Search manuals'],
    },
    studio:{
      label:'The studio',title:'From the first test to production.',
      about:'We build the whole product, from choosing the data and model to designing the screen your team opens every morning.',
      details:[
        ['Your company data','We define which tools the AI can use, who has access and which actions need approval.'],
        ['A pilot with real cases','We set aside examples the model has never seen and compare its decisions with those of your team. Mistakes guide the next iteration.'],
        ['Production software','We integrate AI into your product or build a dedicated app. We monitor cost, response time and decision quality.'],
      ],
    },
    faq:'Frequently asked questions',
    questions:[
      ['Can I keep the systems I already use?', 'Yes. We start by reviewing integrations in your CRM, ERP and customer service tools. If a tool lacks an API, we assess controlled ways to import its data.'],
      ['Do I need clean data to start?', 'Bring one task and a few examples of how your team handles both easy and difficult cases. The first step reveals which data needs work before a pilot.'],
      ['How do you measure the value of a project?', 'We agree on a metric tied to the problem. In sales that could be time to a qualified proposal. In document review it could be the number of errors that reach the finance team.'],
      ['What happens to the text I enter here?', 'Your browser compares your text against examples of seven project types. The brief combines the selected type with any recognized systems. Your PDF can include what you typed. The shared link contains only the project type and language.'],
      ['Does AliaCode receive my photos?', 'No. When you start the lab your browser downloads the model and runs it on your device. Images and detections are excluded from analytics.'],
    ],
    close:'Ready to design your AI?',back:'Back to top',consent:'Allow usage metrics',
    privacy:'We count actions by project type, language and traffic source. Consent lasts up to 180 days and can be withdrawn here.',
    notFound:{title:'Page not found — AliaCode',description:'Check the URL or return to the AliaCode homepage.',back:'Back to home',label:'Error 404',heading:'Page not found.'},
  },
};
