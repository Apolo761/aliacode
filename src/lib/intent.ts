export type Intent = 'sales' | 'support' | 'documents' | 'knowledge' | 'forecast' | 'scheduling' | 'vision';
type Label = Intent | 'other';

// Synthetic, labelled training phrases. The negative class competes with the seven
// supported intents. None of the text a visitor enters becomes training data.
const corpus: Record<Label, string[]> = {
  sales: [
    'qualificação de leads', 'qualificar contatos comerciais', 'leads quentes', 'vender mais na loja',
    'qualificar leads de campanhas', 'montar orçamento sob medida', 'vendas', 'sales',
    'aumentar vendas', 'montar uma proposta comercial', 'gerar orçamento', 'enviar orçamentos',
    'cotação de preços', 'prospectar clientes', 'prospecção comercial', 'converter visitantes em compradores',
    'melhorar conversão de vendas', 'recuperar carrinhos abandonados', 'follow up com interessados',
    'priorizar oportunidades no funil', 'fechar mais negócios', 'vendas pelo chat', 'indicar produtos ao comprador',
    'filtrar potenciais compradores', 'captar leads', 'acompanhar negociações',
    'qualify inbound leads', 'increase sales', 'sell more products', 'draft a quote',
    'send price quotes', 'build sales proposals', 'score prospects', 'find new customers',
    'convert leads into buyers', 'prioritize sales opportunities', 'recover abandoned carts',
    'close more deals', 'sales pipeline', 'follow up with prospects', 'improve conversion',
  ],
  support: [
    'atendimento ao cliente', 'atender clientes', 'SAC', 'suporte ao consumidor', 'suporte técnico',
    'responder dúvidas dos clientes', 'resolver reclamações', 'responder mensagens', 'acompanhar chamados',
    'abrir chamado de suporte', 'resolver devoluções', 'pedidos de troca e reembolso',
    'consultar status do pedido', 'acompanhar entrega', 'rastrear encomenda', 'onde está meu pedido',
    'reduzir fila de atendimento', 'triagem de tickets', 'problemas com entregas', 'pós venda',
    'atender dúvidas no chat', 'respostas para consumidores',
    'customer support', 'customer service', 'answer customer questions', 'respond to messages',
    'help desk tickets', 'handle complaints', 'process returns', 'exchange a product',
    'resolve refund requests', 'track order status', 'where is my order', 'late deliveries',
    'track shipments', 'route support tickets', 'after sales service', 'reply to customers',
    'track my order', 'return requests', 'order tracking',
  ],
  documents: [
    'extrair dados de contratos', 'extração de campos de documentos', 'ler documentos financeiros',
    'processar documentos', 'conferir boletos', 'validar notas fiscais', 'ler nota fiscal',
    'extrair valores de faturas', 'digitar recibos no financeiro', 'conferência de notas',
    'lançar despesas no sistema', 'digitalizar comprovantes', 'classificar anexos em PDF',
    'ler PDFs com OCR', 'processar NF-e', 'importar NFe', 'comparar nota e pedido de compra',
    'conciliação bancária', 'conciliar pagamentos', 'identificar divergências entre fatura e contrato',
    'preencher planilha com dados do boleto', 'revisar cláusulas contratuais', 'contas a pagar',
    'extract contract data', 'read receipts', 'process invoices', 'validate invoice amounts',
    'extract fields from scanned documents', 'parse PDF attachments', 'OCR for bills',
    'invoice matching', 'check purchase orders', 'bank reconciliation', 'accounts payable',
    'digitize paperwork', 'review contracts', 'classify financial documents', 'enter expenses',
  ],
  knowledge: [
    'consultar políticas internas', 'buscar manuais', 'encontrar procedimentos', 'base de conhecimento',
    'chat com dados internos', 'buscar respostas nos documentos', 'consultar documentos da empresa',
    'responder dúvidas internas', 'perguntas sobre políticas de RH', 'consultar regras internas',
    'localizar informações na intranet', 'assistente para funcionários', 'pesquisar arquivos da equipe',
    'consultar o manual do colaborador', 'encontrar normas e orientações', 'treinamento de novos funcionários',
    'centralizar conhecimento', 'respostas com fontes', 'pesquisa semântica em documentos',
    'search internal policies', 'query company manuals', 'employee handbook', 'internal knowledge base',
    'find procedures', 'chat with internal data', 'answer staff questions', 'search company documents',
    'look up HR rules', 'answers with citations', 'internal document search', 'employee onboarding',
    'find our guidelines', 'ask questions about policies', 'search the intranet', 'internal wiki',
  ],
  forecast: [
    'previsão de demanda', 'previsão de vendas', 'prever vendas', 'análise preditiva de vendas', 'projetar faturamento',
    'risco de ruptura de estoque', 'antecipar demanda', 'prever falta de produtos',
    'estimar vendas futuras', 'estoque para o próximo mês', 'previsão de receita', 'projeção de vendas',
    'prever cancelamentos de clientes', 'risco de churn', 'planejar reposição de estoque',
    'prever volume de pedidos', 'identificar tendências de consumo', 'projetar demanda sazonal',
    'qual produto vai faltar', 'antecipar ruptura', 'predição de demanda',
    'predict future sales', 'sales forecast', 'forecast demand', 'predictive analytics',
    'stockout risk', 'avoid stock shortages', 'inventory planning', 'forecast revenue',
    'predict customer churn', 'project next quarter sales', 'anticipate demand spikes',
    'estimate future orders', 'predict inventory shortages', 'spot demand trends',
    'seasonal demand forecasting', 'reorder stock before it runs out',
  ],
  scheduling: [
    'agendar reuniões', 'marcar reunião', 'confirmar consulta', 'reservar horários', 'remarcar consultas',
    'reduzir faltas', 'enviar lembretes de consulta', 'agendamento de consultas', 'gerenciar agenda',
    'horários disponíveis', 'confirmar presença', 'marcar horário', 'reservar uma visita',
    'agendar demonstração', 'evitar ausências', 'organizar calendário', 'reagendar pacientes',
    'lembrar compromissos', 'preencher vagas na agenda', 'cancelar agendamento',
    'book appointments', 'schedule meetings', 'confirm appointments', 'reduce no shows',
    'send appointment reminders', 'find available time slots', 'reschedule a meeting',
    'schedule a call', 'manage calendar bookings', 'book a demo', 'reduce missed appointments',
    'reserve a slot', 'cancel a booking', 'send calendar invites', 'appointment scheduling',
  ],
  vision: [
    'visão computacional', 'contar veículos na entrada', 'contagem de caminhões', 'caminhões na doca',
    'identificar carros no pátio', 'detectar veículos em fotos', 'reconhecer objetos em imagens',
    'identificar veículos no estacionamento', 'veículos em imagens de trânsito',
    'contar objetos', 'contar caixas na esteira', 'câmeras inteligentes', 'câmeras no estacionamento',
    'medir ocupação das vagas', 'monitorar a doca por vídeo', 'detecção de objetos em vídeo',
    'inspeção visual de peças', 'identificar defeitos em fotografias', 'análise de imagens',
    'detectar produtos na prateleira', 'contar carros no estacionamento',
    'computer vision', 'count trucks at the loading dock', 'detect vehicles in images',
    'identify objects in photos', 'count objects', 'parking lot cameras', 'smart cameras',
    'detect objects in video', 'count cars in the yard', 'count boxes on a conveyor',
    'measure parking occupancy', 'visual quality inspection', 'spot defects in pictures',
    'vehicle detection', 'recognize products on shelves', 'identify trucks in footage',
  ],
  other: [
    'cliente', 'dados', 'dados dos clientes', 'clientes', 'informações', 'pedido', 'chat', 'mensagens',
    'mensagem', 'dúvidas', 'documento', 'produto', 'informação', 'valor', 'preço', 'processo',
    'consulta', 'documentos', 'estoque', 'produtos', 'preços', 'planilha', 'uma solução',
    'automatizar processos', 'integrar sistemas', 'reduzir custos', 'melhorar resultados', 'analisar dados',
    'criar site', 'fazer aplicativo', 'imagem', 'imagens', 'gerar imagem', 'desenhar um logo', 'gerar imagens', 'escrever código',
    'previsão do tempo', 'vai chover amanhã', 'receita de bolo', 'resultado do jogo', 'como funciona',
    'customers', 'customer', 'customer data', 'documents', 'document', 'order', 'orders', 'inventory', 'products', 'messages',
    'more information', 'automate tasks', 'connect systems', 'build a website', 'create an app',
    'save time', 'write code', 'images', 'image', 'generate an image', 'generate images', 'weather forecast', 'predict the weather',
    'stock market prices', 'tell a joke', 'pizza recipe', 'how does this work',
  ],
};

