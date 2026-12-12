import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, integrations } from '../../src/lib/intent.ts';

// Unseen combinations and paraphrases, separate from the labelled examples.
// This small regression set does not measure accuracy on real traffic.
const heldOut = {
  sales: [
    'Preciso vender mais pelo WhatsApp, qualificar leads e montar orçamento',
    'Quero reativar quem deixou o carrinho abandonado e recuperar vendas',
    'Which inbound leads should we prioritize for our sales pipeline?',
    'Can I automate follow ups for price quotes?',
  ],
  support: [
    'Quero um agente para atendimento ao cliente, SAC ou resolver devoluções',
    'Resolver reclamações de clientes sobre entregas atrasadas',
    'Route complaints about late deliveries to customer support',
    'Can a bot handle order tracking and returns?',
  ],
  documents: [
    'Extraia dados de contratos do financeiro, confira boletos e valide notas',
    'Conferir o valor da nota fiscal recebida em PDF e lançar despesas',
    'Extract due dates from signed contracts and receipts',
    'Compare scanned invoices with our purchase orders',
  ],
  knowledge: [
    'Ajudar meu time a consultar políticas e manuais, chat com dados internos',
    'Onde o time encontra as normas e os manuais de RH?',
    'Could staff look up our internal policies in Notion?',
    'Search employee handbooks for HR guidelines',
  ],
  forecast: [
    'Análise preditiva de vendas, risco de ruptura de estoque, demanda',
    'Quais serão as vendas projetadas e a demanda do próximo mês?',
    'Forecast next quarter revenue from historical sales',
    'Predict seasonal shortages and plan inventory before stock runs out',
  ],
  scheduling: [
    'Marcar horários, agendar reunião, reduzir faltas e confirmar consulta',
    'Mandar lembretes a pacientes para reduzir faltas no consultório',
    'Can we book a meeting and send reminders?',
    'Help clients reschedule missed appointments in Calendly',
  ],
  vision: [
    'Quero contar caminhões na doca',
    'Identificar veículos em imagens do pátio',
    'Câmeras inteligentes no estacionamento',
    'Contar objetos em imagens',
    'Usar vídeo para contar caixas passando na esteira',
    'Can we count delivery trucks in yard photos?',
    'Use smart cameras to flag defects on our production line',
  ],
};

for (const [intent, phrases] of Object.entries(heldOut)) {
  test('recognizes held-out PT/EN requests for ' + intent, () => {
    const misses = phrases.flatMap(text => {
      const actual = classify(text);
      return actual === intent ? [] : [{ text, actual }];
    });
    assert.deepEqual(misses, []);
  });
}

test('short specific phrases, accent folding and minor misspellings retain evidence', () => {
  for (const [text, expected] of [
    ['SAC', 'support'], ['VISÃO COMPUTACIONAL', 'vision'], ['visao computacional', 'vision'],
    ['quero qualifcar LEADS', 'sales'], ['agendar reunioes amanha', 'scheduling'],
    ['conferir boletos recebidos', 'documents'], ['PREDICTIVE analytics for demand', 'forecast'],
    ['pesquisar nosso manual do colaborador', 'knowledge'],
  ]) assert.equal(classify(text), expected, text);
});

test('abstains on empty, generic, irrelevant, ambiguous or product-only input', () => {
  const negative = [
    '', '    ', 'Oi', '???', '🤔', '12345678', 'IA', 'Quero ajuda!', 'dados', 'cliente', 'mensagem',
    'Quero automatizar minha empresa', 'Quero integrar sistemas', 'WhatsApp e HubSpot',
    'Me dê uma receita de bolo sem glúten', 'Qual a previsão do tempo para amanhã?',
    'Gerar uma imagem para o meu site', 'How is the weather tomorrow?',
    'Can you create an app for me?', 'Tell me a joke about cats',
    'conferir boletos e marcar reunião', 'abc'.repeat(100_000),
  ];
  const misses = negative.filter(text => classify(text) !== null);
  assert.deepEqual(misses, []);
});

test('a channel does not determine intent and repeated requests cannot retrain the model', () => {
  const text = 'Quero responder dúvidas dos clientes pelo WhatsApp';
  assert.equal(classify(text), 'support');
  for (let i = 0; i < 10; i++) assert.equal(classify('Aumentar as vendas via WhatsApp'), 'sales');
  assert.equal(classify(text), 'support');
  assert.equal(classify('Fazer o agendamento de consultas pelo WhatsApp'), 'scheduling');
});

test('returns only canonical product labels once, in mention order, with multi-word aliases', () => {
  assert.deepEqual(integrations('Whats App + hub spot, ERP SAP e wpp'), ['WhatsApp', 'HubSpot', 'ERP', 'SAP']);
  assert.deepEqual(integrations('Do Shopify para Planilhas do Google e PowerBI, via n8n'),
    ['Shopify', 'Google Sheets', 'Power BI', 'n8n']);
  assert.deepEqual(integrations('Sync Microsoft Teams, Google Calendar and Zoho CRM with Salesforce'),
    ['Microsoft Teams', 'Google Calendar', 'Zoho CRM', 'Salesforce']);
  assert.deepEqual(integrations('Ana da Silva, +55 11 0000-0000, pessoa@shopify.com https://example.com/whatsapp'), []);
  assert.deepEqual(integrations('Excelência, estoque, CRMfake, sapato, outro software'), []);
});
