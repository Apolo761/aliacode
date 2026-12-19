export const narrative = {
  'pt-BR': {
    faq: {
      title:'Perguntas frequentes',
      entries:[
        ['Quando vale a pena usar IA?', 'A IA pode ajudar quando a equipe precisa interpretar muitas ligações, documentos ou imagens. No piloto, comparamos os acertos, os erros e o custo por tarefa com os do processo atual.'],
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
    faq: {
      title:'Frequently asked questions',
      entries:[
        ['When is AI worth using?', 'AI can help when a team needs to interpret large volumes of calls, documents or images. A pilot lets us compare accuracy, errors and cost per task with the current process.'],
        ['Do we need to organize our data first?', 'We can start with a sample of existing photos, recordings or spreadsheets. If important examples are missing, we identify what to collect before moving on.'],
        ['Can you work with our ERP or CRM?', 'We start by checking available APIs and permissions. For older systems, scheduled file transfers can work when the business can wait between updates.'],
        ['How do you handle our company’s data?', 'Your company determines which data the software can access, where it can be processed and how long it can be stored. Those choices guide model and infrastructure selection.'],
        ['What happens if the AI makes a mistake?', 'We agree on which actions need human approval. If two similar orders create uncertainty during a call, for instance, the agent hands the case to a person and leaves the original delivery in place.'],
        ['How long does a project take and what does it cost?', 'Data preparation, integrations and usage volume shape the timeline and budget. A pilot can cover one line or store. The estimate separates development from ongoing operating costs.'],
        ['How do we know whether it worked?', 'We compare the pilot with the previous process. In a contact center, for example, we measure how many customers resolved their issue on the first call and how many had to call back.'],
      ],
    },
  },
} as const;