// Only registered product labels can leave the matcher. Product names themselves
// are excluded from the classifier: the same channel can serve different intents.
const products: Record<string, string[]> = {
  WhatsApp: ['whats app', 'whats', 'wpp'], Instagram: ['insta'], Facebook: [], Messenger: [], Telegram: [],
  Gmail: [], Outlook: [], 'Microsoft Teams': ['teams'], Slack: [], Zoom: [], 'Google Meet': [],
  'Google Calendar': ['agenda do google', 'google agenda', 'agenda google'], Calendly: [],
  'Google Sheets': ['google planilhas', 'planilhas google', 'planilhas do google'],
  'Google Drive': [], 'Google Docs': [], 'Google Forms': [], Excel: ['microsoft excel'],
  OneDrive: [], SharePoint: [], Notion: [], Confluence: [], Trello: [], Jira: [],
  HubSpot: ['hub spot'], Salesforce: ['sales force'], Pipedrive: [], 'RD Station': ['rdstation'],
  'Zoho CRM': [], Kommo: [], Zendesk: [], Freshdesk: [], Intercom: [], ActiveCampaign: [],
  Shopify: [], WooCommerce: ['woo commerce'], VTEX: [], Nuvemshop: ['nuvem shop'], 'Mercado Livre': [],
  Bling: [], Omie: [], TOTVS: [], Protheus: [], Olist: [], 'Tiny ERP': [], SAP: [], Oracle: [],
  'Microsoft Dynamics': ['dynamics 365'], ERP: [], CRM: [], Asaas: [], Stripe: [], 'Mercado Pago': [],
  'Power BI': ['powerbi'], 'Looker Studio': [], Tableau: [], PostgreSQL: ['postgres'], MySQL: [],
  Supabase: [], Zapier: [], n8n: [], ChatGPT: ['chat gpt'], OpenAI: [],
};
const aliases = new Map<string, string>();
for (const [name, alternatives] of Object.entries(products)) {
  for (const key of [name, ...alternatives]) aliases.set(key.toLowerCase(), name);
}

