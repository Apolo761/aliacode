# Métricas de uso da AliaCode

A coleta vem desligada. Quando o ambiente está configurado, o [cliente](../src/lib/metrics.ts) só registra ações após autorização no navegador. A escolha é opcional e independente do uso dos projetos e do laboratório.

## O que se mede

Cada evento geral conta uma vez por carregamento. Cada evento de projeto conta uma vez por área no mesmo carregamento. Por exemplo, cinco interações com a demonstração de visão computacional geram um único registro de `demo` em `vision`. Recarregar a página inicia outra contagem.

| Evento | O que indica | Cenário |
| --- | --- | --- |
| `page` | Página aberta com autorização ou autorização concedida nessa página | `none` |
| `hero`, `nav`, `closing` | Clique na respectiva chamada | `none` |
| `language`, `faq` | Troca de idioma ou abertura de uma pergunta | `none` |
| `project` | A aplicação classificou um pedido em uma área | Área identificada |
| `solution` | A pessoa abriu um projeto por exemplo ou escolha manual | Área escolhida |
| `refine` | A pessoa personalizou o projeto | Área ativa |
| `demo` | A pessoa experimentou uma atividade do laboratório | Área da atividade |
| `share` | Cópia do link de compartilhamento | Área ativa |
| `download` | Início do download do PDF local | Área ativa |

As áreas aceitas são vendas (`sales`), atendimento (`support`), documentos (`documents`), conhecimento (`knowledge`), previsão (`forecast`), agendamento (`scheduling`) e visão computacional (`vision`). O código do projeto chama `trackMetric(event, scenario)` com os dois valores explícitos. Reserve o atributo `data-metric` para chamadas gerais.

Os idiomas são `pt-BR` e `en`. A origem considera o `utm_source` da página atual. A [lista permitida](../src/lib/metrics-schema.js) inclui `google`, `bing`, `linkedin`, `instagram`, `facebook`, `meta`, `youtube`, `newsletter` e `partner`. A ausência do parâmetro produz `untagged`. Valores desconhecidos, vazios ou repetidos produzem `other`. A atribuição não acompanha o visitante entre páginas.

## Preferência e limites

- A pessoa pode marcar e desmarcar a opção no rodapé. O navegador guarda somente o dia UTC de expiração na chave `aliacode:metrics:v1` do `localStorage`, por até 180 dias. Desmarcar remove a preferência e interrompe novos envios. A atividade anterior à autorização não entra em fila.
- Do Not Track e Global Privacy Control bloqueiam a coleta no cliente e na API. Sem acesso ao armazenamento, o cliente permanece desligado.
- A [função](../functions/api/metrics.js) aceita apenas JSON por `POST /api/metrics`, de mesma origem, sem parâmetros na URL, com `consent: true`, quatro dimensões válidas e até 256 bytes. O cliente omite cookies, o caminho e a consulta do referenciador. As métricas não recebem a descrição do pedido, empresa, sistemas, números digitados, PDF, imagem, nome do arquivo, classificação da imagem ou grau de confiança. O código de métricas não grava IP, identificadores nem cabeçalhos. A configuração de logs da infraestrutura é independente.
- O D1 guarda somente totais por dia UTC, idioma, evento, cenário e origem. A expiração da autorização no navegador não remove os totais já agregados. A tabela mantém o histórico agregado sem expurgo automático. A janela de 28 dias do relatório limita a consulta, sem apagar o histórico.

## Ativação na Cloudflare

