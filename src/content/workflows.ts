import type { Area, Locale } from './site';

export type Flow = { input: string; action: string; output: string; tag: string };
export type Scenario = {
  title: string;
  description: string;
  regular: Flow;
  exception: Flow;
  check: string;
};

export const scenarios: Record<Locale, Record<Area, Scenario>> = {
  'pt-BR': {
    atendimento: {
      title: 'Onde está meu pedido?',
      description: 'O agente consulta o rastreio e responde ao cliente. O que acontece quando o pedido consta como entregue, mas o cliente não o recebeu?',
      regular: {
        input: '“O pedido 1048 já saiu para entrega?”',
        action: 'Confirma a identidade do cliente. O rastreio registra a saída às 9h10.',
        output: '“Seu pedido está a caminho. A previsão de entrega é hoje, até as 18h.”',
        tag: 'Resposta pronta',
      },
      exception: {
        input: '“Meu pedido aparece como entregue, mas não chegou.”',
        action: 'O rastreio indica entrega às 15h20. O cliente contesta o registro.',
        output: 'A equipe recebe o histórico e a mensagem do cliente para conferir o comprovante com a transportadora.',
        tag: 'Atendimento humano',
      },
      check: 'Compare o tempo até a primeira resposta e a quantidade de pedidos reabertos.',
    },
    operacao: {
      title: 'Uma nota para conferir.',
      description: 'Antes de lançar uma nota, o sistema compara o total com a ordem de compra. Experimente uma cobrança acima do combinado.',
      regular: {
        input: 'Novo documento recebido. A nota soma R$ 840,00.',
        action: 'O pedido de compra 81 também soma R$ 840,00. Os itens conferem.',
        output: 'O financeiro recebe o lançamento para aprovar no sistema de gestão.',
        tag: 'Revisão antes de executar',
      },
      exception: {
        input: 'Novo documento recebido. A nota soma R$ 890,00.',
        action: 'O pedido de compra 81 soma R$ 840,00. A nota está R$ 50,00 acima.',
        output: 'O sistema suspende o lançamento e envia os dois documentos à equipe de compras.',
        tag: 'Divergência de R$ 50,00',
      },
      check: 'Meça o tempo de conferência por nota e quantas divergências chegaram ao lançamento.',
    },
    conhecimento: {
      title: 'Qual é a regra de troca?',
      description: 'O assistente consulta o manual da loja e indica a regra à equipe de vendas. Veja quem pode autorizar uma troca fora do prazo.',
      regular: {
        input: '“Como faço uma troca de tamanho na loja?”',
        action: 'Confere o acesso do vendedor e localiza a política de trocas na seção 4.',
        output: '“Confira o comprovante e o estoque do novo tamanho.” Consulte as fontes no Manual de loja, seção 4.',
        tag: 'Fonte disponível',
      },
      exception: {
        input: '“Posso trocar uma peça fora do prazo?”',
        action: 'A seção 4 reserva à gerência a decisão sobre trocas fora do prazo.',
        output: '“Solicite autorização da gerência antes de confirmar a troca com o cliente.”',
        tag: 'Exige aprovação',
      },
      check: 'Avalie o tempo de busca e confira uma amostra de respostas com as fontes originais.',
    },
  },
  en: {
    atendimento: {
      title: 'Where is my order?',
      description: 'The agent checks tracking and replies to the customer. What if the carrier marks a package as delivered but the customer never received it?',
      regular: {
        input: '“Is order 1048 out for delivery yet?”',
        action: 'Confirms the customer’s identity. Tracking shows the parcel went out at 9:10 am.',
        output: '“Your order is on its way. We expect it to arrive by 6 pm today.”',
        tag: 'Reply ready',
      },
      exception: {
        input: '“My order says delivered, but I haven’t received it.”',
        action: 'Tracking shows a delivery at 3:20 pm. The customer disputes the delivery.',
        output: 'The team receives the order history and the customer’s message to check proof of delivery with the carrier.',
        tag: 'Human support',
      },
      check: 'Compare the time to first reply and the number of reopened cases.',
    },
    operacao: {
      title: 'An invoice to check.',
      description: 'The system checks the total against the purchase order before posting an invoice. Try an invoice that exceeds the agreed amount.',
      regular: {
        input: 'New document received. The invoice totals $840.00.',
        action: 'Purchase order 81 also totals $840.00. The line items match.',
        output: 'Finance receives the entry for approval in the accounting system.',
        tag: 'Review before execution',
      },
      exception: {
        input: 'New document received. The invoice totals $890.00.',
        action: 'Purchase order 81 totals $840.00. The invoice is $50.00 over.',
        output: 'The system puts the entry on hold and sends both documents to purchasing.',
        tag: '$50.00 discrepancy',
      },
      check: 'Measure review time per invoice and the number of discrepancies that reach posting.',
    },
    conhecimento: {
      title: 'How do exchanges work?',
      description: 'An assistant looks up the policy in the store manual for the sales team. See who can approve an exchange after the deadline.',
      regular: {
        input: '“How do I handle an in-store size exchange?”',
        action: 'Checks access and locates the store’s exchange policy.',
        output: '“Check the receipt and availability of the new size.” See sources in the Store Manual, section 4.',
        tag: 'Source available',
      },
      exception: {
        input: '“Can I exchange an item after the deadline?”',
        action: 'Section 4 states that only a manager can approve a late exchange.',
        output: '“Request approval from a manager before confirming the exchange with the customer.”',
        tag: 'Approval required',
      },
      check: 'Measure lookup time and compare a sample of answers with the original sources.',
    },
  },
};