function words(text: string) {
  if (typeof text !== 'string') return [];
  return text.slice(0, 2048).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/\s+/).filter(piece => !/@|https?:|www\.|\.(?:com|org|net|io|br)\b/.test(piece))
    .join(' ').match(/[a-z0-9]+/g) ?? [];
}

function scan(text: string) {
  const tokens = words(text);
  const names = new Set<string>();
  const rest: string[] = [];
  for (let i = 0; i < tokens.length;) {
    let width = Math.min(3, tokens.length - i);
    let name: string | undefined;
    while (width && !(name = aliases.get(tokens.slice(i, i + width).join(' ')))) width--;
    if (name) {
      names.add(name);
      i += width;
    } else rest.push(tokens[i++]);
  }
  return { names, rest };
}

export function integrations(text: string): string[] {
  return [...scan(text).names];
}

const stop = new Set(`a ao aos as o os e ou de da das do dos com em na nas no nos pelo pela pelos pelas para por pra
um uma uns umas esse essa isso que como sobre meu minha meus minhas nosso nossa sua seu a gente eu
preciso precisamos quero queria gostaria poder pode podem posso podemos seria ajuda ajudar me muito mais
automatizar automatizado automatica automatico automaticamente inteligencia artificial agente agentes bot ia
empresa equipe time negocio hoje via usar fazer criar
the a an is are with from by on via for to in into our my me i we you us and or can could would like want
need how do does please help team company business automate automated automatic ai agent agents bot`.split(/\s+/));

function terms(tokens: string[]) {
  return tokens.filter(word => word.length > 1 && word.length <= 32 && /^[a-z]+$/.test(word) && !stop.has(word));
}

// Character trigrams tolerate inflections and misspellings. Index only the
// synthetic vocabulary, with no cache of user text or predictions.
function trigrams(word: string) {
  const padded = '^' + word + '$';
  const grams = new Set<string>();
  for (let i = 0; i < word.length; i++) grams.add(padded.slice(i, i + 3));
  return grams;
}