1. Separe as bases de preview e produção. Aplique [0001_site_metrics.sql](../migrations/0001_site_metrics.sql) no D1 do ambiente escolhido. A migração cria uma tabela e pode ser reaplicada.
2. No projeto Pages `aliacode`, associe o [binding D1](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases) `METRICS_DB` e defina a variável pública `PUBLIC_METRICS_ENABLED=true` no build e no runtime. Ela não contém senha. Restrinja a [invocação de Functions](https://developers.cloudflare.com/pages/functions/routing/#functions-invocation-routes) à rota da API.
3. A função limita as gravações a 600 por minuto em cada instância do Worker, sem distinguir visitantes. Esse contador reinicia com a instância. Para controlar volume global, acompanhe o D1 e configure regras de limite de tráfego na zona conforme a demanda. A validação de origem e a declaração de consentimento não autenticam clientes. Um cliente automatizado pode imitar eventos válidos.
4. Faça novo deploy no ambiente escolhido. Em preview, confirme que não há chamadas antes de aceitar. Aceite, personalize um projeto duas vezes na mesma área e use o laboratório. Verifique uma única ocorrência de `refine` nessa área e o evento `demo` na área do laboratório. Desmarque a preferência e verifique que as ações seguintes não geram envios. Repita com os sinais de privacidade ligados.
5. Para desativar, remova a variável ou defina `false` e refaça o deploy. Sem a variável de runtime ou o binding, a função retorna 404 sem acessar o banco.

Os testes de contrato usam SQLite em memória na VPS ou no CI. Execute `npm run test:unit` com Node 22.12 ou posterior. A suíte verifica também a migração, o intervalo de 28 dias, a separação por área e o tratamento de divisores ausentes. A validação com o binding D1 real é uma etapa separada.

Para verificar o cliente, use uma build dedicada na VPS com `PUBLIC_METRICS_ENABLED=true` e execute `PUBLIC_METRICS_ENABLED=true npm run test:e2e -- tests/backend/metrics-client.spec.ts` no mesmo ambiente. O Playwright intercepta as chamadas da API para que o teste não altere contadores reais. A suíte cobre expiração, revogação em outra aba, sinais de privacidade, armazenamento bloqueado e indisponibilidade da rede.

## Leitura dos resultados

A API pública só recebe eventos. Para consultar os últimos 28 dias UTC, incluindo hoje, execute [engagement.sql](../scripts/engagement.sql) no console D1 do ambiente desejado. Cada linha mostra um idioma, uma origem e uma área. O denominador de páginas se repete entre áreas do mesmo idioma e origem. Conte esse valor apenas uma vez por combinação.

Os contadores de projetos são `classified_requests` para classificações, `solution_clicks` para aberturas por escolha ou exemplo, `refinements` para personalizações, `lab_interactions` para o laboratório, `copied_links` para compartilhamentos e `pdf_downloads` para PDFs. Para comparar chamadas por origem, use como referência as páginas com autorização no mesmo intervalo.

```sql
SELECT locale, source,
       SUM(CASE WHEN event = 'page' THEN total ELSE 0 END) AS paginas,
       SUM(CASE WHEN event = 'hero' THEN total ELSE 0 END) AS cliques_inicio,
       SUM(CASE WHEN event = 'closing' THEN total ELSE 0 END) AS cliques_final
FROM site_metrics
WHERE day BETWEEN date('now', '-27 days') AND date('now')
  AND event IN ('page', 'hero', 'closing')
GROUP BY locale, source
ORDER BY paginas DESC;
```

Os números refletem interações de quem aceitou a medição e podem sofrer perdas de rede. Não permitem deduzir visitantes únicos, a ordem das ações, receita ou economia efetiva de tempo.

## Painel privado de resultados

O [gerador do painel](../scripts/insights.mjs) transforma a consulta de 28 dias em um HTML que funciona sem rede. O arquivo mostra seis ações por área de projeto, permite filtrar idioma e origem e pode ser impresso. Ele fica fora da pasta pública e não precisa de um servidor.

Em um terminal administrativo autorizado na nuvem, com Node e Wrangler autenticado no projeto, use a base do ambiente desejado. Este exemplo consulta a base de preview.

```sh
set -eu
umask 077
output="$(mktemp -d)"
wrangler d1 execute aliacode-metrics-preview --remote \
  --command="$(cat scripts/engagement.sql)" --json > "$output/resultado.json"
node scripts/insights.mjs < "$output/resultado.json" > "$output/painel.html"
printf '%s\n' "$output/painel.html"
```

Para medir a versão pública, use a base `aliacode-metrics-production`. Mantenha cada ambiente separado. A exportação do Wrangler e o HTML contêm resultados internos. Não os coloque em `public/`, no repositório nem em artefatos públicos. A filtragem muda a exibição. O arquivo continua contendo todas as linhas agregadas da consulta.

O painel inclui apenas pares de idioma e origem com alguma ação ligada a uma área. Uma consulta vazia pode indicar que um visitante aceitou a medição, mas não interagiu com nenhum cenário. Nesse caso, verifique a consulta de páginas e chamadas acima. Quando há uma ação sem visualizações correspondentes, o painel omite a razão por 100 para evitar um resultado enganoso.

### Histórico e reversão

A tabela D1 mantém as linhas existentes. Não é preciso migrar a base para registrar os novos eventos. Para que páginas em cache e uma reversão continuem funcionando, a API também aceita os pares originais do simulador. Eles combinam as áreas `atendimento`, `operacao` e `conhecimento` com os eventos `segment`, `solution`, `scenario`, `exception`, `estimate`, `share` e `download`.

O gerador lê exportações antigas de sete contadores e exportações atuais de dez. Use uma única consulta por arquivo. Na transição entre versões, execute a consulta atual para trazer as duas experiências em tabelas separadas. O total de PDFs inclui as duas versões. As visualizações gerais são comuns a ambas e não permitem calcular uma taxa exclusiva por versão. Os pedidos classificados pertencem apenas à experiência de projetos.

### Como usar os sinais

- Compare as áreas que recebem pedidos com as que as pessoas escolhem por conta própria. Para investigar diferenças, revise a descrição das opções e os exemplos apresentados.
- Compare as personalizações, o uso do laboratório e os downloads no mesmo idioma e período. Verifique a experiência em celulares antes de atribuir uma diferença ao interesse pelo produto.
- Trate os downloads como tentativas de obter o arquivo. A aplicação não confirma se o PDF foi salvo ou aberto.
