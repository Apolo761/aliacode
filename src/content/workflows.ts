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
      description: 'Um agente consulta o sistema da loja e prepara a resposta. Veja o que muda se o cliente contestar a entrega.',
      regular: {
        input: '“O pedido 1048 já saiu para entrega?”',
        action: 'Confere o acesso do cliente e consulta o rastreio do pedido.',
        output: '“Seu pedido saiu para entrega às 9h10. A previsão é que chegue hoje até as 18h.”',
        tag: 'Resposta pronta',
      },
      exception: {
        input: '“Meu pedido aparece como entregue, mas não chegou.”',
        action: 'Identifica a divergência e reúne o histórico do pedido.',
        output: 'A equipe recebe o protocolo 1048 com o rastreio e a mensagem do cliente para investigar.',
        tag: 'Atendimento humano',
      },
      check: 'Compare o tempo até a primeira resposta e a quantidade de pedidos reabertos.',
    },
    operacao: {
      title: 'Uma nota para conferir.',
      description: 'O fluxo compara uma nota fiscal com o pedido de compra. Quem aprova recebe os valores lado a lado.',
      regular: {
        input: 'Novo documento recebido. A nota 327 apresenta um total de R$ 840,00.',
        action: 'Lê os itens e compara o valor com o pedido de compra de R$ 840,00.',
        output: 'Os valores conferem. O lançamento está pronto para aprovação no sistema de gestão.',
        tag: 'Revisão antes de executar',
      },
      exception: {
        input: 'Novo documento recebido. A nota 327 apresenta um total de R$ 890,00.',
        action: 'Compara com o pedido de R$ 840,00 e identifica uma diferença de R$ 50,00.',
        output: 'O lançamento fica em espera. A equipe de compras recebe a nota e o pedido para conferir a diferença.',
        tag: 'Divergência de R$ 50,00',
      },
      check: 'Meça o tempo de conferência por nota e quantas divergências chegaram ao lançamento.',
    },
    conhecimento: {
      title: 'Qual é a regra de troca?',
      description: 'Um assistente procura a orientação em documentos internos e mostra de onde veio a resposta.',
      regular: {
        input: '“Como faço uma troca de tamanho na loja?”',
        action: 'Confere as permissões e localiza a política de trocas da loja.',
        output: '“Confira o comprovante e a disponibilidade do novo tamanho.” Consulte as fontes no Manual de loja, seção 4.',
        tag: 'Fonte disponível',
      },
      exception: {
        input: '“Posso trocar uma peça fora do prazo?”',
        action: 'Identifica que o prazo venceu e que só a gerência pode autorizar uma exceção.',
        output: 'O assistente indica a seção 4 do Manual de loja e orienta a pedir a aprovação da gerência antes de confirmar a troca.',
        tag: 'Exige aprovação',
      },
      check: 'Avalie o tempo de busca e confira uma amostra de respostas com as fontes originais.',
    },
  },
  en: {
    atendimento: {
      title: 'Where is my order?',
      description: 'An agent checks the store’s system and drafts a reply. Try the exception to see when a person steps in.',
      regular: {
        input: '“Is order 1048 out for delivery yet?”',
        action: 'Verifies the customer’s access and checks tracking information for the order.',
        output: '“Your order left for delivery at 9:10 am. It should arrive by 6 pm today.”',
        tag: 'Reply ready',
      },
      exception: {
        input: '“My order says delivered, but I haven’t received it.”',
        action: 'Flags the discrepancy and collects the order history.',
        output: 'The team gets ticket 1048 with tracking details and the customer’s message to investigate.',
        tag: 'Human support',
      },
      check: 'Compare the time to first reply and the number of reopened cases.',
    },
    operacao: {
      title: 'An invoice to check.',
      description: 'The workflow checks an invoice against a purchase order. The approver sees the amounts side by side.',
      regular: {
        input: 'New document received. Invoice 327 has a total of $840.00.',
        action: 'Reads the items and compares the total with the $840.00 purchase order.',
        output: 'The totals match. The entry is ready for approval in the business system.',
        tag: 'Review before execution',
      },
      exception: {
        input: 'New document received. Invoice 327 has a total of $890.00.',
        action: 'Checks the $840.00 order and flags a $50.00 difference.',
        output: 'The entry stays on hold. Purchasing receives the invoice and the order to check the difference.',
        tag: '$50.00 discrepancy',
      },
      check: 'Measure review time per invoice and the number of discrepancies that reach posting.',
    },
    conhecimento: {
      title: 'How do exchanges work?',
      description: 'An assistant searches internal documents and shows the source behind each answer.',
      regular: {
        input: '“How do I handle an in-store size exchange?”',
        action: 'Checks access and locates the store’s exchange policy.',
        output: '“Check the receipt and availability of the new size.” See sources in the Store Manual, section 4.',
        tag: 'Source available',
      },
      exception: {
        input: '“Can I exchange an item after the deadline?”',
        action: 'Checks the deadline and finds that only a manager can approve an exception.',
        output: 'The assistant cites section 4 of the Store Manual and asks the team to get a manager’s approval before confirming the exchange.',
        tag: 'Approval required',
      },
      check: 'Measure lookup time and compare a sample of answers with the original sources.',
    },
  },
};

