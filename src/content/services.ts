export const services = [
  {
    id: 'sistemas',
    'pt-BR': {
      slug: 'integracao-ecommerce-erp',
      name: 'Integração de e-commerce com ERP',
      title: 'Integração de e-commerce com ERP sob medida | AliaCode',
      description: 'Entenda como integrar a loja virtual ao ERP, evitar pedidos duplicados e conferir o estoque, inclusive quando o sistema antigo só aceita arquivos.',
      h1: 'Como sincronizar pedidos e estoque da loja virtual com o ERP',
      lead: 'A loja vende a última unidade. O ERP recebe o pedido, mas a conexão cai antes de confirmar. A AliaCode desenvolve integrações para que a loja possa repetir o envio sem descontar o produto duas vezes.',
      example: {
        label: 'A última unidade da loja',
        steps: [
          ['Venda', 'Pedido 842 · 1 unidade'],
          ['Reenvio', 'Mesmo pedido 842'],
          ['Estoque', 'Uma baixa · saldo zero'],
        ],
      },
      sections: [
        ['Qual sistema controla o saldo?', 'Primeiro definimos onde nasce o pedido e quem pode reservar uma unidade. Se o ERP controla o estoque, ele informa à vitrine quanto ainda está disponível para venda. Uma peça já reservada pode estar na prateleira e, mesmo assim, ficar fora desse saldo.'],
        ['Como evitar um pedido duplicado?', 'Uma opção é combinar o código da loja com o número do pedido. O ERP usa essa chave para aceitar a venda uma única vez. Se a confirmação se perder, a integração consulta a venda pela mesma chave. Se o ERP não permitir essa consulta, a equipe precisa conferir o lançamento antes de repetir a baixa.'],
        ['Como saber se a integração funciona?', 'Acompanhe uma venda da vitrine à expedição. Confira se o pedido entrou uma vez, se a quantidade reservada corresponde à venda e quanto tempo levou para o novo saldo aparecer na loja. Repita o teste com um cancelamento e confira a devolução do saldo.'],
      ],
      checklist: [
        'Escolha uma loja e um produto vendido em mais de um canal.',
        'Separe exemplos de venda, cancelamento e reenvio do mesmo pedido.',
        'Defina quanto tempo a vitrine pode esperar por uma atualização de estoque.',
      ],
      faq: [
        ['Dá para integrar um ERP antigo sem API?', 'Se o ERP importar e exportar arquivos, podemos programar a troca em lotes e conferir quais registros ele aceitou. Entre dois lotes, a vitrine pode mostrar um saldo desatualizado. Esse intervalo precisa caber na rotina da loja.'],
        ['E se duas lojas venderem a última unidade ao mesmo tempo?', 'São duas vendas diferentes. Quando os canais compartilham o saldo, uma opção é reservar a unidade em um único sistema antes de confirmar a venda. Se o ERP só recebe lotes, vale avaliar um limite de unidades por canal.'],
        ['Precisamos trocar a plataforma de e-commerce?', 'Começamos pelas formas de acesso que a plataforma já oferece. Verificamos se ela permite consultar pedidos, atualizar saldos e identificar alterações. Essas respostas mostram quais partes da operação podem continuar como estão.'],
      ],
    },
    en: {
      slug: 'ecommerce-erp-integration',
      name: 'Ecommerce ERP integration',
      title: 'Custom ecommerce ERP integration | AliaCode',
      description: 'See how to connect your online store to an ERP, prevent duplicate orders and check stock levels, even when a legacy system only accepts files.',
      h1: 'How to sync online orders and inventory with your ERP',
      lead: 'Your store sells the last unit. The ERP receives the order, but the connection drops before it can confirm. AliaCode builds integrations that let the store retry the order without deducting the same unit twice.',
      example: {
        label: 'The last unit in stock',
        steps: [
          ['Sale', 'Order 842 · 1 unit'],
          ['Retry', 'Same order 842'],
          ['Inventory', '1 deducted · 0 left'],
        ],
      },
      sections: [
        ['Which system owns the stock count?', 'We start by identifying where orders originate and which system can reserve a unit. If the ERP manages inventory, it tells the storefront how many units are available to sell. A reserved item can still be on the shelf and already be off the market.'],
        ['How do you prevent duplicate orders?', 'One approach is to combine the store ID and the order number into a unique key. The ERP accepts the sale once for that key. If the confirmation goes missing, the integration looks up the sale using the same key. If the ERP cannot do that lookup, someone needs to check the original entry before retrying the stock adjustment.'],
        ['How do you know the integration works?', 'Follow a sale from checkout to dispatch. Check that the order appears once, that the reserved quantity matches the sale and how long it takes the storefront to show the new balance. Then cancel the order and check that the unit becomes available again.'],
      ],
      checklist: [
        'Pick one store and a product sold through multiple channels.',
        'Gather examples of a sale, a cancellation and a retry of the same order.',
        'Decide how long the storefront can wait for an inventory update.',
      ],
      faq: [
        ['Can you connect a legacy ERP without an API?', 'If the ERP imports and exports files, we can schedule batch transfers and check which records it accepted. The storefront can show an outdated balance between transfers. The interval needs to work for your store.'],
        ['What if two stores sell the last unit at the same time?', 'These are two separate orders. If the stores share inventory, one option is to reserve stock in a single system before confirming either sale. If your ERP only accepts batches, consider allocating a fixed quantity to each channel.'],
        ['Do we need to replace our ecommerce platform?', 'We start with the access your platform already provides. We check whether it lets us retrieve orders, update stock levels and identify changes. That tells us which parts of the current setup can stay in place.'],
      ],
    },
  },
  {
    id: 'visao',
    'pt-BR': {
      slug: 'visao-computacional-industrial',
      name: 'Visão computacional industrial',
      title: 'Visão computacional para inspeção industrial | AliaCode',
      description: 'Veja como testar a detecção de defeitos em peças, medir falsos alarmes e encaminhar imagens para a decisão do inspetor na linha de produção.',
      h1: 'Inspeção visual de peças na linha de produção com IA',
      lead: 'Um reflexo no metal pode parecer um risco. Uma lasca na borda de um rolamento pode passar despercebida. A AliaCode desenvolve sistemas de visão computacional que destacam na imagem o ponto que merece a atenção do inspetor.',
      example: {
        label: 'Cálculo de falsos alarmes',
        steps: [
          ['Peças boas', '200 inspecionadas'],
          ['Alertas indevidos', '4 peças sinalizadas'],
          ['Taxa', '4 ÷ 200 = 2%'],
        ],
      },
      sections: [
        ['O que a câmera precisa enxergar?', 'Em uma linha de usinagem, a câmera pode registrar cada rolamento na mesma posição. O sistema compara o contorno com o desenho da peça e marca a possível lasca. O inspetor recebe a imagem e decide se a peça precisa de retrabalho.'],
        ['Como testar a detecção de defeitos?', 'Separe peças boas e defeituosas de turnos diferentes. Peça ao inspetor que classifique cada uma antes de ver as sugestões do sistema. Reserve um grupo de peças para o teste final e mantenha todas as fotos dessas peças fora dos ajustes do modelo.'],
        ['Como medir os erros da inspeção?', 'Para calcular a taxa de falsos alarmes, divida a quantidade de peças boas que geraram alerta pelo total de peças boas. Faça outra conta para as falhas que passaram despercebidas. Se 2 de 40 peças com defeito não geraram alerta, o sistema deixou passar 5% das peças defeituosas dessa amostra.'],
      ],
      checklist: [
        'Escolha uma linha e descreva um defeito que o inspetor consegue reconhecer.',
        'Reúna imagens de peças boas e defeituosas sob diferentes condições de luz.',
        'Combine com a equipe quais erros medir e quem revisa os alertas.',
      ],
      faq: [
        ['Podemos aproveitar a câmera da fábrica?', 'Vale testar com imagens captadas na velocidade normal da linha. O ponto de partida é conferir se o menor defeito de interesse aparece com nitidez, inclusive quando a peça se move.'],
        ['Como distinguir um reflexo de um risco?', 'Fotografe a mesma peça com a luz em posições diferentes. Se a marca mudar de lugar, investigue a iluminação. Compare as imagens com peças que tenham riscos confirmados pelo inspetor.'],
        ['A câmera precisa interromper a produção?', 'O piloto pode acompanhar a linha sem comandar a máquina. A equipe compara os alertas com as decisões dos inspetores e identifica em que situações a imagem ajuda na revisão.'],
      ],
    },
    en: {
      slug: 'industrial-computer-vision',
      name: 'Industrial computer vision',
      title: 'Computer vision for industrial inspection | AliaCode',
      description: 'Learn how to test AI defect detection on a production line, measure false alarms and show inspectors exactly where to look on a part.',
      h1: 'AI visual inspection for parts on the production line',
      lead: 'A reflection on metal can look like a scratch. A chip on the rim of a bearing can be easy to miss. AliaCode builds computer vision systems that highlight the spot an inspector should examine.',
      example: {
        label: 'Calculating the false alarm rate',
        steps: [
          ['Good parts', '200 inspected'],
          ['False alarms', '4 parts flagged'],
          ['Rate', '4 ÷ 200 = 2%'],
        ],
      },
      sections: [
        ['What does the camera need to see?', 'On a machining line, a camera can photograph each bearing in the same position. The system compares its outline with the engineering drawing and marks a possible chip. The inspector sees the image and decides whether the part needs rework.'],
        ['How do you test defect detection?', 'Collect good and defective parts from different shifts. Ask the inspector to classify each one before seeing the system’s suggestions. Set aside a group of parts for the final test and keep every image of those parts out of model tuning.'],
        ['How do you measure inspection errors?', 'Divide the number of good parts flagged by the total number of good parts to get the false alarm rate. Measure missed defects separately. If 2 out of 40 defective parts pass without an alert, the system missed 5% of the defective parts in that sample.'],
      ],
      checklist: [
        'Choose a line and describe one defect an inspector can identify.',
        'Collect images of good and defective parts under different lighting conditions.',
        'Agree on which errors to measure and who will review each alert.',
      ],
      faq: [
        ['Can we use the camera already on the line?', 'Start with images captured at normal production speed. Check whether the smallest defect you care about is clear in the image, even when the part is moving.'],
        ['How can we tell a reflection from a scratch?', 'Photograph the same part with the light in different positions. If the mark moves, investigate the lighting. Compare those images with photos of parts an inspector has confirmed are scratched.'],
        ['Does the camera have to stop the line?', 'The pilot can run alongside production without controlling the equipment. The team compares alerts with inspectors’ decisions to find out when an image helps them review a part.'],
      ],
    },
  },
  {
    id: 'voz',
    'pt-BR': {
      slug: 'agentes-de-voz',
      name: 'Agentes de voz com IA',
      title: 'Agentes de voz com IA para atendimento telefônico | AliaCode',
      description: 'Veja como um agente de voz consulta pedidos, oferece horários de entrega e transfere a ligação para a equipe quando precisa de confirmação.',
      h1: 'Agentes de voz para agendar e remarcar entregas por telefone',
      lead: '“Só vou estar em casa depois das três.” A AliaCode desenvolve agentes de voz que interpretam o que o cliente pede na ligação, consultam a agenda e oferecem horários que a transportadora pode cumprir.',
      example: {
        label: 'Uma entrega marcada para as 14h',
        steps: [
          ['Pedido da cliente', 'Depois das 15h'],
          ['Vagas na rota', '15h e 16h'],
          ['Horário oferecido', '16h'],
        ],
      },
      sections: [
        ['Como a ligação chega à agenda?', 'O agente segue as etapas de identificação da empresa e consulta o pedido no sistema de vendas. A IA interpreta a restrição de horário. A agenda informa as vagas da rota. Neste exemplo, a vaga das 15h fica de fora porque a cliente só pode receber a entrega depois desse horário.'],
        ['Quando o agente pode remarcar?', 'Antes de alterar o pedido, o agente repete a data e o horário e pede a confirmação da cliente. O sistema verifica se a vaga continua livre e tenta registrar a mudança. O agente só anuncia a nova entrega quando a agenda confirma a gravação.'],
        ['Quando transferir a ligação para uma pessoa?', 'Se houver dois pedidos no mesmo endereço, o agente pede que a cliente identifique a entrega. Se a dúvida continuar, a equipe recebe a ligação com o contexto. Os dois pedidos mantêm os horários originais até que alguém esclareça qual deles deve mudar.'],
      ],
      checklist: [
        'Escolha um motivo de ligação, como remarcar uma entrega.',
        'Separe exemplos sem dados pessoais, incluindo pedidos parecidos e dias sem vagas.',
        'Defina quais ações o cliente pode confirmar e quais exigem aprovação da equipe.',
      ],
      faq: [
        ['O agente precisa ter acesso a todos os dados do cliente?', 'Para reagendar uma entrega, o agente pode trabalhar com os dados necessários para identificar o pedido e consultar a rota. As informações de pagamento podem ficar fora do seu alcance.'],
        ['O que acontece se a vaga for ocupada durante a ligação?', 'Se a agenda recusar a alteração, o agente consulta as opções disponíveis e pede uma nova confirmação. Se não houver vaga adequada, pode encaminhar a solicitação à equipe sem cancelar o horário original.'],
        ['Como avaliar o atendimento por voz?', 'Compare a resolução na primeira ligação, o custo por atendimento e quantos clientes ligaram de novo pelo mesmo motivo. Confira também uma amostra dos pedidos alterados. Uma mudança incorreta pode passar despercebida mesmo quando o cliente não volta a ligar.'],
      ],
    },
    en: {
      slug: 'ai-voice-agents',
      name: 'AI voice agents',
      title: 'AI voice agents for phone support | AliaCode',
      description: 'See how an AI voice agent checks orders, offers delivery slots and hands the call to a person when it needs help identifying the right order.',
      h1: 'AI voice agents for scheduling deliveries by phone',
      lead: '“I won’t be home until after three.” AliaCode builds voice agents that understand a caller’s request, check the schedule and offer delivery slots the carrier can meet.',
      example: {
        label: 'A delivery booked for 2 pm',
        steps: [
          ['Customer request', 'After 3 pm'],
          ['Open slots', '3 pm and 4 pm'],
          ['Proposed time', '4 pm'],
        ],
      },
      sections: [
        ['How does the agent find a time?', 'The agent follows your caller verification process and looks up the order in your sales system. AI interprets the time constraint. The scheduling system returns the available slots on that route. In this example, 3 pm is too early because the customer will only be home after three.'],
        ['When can the agent reschedule a delivery?', 'The agent reads back the date and time and asks the caller to confirm. The system checks that the slot is still open and tries to save the change. The agent only tells the customer the new booking is complete once the scheduling system confirms it.'],
        ['When should a person take the call?', 'If two orders are going to the same address, the agent asks the customer to identify the delivery. If there is still any doubt, the team takes the call with the context so far. Both orders keep their original slots until someone establishes which one should change.'],
      ],
      checklist: [
        'Choose one reason for calling, such as rescheduling a delivery.',
        'Prepare examples with personal details removed, including similar orders and fully booked days.',
        'Decide which changes callers can confirm and which need staff approval.',
      ],
      faq: [
        ['Does the agent need the entire customer record?', 'To reschedule a delivery, the agent can work with just the information needed to identify the order and check the route. Payment details can stay out of reach.'],
        ['What if someone takes the slot during the call?', 'If the booking fails because the slot is taken, the agent checks for alternatives and asks the caller to confirm again. If none of the available times work, the agent can pass the request to the team while keeping the original booking.'],
        ['How do we measure the quality of phone support?', 'Compare first-call resolution, cost per call and repeat calls about the same issue. Review a sample of changed orders as well. A mistake can go unnoticed even if the customer never calls back.'],
      ],
    },
  },
  {
    id: 'documentos',
    'pt-BR': {
      slug: 'conferencia-de-notas-fiscais',
      name: 'Conferência de notas fiscais',
      title: 'Conferência de notas fiscais e pedidos com IA | AliaCode',
      description: 'Conheça um fluxo de leitura de notas fiscais com IA que destaca divergências de preço e quantidade para a equipe financeira revisar.',
      h1: 'Como conferir notas fiscais com o pedido de compra',
      lead: 'O total da nota veio R$ 50 acima do pedido. Qual item mudou? A AliaCode desenvolve sistemas que leem os documentos, comparam cada linha com a compra e mostram ao financeiro onde está a diferença.',
      example: {
        label: 'Dez unidades do mesmo item',
        steps: [
          ['Pedido', '10 × R$ 50 = R$ 500'],
          ['Nota fiscal', '10 × R$ 55 = R$ 550'],
          ['Diferença', 'R$ 50 a mais'],
        ],
      },
      sections: [
        ['Como encontrar a compra certa?', 'O sistema procura o número do pedido e confere o fornecedor e os códigos dos itens. Se a nota não trouxer essa referência e duas compras tiverem produtos parecidos, a equipe recebe as opções para identificar o pedido correto.'],
        ['Onde a IA ajuda na leitura da nota?', 'Quando os dados já estão disponíveis no XML da nota, o sistema pode ler os campos diretamente. Em documentos com formatos variados, a IA pode ajudar a localizar códigos, quantidades e preços. Se um campo ficar ilegível, a equipe pode conferir o trecho original antes de aceitar o valor.'],
        ['Como localizar a divergência?', 'Compare a unidade de medida, a quantidade e o preço unitário de cada item. No exemplo, as dez unidades vieram com preço R$ 5 maior. A multiplicação explica os R$ 50 de diferença. A regra definida pelo financeiro indica quais variações precisam de revisão.'],
      ],
      checklist: [
        'Separe pares de notas e pedidos já conferidos, com os dados sensíveis removidos.',
        'Inclua entregas parciais, preços alterados e produtos vendidos em caixas e unidades.',
        'Registre a decisão da equipe em cada caso para comparar com os alertas do piloto.',
      ],
      faq: [
        ['Uma entrega parcial sempre gera alerta?', 'Depende do que a compra permite. Se o pedido prevê 100 unidades e 60 já foram faturadas, uma segunda nota de 40 pode completar o pedido. O sistema precisa considerar as notas anteriores para calcular o saldo.'],
        ['O que acontece quando a nota usa outra unidade de medida?', 'Se o cadastro informar que cada caixa tem 12 peças, duas caixas podem ser comparadas a 24 unidades. Sem uma conversão confirmada para aquele produto, a equipe precisa conferir a embalagem.'],
        ['Como testar a conferência automática?', 'Use documentos já revisados e conte quantas notas foram ligadas ao pedido certo. Entre as divergências conhecidas, verifique quantas ficaram sem alerta. Depois conte as notas corretas que o sistema encaminhou para revisão e meça o tempo gasto para resolvê-las.'],
      ],
    },
    en: {
      slug: 'invoice-matching',
      name: 'Invoice matching',
      title: 'AI invoice matching for purchase orders | AliaCode',
      description: 'See how to match invoices to purchase orders, compare prices and quantities line by line and flag discrepancies for your finance team.',
      h1: 'How to match invoices to purchase orders with AI',
      lead: 'The invoice is R$50 higher than the purchase order. Which item changed? AliaCode builds software that reads the documents, checks each line against the order and shows the finance team where the difference comes from.',
      example: {
        label: 'Ten units of the same item',
        steps: [
          ['Purchase order', '10 × R$50 = R$500'],
          ['Invoice', '10 × R$55 = R$550'],
          ['Difference', 'R$50 over the order'],
        ],
      },
      sections: [
        ['How does the system find the right order?', 'The system looks for a purchase order number and checks the supplier and item codes. If the invoice lacks a reference and two orders contain similar products, the team can review both options and identify the right one.'],
        ['Where does AI help with invoice processing?', 'When the invoice data is available in an XML file, the system can read the fields directly. For documents with different layouts, AI can help locate item codes, quantities and prices. If a field is hard to read, the reviewer can check the original document before accepting the value.'],
        ['How do you trace a discrepancy?', 'Check the unit of measure, quantity and unit price on each line. In the example, each of the ten units costs R$5 more than expected. That accounts for the R$50 difference. Your finance team sets the rules for which discrepancies require review.'],
      ],
      checklist: [
        'Gather reviewed invoices and matching purchase orders with sensitive details removed.',
        'Include partial deliveries, price changes and products sold by the case and by the unit.',
        'Record the team’s decision for each example so you can compare it with the pilot’s alerts.',
      ],
      faq: [
        ['Does a partial delivery always trigger an alert?', 'It depends on the terms of the order. If the order covers 100 units and the supplier has already billed 60, another invoice for 40 could complete the order. The system needs the previous invoices to calculate the remaining quantity.'],
        ['What if the invoice uses a different unit of measure?', 'If the product record confirms 12 pieces per case, the system can match two cases to 24 units. If there is no confirmed conversion for that product, someone needs to check the packaging.'],
        ['How do you test automated invoice matching?', 'Start with reviewed documents and count how many invoices the system matched to the right order. Check how many known discrepancies went unflagged. Then count the correct invoices sent for review and measure how long it took the team to clear them.'],
      ],
    },
  },
  {
    id: 'previsao',
    'pt-BR': {
      slug: 'previsao-de-demanda-varejo',
      name: 'Previsão de demanda no varejo',
      title: 'Previsão de demanda e reposição no varejo | AliaCode',
      description: 'Veja como combinar vendas, saldo e prazo de entrega para identificar o risco de falta por filial e avaliar transferências antes de comprar.',
      h1: 'Previsão de demanda para repor estoque entre lojas',
      lead: 'Uma loja vendeu em dois dias o que costumava vender em uma semana. A AliaCode desenvolve software que estima a demanda por filial e mostra se outra loja pode enviar o produto a tempo de evitar uma falta.',
      example: {
        label: 'Estoque até a próxima reposição',
        steps: [
          ['Demanda prevista', '30 unidades'],
          ['Saldo e entregas', '12 + 8 = 20 unidades'],
          ['Falta prevista', '30 − 20 = 10 unidades'],
        ],
      },
      sections: [
        ['Como estimar a demanda de cada loja?', 'Comece pelas vendas do produto naquela filial em dias comparáveis. Separe as promoções e marque os dias em que o item esgotou. Se a loja vendeu a última peça antes do meio-dia, o caixa não mostra quantas pessoas ainda procuraram o produto à tarde.'],
        ['Quantas unidades vão faltar?', 'Da demanda prevista até a próxima reposição, desconte o saldo disponível e as entradas que chegarão a tempo. No exemplo, a loja tem 12 unidades e vai receber 8 antes de esgotar o saldo atual. Para atender à previsão de 30, ainda precisa de 10. A conta não inclui estoque de segurança.'],
        ['Quando vale a pena transferir estoque?', 'Confira a demanda da filial de origem, as reservas e o tempo de transporte. Se a outra loja puder ceder apenas 6 das 10 unidades, ainda faltam 4. A equipe pode comparar o custo de buscar o restante em uma terceira loja com o de antecipar a entrega do fornecedor.'],
      ],
      checklist: [
        'Escolha um produto vendido em duas ou mais lojas.',
        'Reúna vendas diárias, saldos, reservas, promoções e períodos sem estoque.',
        'Confira as datas previstas e reais das entregas do fornecedor e das transferências.',
      ],
      faq: [
        ['Como incluir o estoque de segurança?', 'Some a reserva desejada à demanda do período. Se a filial precisar manter 3 unidades além das 30 previstas, a meta sobe para 33. Com 20 unidades disponíveis a tempo, a necessidade de reposição sobe para 13.'],
        ['E se o produto for novo?', 'A equipe pode usar como referência um produto semelhante em lojas comparáveis. Vale registrar essa hipótese e revisar a estimativa assim que as primeiras vendas e os primeiros saldos estiverem disponíveis.'],
        ['Como saber se a previsão melhorou?', 'Escolha um período passado e refaça a previsão usando apenas os dados disponíveis no início dele. Compare o erro por produto e loja com o do método anterior, separando os dias sem estoque. No piloto, acompanhe também quantas transferências chegaram antes da falta prevista.'],
      ],
    },
    en: {
      slug: 'retail-demand-forecasting',
      name: 'Retail demand forecasting',
      title: 'Retail demand forecasting and replenishment | AliaCode',
      description: 'Use sales, available stock and lead times to spot potential shortages by store and evaluate stock transfers before placing another order.',
      h1: 'How to forecast demand and move stock between stores',
      lead: 'One store sold a week’s worth of stock in two days. AliaCode builds software that forecasts demand by location and shows whether another store can send inventory in time to prevent a stockout.',
      example: {
        label: 'Stock until the next replenishment',
        steps: [
          ['Forecast demand', '30 units'],
          ['On hand and inbound', '12 + 8 = 20 units'],
          ['Expected shortage', '30 − 20 = 10 units'],
        ],
      },
      sections: [
        ['How do you estimate demand by store?', 'Start with sales of the item at that location on comparable days. Separate promotions and flag days when it sold out. If the store sold the last unit before noon, the sales record cannot tell you how many people wanted the product that afternoon.'],
        ['How many units will the store need?', 'From forecast demand until the next replenishment, subtract available stock and incoming units that will arrive in time. In this example, the store has 12 units and expects 8 more before those run out. It still needs 10 to meet the forecast of 30. This calculation excludes safety stock.'],
        ['When is a stock transfer worthwhile?', 'Check demand at the sending store, reserved stock and transit time. If the other store can spare only 6 of the 10 units, the first location is still 4 short. The team can compare the cost of sourcing those units from a third store with the cost of bringing the supplier’s delivery forward.'],
      ],
      checklist: [
        'Choose one product sold at two or more stores.',
        'Gather daily sales, inventory levels, reservations, promotions and stockout dates.',
        'Check planned and actual arrival dates for supplier deliveries and store transfers.',
      ],
      faq: [
        ['How do we account for safety stock?', 'Add the desired reserve to forecast demand. If the store wants to keep 3 units beyond the expected sales of 30, the target rises to 33. With 20 units available in time, the store needs another 13.'],
        ['What if the product is new?', 'Start with a similar product at comparable locations. Record that assumption and revisit the estimate as soon as you have the first sales and inventory figures for the new product.'],
        ['How can we tell if the forecast improved?', 'Pick a past period and recreate the forecast using only data available at the start. Compare errors by item and store against the previous method, keeping stockout days separate. During the pilot, also track how many transfers arrived before the expected shortage.'],
      ],
    },
  },
] as const;

export type Service = (typeof services)[number];