function features(tokens: string[]) {
  const result = new Map<string, number>();
  for (let i = 0; i < tokens.length; i++) {
    result.set(tokens[i], 1);
    if (i) result.set(tokens[i - 1] + ' ' + tokens[i], 0.9);
  }
  return result;
}

type Term = { idf: number; postings: [number, number][] };

function train() {
  const labels = Object.keys(corpus) as Label[];
  const index = new Map<string, Term>();
  const vocabulary = new Map<string, string[]>();
  const documents = labels.flatMap(label => corpus[label].map(example => ({
    label, vector: features(terms(words(example))),
  })).filter(doc => doc.vector.size));

  // Binary term frequency stops repetition from inflating a score. Estimate the
  // inverse document frequencies from all labels, including out-of-scope examples.
  documents.forEach(({ vector }, id) => {
    for (const [token, weight] of vector) {
      let term = index.get(token);
      if (!term) {
        term = { idf: 0, postings: [] };
        index.set(token, term);
        if (!token.includes(' ') && token.length >= 5) {
          for (const gram of trigrams(token)) {
            const candidates = vocabulary.get(gram) ?? [];
            candidates.push(token);
            vocabulary.set(gram, candidates);
          }
        }
      }
      term.postings.push([id, weight]);
    }
  });
  const norms = new Float64Array(documents.length);
  for (const term of index.values()) {
    term.idf = 1 + Math.log((documents.length + 1) / (term.postings.length + 1));
    for (const entry of term.postings) {
      entry[1] *= term.idf;
      norms[entry[0]] += entry[1] ** 2;
    }
  }
  for (const term of index.values()) {
    for (const entry of term.postings) entry[1] /= Math.sqrt(norms[entry[0]]);
  }

  function nearestWord(word: string) {
    if (word.length < 5 || index.has(word)) return word;
    const candidates = new Map<string, number>();
    const grams = trigrams(word);
    for (const gram of grams) {
      for (const known of vocabulary.get(gram) ?? []) {
        candidates.set(known, (candidates.get(known) ?? 0) + 1);
      }
    }
    let best = 0.61;
    let match = word;
    for (const [known, shared] of candidates) {
      const dice = 2 * shared / (grams.size + known.length);
      if (dice > best) {
        best = dice;
        match = known;
      } else if (dice === best) match = word;
    }
    return match;
  }

  return (tokens: string[]): Intent | null => {
    const normalized = tokens.map(nearestWord);
    const unique = new Set(normalized);
    const found = [...unique].filter(word => index.has(word));
    if (!found.length || found.length * 4 < unique.size) return null;

    // Sparse cosine similarity to the training phrases. Only postings for
    // recognized features are visited, not every possible pair of documents.
    const similarities = new Float64Array(documents.length);
    let squared = 0;
    for (const [feature, scale] of features(normalized)) {
      const term = index.get(feature);
      if (!term) continue;
      const weight = scale * term.idf;
      squared += weight ** 2;
      for (const [id, value] of term.postings) similarities[id] += weight * value;
    }
    const length = Math.sqrt(squared);
    const scores = labels.map(label => {
      const neighbors = [0, 0, 0];
      similarities.forEach((similarity, id) => {
        if (documents[id].label !== label || similarity <= neighbors[2]) return;
        if (similarity > neighbors[0]) {
          neighbors[2] = neighbors[1];
          neighbors[1] = neighbors[0];
          neighbors[0] = similarity;
        } else if (similarity > neighbors[1]) {
          neighbors[2] = neighbors[1];
          neighbors[1] = similarity;
        } else neighbors[2] = similarity;
      });
      const [a, b, c] = neighbors;
      return { label, score: (0.6 * a + 0.25 * b + 0.15 * c) / length };
    }).sort((a, b) => b.score - a.score);

    // These are similarity scores, not calibrated probabilities. Abstain if
    // evidence is weak or the strongest two interpretations are too close.
    const [first, second] = scores;
    if (first.label === 'other' || first.score < 0.27 || first.score - second.score < 0.05) return null;
    return first.label;
  };
}

let predict: ReturnType<typeof train> | undefined;

export function classify(text: string): Intent | null {
  const tokens = terms(scan(text).rest).slice(0, 64);
  if (!tokens.length) return null;
  predict ??= train();
  return predict(tokens);
}
