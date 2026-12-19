export type Locale = 'pt-BR' | 'en';
export const company = {
  name:'AliaCode', legalName:'ALIACODE DESENVOLVIMENTO DE SOFTWARE LTDA', cnpj:'58.056.597/0001-76',
};
export const routes = { 'pt-BR':'/', en:'/en/' } as const;
export const sections = ['sistema', 'processo', 'solucoes', 'perguntas'] as const;

export const content = {
  'pt-BR': {
    title: 'AliaCode — Software e inteligência artificial sob medida',
    description: 'A AliaCode desenvolve software sob medida, agentes de IA e integrações para atendimento, vendas e operações. Conheça exemplos de sistemas e como trabalhamos.',
    skip:'Pular para o conteúdo', home:'AliaCode — início', languageLabel:'Selecionar idioma',
    nav:['Projetos','Como funciona','Soluções','FAQ'],
    hero:{
      first:'Inteligência artificial', second:'para a sua operação.',
      lead:'A AliaCode cria software sob medida para atender clientes, conferir pedidos e planejar o estoque.',
      cta:'Ver como funciona',
    },
    integrations:'Sistemas que podemos conectar à sua operação',
    system:['Projeto em foco','Cada pedido,','do pagamento ao envio.','Uma central que cruza dados da loja, do estoque e da transportadora. A equipe vê o que já foi resolvido e onde precisa agir.'],
    process:['Como funciona','Um endereço errado.','Uma entrega a tempo.','O cliente digitou 82 na compra e 28 no cadastro. Antes que o pacote saia, o agente de IA confere os dados e pede a confirmação.'],
    solutions:['Soluções','O que podemos','construir juntos.','Desenvolvemos o software em torno das suas regras e dos sistemas que sua equipe já usa.'],
    capabilities:[
      ['Agentes de voz','Durante a ligação, o agente consulta a agenda, oferece horários livres e registra a escolha do cliente.'],
      ['Previsão de demanda','O sistema compara vendas e prazos de entrega para indicar quais lojas precisam de reposição.'],
      ['Leitura de documentos','A IA lê notas fiscais, confere os valores com a compra e aponta diferenças para a equipe financeira.'],
      ['Integração de sistemas','Pedidos, notas e saldos circulam entre loja, ERP e transportadora sem digitar tudo de novo.'],
      ['Visão computacional','A câmera acompanha a linha e destaca as peças que o inspetor precisa conferir.'],
      ['Permissões e auditoria','Sua equipe define quem pode aprovar cada ação e acompanha o histórico das decisões.'],
    ],
    applications:['Aplicações','Uma conversa.','Uma rota refeita.'],
    example:'Exemplo de atendimento',
    quote:'“Sexta pode. Mas só depois das três. De manhã não vai ter ninguém em casa.”',
    quoteEnd:'O agente confere a rota das 14h, encontra uma vaga às 16h e confirma a troca com o cliente antes de atualizar a agenda.',
    timing:['14h','Horário anterior','16h','Nova entrega confirmada'],
    stages:[
      ['Atendimento','O agente identifica a restrição de horário e consulta as janelas disponíveis para aquele endereço.'],
      ['Logística','A agenda recebe o novo horário. A equipe de entrega vê a mudança antes de montar a carga.'],
      ['Relacionamento','A confirmação chega ao cliente por mensagem e o histórico da conversa fica disponível no CRM.'],
    ],
    close:['Um projeto de IA', 'com a sua equipe.', 'Do primeiro piloto à implantação, trabalhamos com quem conhece o processo e vai usar o software todos os dias.'],
    footer:'Software e inteligência artificial sob medida.',
    footerLabels:['Soluções','Projetos','AliaCode'],top:'Voltar ao início',
    notFound:{title:'Página não encontrada — AliaCode',description:'Confira o endereço ou volte ao início da AliaCode.',back:'Voltar ao início',label:'Erro 404',heading:'Página não encontrada.'},
  },
  en:{
    title:'AliaCode — Custom software and artificial intelligence',
    description:'AliaCode builds custom software, AI agents and integrations for customer service, sales and operations. See examples of what we build and how we work.',
    skip:'Skip to content',home:'AliaCode — home',languageLabel:'Select language',
    nav:['Projects','How it works','Solutions','FAQ'],
    hero:{
      first:'Artificial intelligence',second:'built for your business.',
      lead:'AliaCode builds custom software to handle calls, check orders and plan inventory.',
      cta:'See how it works',
    },
    integrations:'Systems we can connect to your business',
    system:['Featured project','Every order,','from payment to dispatch.','A single workspace connects the store, warehouse and carrier. The team can see what’s resolved and where to step in.'],
    process:['How it works','A wrong address.','An on-time delivery.','The customer entered 82 at checkout and 28 in their profile. Before the parcel leaves, the AI agent spots the mismatch and asks for confirmation.'],
    solutions:['Solutions','What we can','build together.','We design software around your business rules and the systems your team already uses.'],
    capabilities:[
      ['Voice agents','While on a call, the agent checks the calendar, offers available times and saves the customer’s choice.'],
      ['Demand forecasting','The system weighs sales against lead times to identify stores that need more stock.'],
      ['Document processing','AI reads invoices, checks totals against the purchase order and flags differences for the finance team.'],
      ['System integration','Orders, invoices and stock levels flow between the store, ERP and carrier without duplicate entry.'],
      ['Computer vision','A camera monitors the line and highlights parts that need a closer look from an inspector.'],
      ['Access and audit logs','Your team defines who can approve each action and reviews a record of past decisions.'],
    ],
    applications:['Use cases','One call.','A new delivery slot.'],
    example:'Example call',
    quote:'“Friday works, but only after three. No one will be home in the morning.”',
    quoteEnd:'The agent rules out the 2 pm route, finds a 4 pm slot and confirms the change with the customer before updating the schedule.',
    timing:['2 pm','Previous slot','4 pm','New delivery confirmed'],
    stages:[
      ['Customer service','The agent picks up the time constraint and checks available delivery slots for that address.'],
      ['Logistics','The new slot appears on the schedule. The delivery team sees the change before loading the truck.'],
      ['Follow-up','The customer receives a confirmation message and the conversation is saved in the CRM.'],
    ],
    close:['An AI project', 'built with your team.', 'From pilot to launch, we work with the people who know the process and will use the software every day.'],
    footer:'Custom software and artificial intelligence.',
    footerLabels:['Solutions','Projects','AliaCode'],top:'Back to top',
    notFound:{title:'Page not found — AliaCode',description:'Check the URL or return to the AliaCode homepage.',back:'Back to home',label:'Error 404',heading:'Page not found.'},
  },
} as const;