type WorkflowCopy = {
  eyebrow: string;
  heading: string;
  records: Record<Area, string>;
  standardLabel: string;
  exceptionLabel: string;
  simulatorLabel: string;
  choose: string;
  regular: string;
  exception: string;
  steps: [string, string, string];
  note: string;
  noScript: string;
  calculator: string;
  estimateLink: string;
  chooseArea: string;
  consent: string;
  hint: string;
  fields: { volume: string; minutes: string; percent: string };
  units: { volume: string; minutes: string; percent: string };
  saved: string;
  before: string;
  after: string;
  invalid: string;
  reset: string;
  formula: string;
  limits: string;
  privacy: string;
  share: string;
  shared: string;
  fallback: string;
  download: string;
  preparing: string;
  downloaded: string;
  retry: string;
  next: string;
  brief: string;
};

export const workflowCopy: Record<Locale, WorkflowCopy> = {
  'pt-BR': {
    eyebrow: 'Na prática', heading: 'Automatizar ou revisar?',
    records: { atendimento: 'Pedido #1048', operacao: 'Nota fiscal #327', conhecimento: 'Manual de loja' },
    standardLabel: 'Fluxo padrão', exceptionLabel: 'Exceção',
    choose: 'Exemplo de aplicação', regular: 'Voltar ao padrão', exception: 'Testar exceção',
    steps: ['Entrada', 'Verificação', 'Resultado'],
    note: 'Simulação com dados fictícios, sem consultar sistemas externos.',
    noScript: 'Você pode consultar os exemplos abaixo. Para ajustar a simulação de tempo, ative o JavaScript.',
    simulatorLabel: 'Simulador de tempo', calculator: 'Quantas horas por mês?',
    estimateLink: 'Simular tempo', chooseArea: 'Área da simulação', consent: 'Preferências de métricas',
    hint: 'Use os números da sua equipe e escolha quanto tempo quer reduzir em cada tarefa.',
    fields: { volume: 'Tarefas por mês', minutes: 'Tempo por tarefa', percent: 'Redução prevista' },
    units: { volume: 'tarefas', minutes: 'min', percent: '%' },
    saved: 'Economia mensal estimada', before: 'Tempo atual', after: 'Tempo projetado',
    invalid: 'Use um número inteiro no intervalo',
    reset: 'Restaurar exemplo', formula: 'Como calculamos',
    limits: 'Multiplicamos as tarefas mensais pelos minutos por tarefa. Aplicamos a redução escolhida ao total e arredondamos a economia para o minuto mais próximo. Teste essa estimativa com a equipe.',
    privacy: 'Os valores ficam no navegador e no PDF que você baixar. O link inclui apenas a área e o idioma.',
    share: 'Copiar link do exemplo', shared: 'Link do exemplo copiado', fallback: 'Selecione e copie o link do exemplo',
    download: 'Baixar PDF', preparing: 'Preparando o PDF…', downloaded: 'Download iniciado.',
    retry: 'Não foi possível gerar o PDF. Verifique a conexão e tente novamente.', next: 'O que medir no piloto', brief: 'Resumo do fluxo',
  },
  en: {
    eyebrow: 'In practice', heading: 'Automate or review?',
    records: { atendimento: 'Order #1048', operacao: 'Invoice #327', conhecimento: 'Store manual' },
    standardLabel: 'Standard flow', exceptionLabel: 'Exception',
    choose: 'Application example', regular: 'Back to standard', exception: 'Try an exception',
    steps: ['Input', 'Verification', 'Outcome'],
    note: 'This simulation uses fictional data. It never accesses external systems.',
    noScript: 'You can read the examples below. Enable JavaScript to adjust the time estimate.',
    simulatorLabel: 'Time estimator', calculator: 'How many hours a month?',
    estimateLink: 'Estimate time', chooseArea: 'Area for this estimate', consent: 'Metrics preferences',
    hint: 'Enter your team’s numbers and choose how much time you want to save on each task.',
    fields: { volume: 'Tasks per month', minutes: 'Time per task', percent: 'Expected reduction' },
    units: { volume: 'tasks', minutes: 'min', percent: '%' },
    saved: 'Estimated monthly savings', before: 'Current time', after: 'Projected time',
    invalid: 'Enter a whole number in this range',
    reset: 'Reset example', formula: 'How we calculate',
    limits: 'We multiply monthly tasks by minutes per task, apply your chosen reduction to the total and round the time saved to the nearest minute. Check the estimate with your team.',
    privacy: 'Figures stay in this browser and the PDF you download. The link includes only the area and language.',
    share: 'Copy example link', shared: 'Example link copied', fallback: 'Select and copy the example link',
    download: 'Download PDF', preparing: 'Preparing your PDF…', downloaded: 'Download started.',
    retry: 'Could not generate the PDF. Check your connection and try again.', next: 'What to measure in a pilot', brief: 'Workflow summary',
  },
};