type WorkflowCopy = {
  eyebrow: string;
  heading: [string, string];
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
    eyebrow: '02 / Na prática', heading: ['Escolha um fluxo.', 'Teste os limites.'],
    choose: 'Exemplo de aplicação', regular: 'Ver fluxo padrão', exception: 'Testar uma exceção',
    steps: ['Entrada', 'Verificação', 'Resultado'],
    note: 'Demonstração com dados fictícios. Nenhum sistema externo é consultado.',
    noScript: 'Você pode consultar os exemplos abaixo. Para ajustar a simulação de tempo, ative o JavaScript.',
    calculator: 'Quanto tempo está em jogo?',
    estimateLink: 'Simular tempo', chooseArea: 'Área da simulação', consent: 'Preferências de métricas',
    hint: 'Ajuste os valores de exemplo para a rotina da sua equipe.',
    fields: { volume: 'Tarefas por mês', minutes: 'Tempo por tarefa', percent: 'Redução de tempo prevista' },
    units: { volume: 'tarefas', minutes: 'min', percent: '%' },
    saved: 'Economia mensal estimada', before: 'Tempo atual', after: 'Tempo projetado',
    invalid: 'Use um número inteiro entre',
    reset: 'Restaurar exemplo', formula: 'Como calculamos',
    limits: 'Multiplicamos o número de tarefas pelos minutos de cada uma e pela redução que você escolheu. O tempo projetado é o que sobra após essa redução. Arredondamos para o minuto mais próximo. A economia é uma hipótese a validar.',
    privacy: 'Os números ficam neste navegador. O link inclui só a área e o idioma.',
    share: 'Copiar link do exemplo', shared: 'Link do exemplo copiado', fallback: 'Selecione e copie o link do exemplo',
    download: 'Baixar PDF', preparing: 'Preparando o PDF…', downloaded: 'Download iniciado.',
    retry: 'Não foi possível gerar o PDF. Verifique a conexão e tente novamente.', next: 'O que medir no piloto', brief: 'Resumo do fluxo',
  },
  en: {
    eyebrow: '02 / In practice', heading: ['Choose a workflow.', 'Test its limits.'],
    choose: 'Application example', regular: 'View standard workflow', exception: 'Try an exception',
    steps: ['Input', 'Verification', 'Outcome'],
    note: 'These examples use fictional data. No external systems are accessed.',
    noScript: 'You can read the examples below. Enable JavaScript to adjust the time estimate.',
    calculator: 'How much time is at stake?',
    estimateLink: 'Estimate time', chooseArea: 'Area for this estimate', consent: 'Metrics preferences',
    hint: 'Adjust the example values to fit your team’s routine.',
    fields: { volume: 'Tasks per month', minutes: 'Time per task', percent: 'Expected time reduction' },
    units: { volume: 'tasks', minutes: 'min', percent: '%' },
    saved: 'Estimated monthly savings', before: 'Current time', after: 'Projected time',
    invalid: 'Enter a whole number in this range',
    reset: 'Reset example', formula: 'How we calculate',
    limits: 'We multiply the task count by the minutes per task and the reduction you choose. Projected time is what remains after that reduction. Results are rounded to the nearest minute. Test this assumption with your team.',
    privacy: 'Figures stay in this browser. The link includes only the area and language.',
    share: 'Copy example link', shared: 'Example link copied', fallback: 'Select and copy the example link',
    download: 'Download PDF', preparing: 'Preparing your PDF…', downloaded: 'Download started.',
    retry: 'Could not generate the PDF. Check your connection and try again.', next: 'What to measure in a pilot', brief: 'Workflow summary',
  },
};
