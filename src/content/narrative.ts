import type { Locale } from './site';

interface Narrative {
  voice: { label:string; quote:string; copy:string };
  forecast: { label:string; title:string; copy:string; stock:string; gap:string };
  method: { label:string; title:string; steps:readonly (readonly [string,string])[] };
  faq: { title:string; entries:readonly (readonly [string,string])[] };
}

export const narrative = {
  'pt-BR': {
    voice: {
      label:'Agentes de voz em atendimento',
      quote:'“Sexta pode. Mas só depois das três.”',
      copy:'O cliente quer mudar a entrega. O agente descarta a rota das 14h, encontra uma vaga às 16h e confirma o horário com ele antes de alterar a agenda da transportadora.',
    },
    forecast: {
      label:'Previsão de demanda no varejo',
      title:'Oito dias de estoque. Doze até a entrega.',
      copy:'A IA cruza as vendas de cada loja com o prazo de reposição. Para cobrir os quatro dias de diferença, indica de qual filial transferir mercadoria sem esvaziar outra prateleira.',
      stock:'8 dias com estoque', gap:'4 dias sem cobertura',
    },
    method: {
      label:'Como desenvolvemos',
      title:'Da primeira amostra à linha de produção.',
      steps:[
        ['Definir o critério','Acompanhamos um turno com os inspetores. Separamos peças boas, defeitos conhecidos e casos em que até os especialistas discordam.'],
        ['Medir os erros','O modelo avalia um novo lote em paralelo com a equipe. Contamos quantos defeitos passaram e quantas peças boas ele teria rejeitado.'],
        ['Integrar à rotina','Ligamos o modelo ao sistema de qualidade. A equipe revisa as dúvidas e registra as correções que vão orientar a próxima versão.'],
      ],
    },
    faq: {
      title:'Perguntas frequentes',
      entries:[
        ['Quando vale a pena usar IA?', 'Uma regra simples resolve um desconto fixo. Já para distinguir um reflexo de uma falha na pintura, o software precisa interpretar variações. É nesse tipo de tarefa que avaliamos o uso de IA.'],
        ['Preciso ter os dados organizados?', 'Podemos começar com uma amostra de fotos, gravações ou planilhas que a empresa já tem. Se faltar algum exemplo importante, definimos o que coletar antes de avançar.'],
        ['A solução funciona com o nosso ERP ou CRM?', 'Primeiro verificamos as APIs e as permissões disponíveis. Em sistemas antigos, uma troca programada de arquivos pode resolver o problema quando a operação permite esperar pela atualização.'],
        ['Como vocês tratam os dados da empresa?', 'A empresa define quais dados o software pode consultar, onde serão processados e por quanto tempo ficarão armazenados. Essas decisões orientam a escolha do modelo e da infraestrutura.'],
        ['O que acontece se a IA errar?', 'Definimos quais ações precisam de aprovação humana. Se dois pedidos parecidos gerarem dúvida numa ligação, por exemplo, o agente encaminha o caso à equipe e mantém a entrega original.'],
        ['Quanto custa e quanto tempo leva?', 'O prazo e o orçamento dependem do preparo dos dados, das integrações e do volume de uso. Um piloto pode cobrir uma linha ou uma loja. A estimativa separa o desenvolvimento dos custos recorrentes de operação.'],
        ['Como saber se o projeto deu resultado?', 'Comparamos o piloto com a rotina anterior. Numa central de atendimento, por exemplo, medimos quantos clientes resolveram o problema na primeira ligação e quantos precisaram ligar de novo.'],
      ],
    },
  },
  en: {
    voice: {
      label:'Voice agents in customer service',
      quote:'“Friday works. But only after three.”',
      copy:'A customer calls to reschedule a delivery. The agent rules out the 2 pm route, finds a 4 pm slot and confirms it with the caller before updating the carrier’s schedule.',
    },
    forecast: {
      label:'Demand forecasting in retail',
      title:'Eight days of stock. Twelve until delivery.',
      copy:'AI compares sales at each store with delivery schedules. It identifies a nearby branch that can cover the four-day gap without running short itself.',
      stock:'8 days in stock', gap:'4 days short',
    },
    method: {
      label:'How we build',
      title:'From the first sample to the production line.',
      steps:[
        ['Set the standard','We spend a shift with inspectors. Together we sort good parts, known defects and cases where even experienced inspectors disagree.'],
        ['Measure mistakes','The model and the team assess a fresh batch independently. We count the defects the model missed and the good parts it would have rejected.'],
        ['Connect to the line','We integrate the model into the quality system. Inspectors review uncertain cases and log corrections that inform the next version.'],
      ],
    },
    faq: {
      title:'Frequently asked questions',
      entries:[
        ['When is AI worth using?', 'A simple rule can apply a fixed discount. Telling a reflection from a paint defect takes an ability to interpret variations. That’s where we look at using AI.'],
        ['Do we need to organize our data first?', 'We can start with a sample of existing photos, recordings or spreadsheets. If important examples are missing, we identify what to collect before moving on.'],
        ['Can you work with our ERP or CRM?', 'We start by checking available APIs and permissions. For older systems, scheduled file transfers can work when the business can wait between updates.'],
        ['How do you handle our company’s data?', 'Your company determines which data the software can access, where it can be processed and how long it can be stored. Those choices guide model and infrastructure selection.'],
        ['What happens if the AI makes a mistake?', 'We agree on which actions need human approval. If two similar orders create uncertainty during a call, for instance, the agent hands the case to a person and leaves the original delivery in place.'],
        ['How long does a project take and what does it cost?', 'Data preparation, integrations and usage volume shape the timeline and budget. A pilot can cover one line or store. The estimate separates development from ongoing operating costs.'],
        ['How do we know whether it worked?', 'We compare the pilot with the previous process. In a contact center, for example, we measure how many customers resolved their issue on the first call and how many had to call back.'],
      ],
    },
  },
} as const satisfies Record<Locale,Narrative>;
