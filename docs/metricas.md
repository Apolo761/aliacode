# Métricas de uso da AliaCode

Sem configuração do ambiente, a coleta vem desligada. Mesmo configurada, exige autorização no navegador. O site estático, os exemplos e o simulador funcionam sem banco, consentimento ou scripts de terceiros.

## O que se mede

O [cliente](../src/lib/metrics.ts) conta cada combinação de evento e cenário uma vez por carregamento. Uma pessoa pode explorar os três cenários na mesma página. Recarregar a página inicia uma nova contagem.

| Evento | O que indica | Cenário |
| --- | --- | --- |
| `page` | Página aberta com autorização, ou autorização concedida nessa página | `none` |
| `hero`, `nav`, `closing` | Clique na respectiva chamada | `none` |
| `language`, `faq` | Troca de idioma ou abertura de uma pergunta | `none` |
| `segment` | Escolha da área de interesse na entrada | Área escolhida |
| `scenario` | Escolha de um exemplo na demonstração ou troca de área no simulador | Área escolhida |
| `solution` | Escolha no catálogo de soluções | Área de destino |
| `exception` | Primeiro teste de uma exceção | Área ativa |
| `estimate` | Primeira alteração no simulador daquela área | Área ativa |
| `share`, `download` | Cópia confirmada do link ou início de download do PDF | Área ativa |

As áreas são `atendimento`, `operacao` e `conhecimento`. Os idiomas são `pt-BR` e `en`. A origem considera o `utm_source` da página atual. A [lista permitida](../src/lib/metrics-schema.js) inclui `google`, `bing`, `linkedin`, `instagram`, `facebook`, `meta`, `youtube`, `newsletter` e `partner`. A ausência do parâmetro produz `untagged`. Valores desconhecidos, vazios ou repetidos produzem `other`. A atribuição não acompanha o visitante entre páginas.

## Preferência e limites

- A pessoa pode marcar e desmarcar a opção no rodapé. O navegador guarda somente o dia UTC de expiração na chave `aliacode:metrics:v1` do `localStorage`, por até 180 dias. Desmarcar remove a preferência e interrompe novos envios. A atividade anterior à autorização não entra em fila.
- Do Not Track e Global Privacy Control bloqueiam a coleta no cliente e na API. Sem acesso ao armazenamento, o cliente permanece desligado.
- A [função](../functions/api/metrics.js) aceita apenas JSON por `POST /api/metrics`, de mesma origem, sem parâmetros na URL, com `consent: true`, quatro dimensões válidas e até 256 bytes. O cliente omite cookies, o caminho e a consulta do referenciador. O código da aplicação não grava IP, identificadores, cabeçalhos, texto livre, volumes, minutos ou resultados do simulador. A configuração de logs da infraestrutura é independente.
- O D1 guarda somente totais por dia UTC, idioma, evento, cenário e origem. A expiração da autorização no navegador não remove os totais já agregados. A tabela mantém o histórico agregado sem expurgo automático. A janela de 28 dias do relatório limita a consulta, sem apagar o histórico.

## Ativação na Cloudflare

1. Separe as bases de preview e produção. Aplique [0001_site_metrics.sql](../migrations/0001_site_metrics.sql) no D1 do ambiente escolhido. A migração cria uma tabela e pode ser reaplicada.
2. No projeto Pages `aliacode`, associe o [binding D1](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases) `METRICS_DB` e defina a variável pública `PUBLIC_METRICS_ENABLED=true` no build e no runtime. Ela não contém senha. Restrinja a [invocação de Functions](https://developers.cloudflare.com/pages/functions/routing/#functions-invocation-routes) à rota da API.
3. A função limita as gravações a 600 por minuto em cada instância do Worker, sem distinguir visitantes. Esse contador reinicia com a instância. Para controlar volume global, acompanhe o D1 e configure regras de limite de tráfego na zona conforme a demanda. A validação de origem e a declaração de consentimento não autenticam clientes. Um cliente automatizado pode imitar eventos válidos.
4. Faça novo deploy no ambiente escolhido. Em preview, confirme que não há chamadas antes de aceitar. Aceite, mude de cenário, altere o simulador duas vezes na mesma área, desmarque e navegue novamente. Verifique uma única ocorrência de `estimate` para essa área e nenhum novo envio após desmarcar. Repita com os sinais de privacidade ligados.
5. Para desativar, remova a variável ou defina `false` e refaça o deploy. Sem a variável de runtime ou o binding, a função retorna 404 sem acessar o banco.

Os testes de contrato usam SQLite em memória na VPS ou no CI. Execute `npm run test:unit` com Node 22.12 ou posterior. A suíte verifica também a migração, o intervalo de 28 dias, a separação por área e o tratamento de divisores ausentes. A validação com o binding D1 real é uma etapa separada.

Para verificar o cliente, use uma build dedicada na VPS com `PUBLIC_METRICS_ENABLED=true` e execute `PUBLIC_METRICS_ENABLED=true npm run test:e2e -- tests/backend/metrics-client.spec.ts` no mesmo ambiente. O Playwright intercepta as chamadas da API para que o teste não altere contadores reais. A suíte cobre expiração, revogação em outra aba, sinais de privacidade, armazenamento bloqueado e indisponibilidade da rede.

## Leitura dos resultados

Consulte o D1 pelo painel autorizado. A consulta completa está em [engagement.sql](../scripts/engagement.sql). Para executá-la no painel, abra o console D1 da base do ambiente desejado. Cada linha mostra um idioma, uma origem e uma área. O denominador de páginas se repete entre áreas da mesma origem e não deve ser somado. A API pública só recebe eventos. Esta consulta compara interesse e uso do simulador nos últimos 28 dias UTC, incluindo hoje.

```sql
SELECT locale, source, scenario,
       SUM(CASE WHEN event = 'segment' THEN total ELSE 0 END) AS escolhas,
       SUM(CASE WHEN event = 'scenario' THEN total ELSE 0 END) AS exemplos,
       SUM(CASE WHEN event = 'estimate' THEN total ELSE 0 END) AS simulacoes
FROM site_metrics
WHERE day >= date('now', '-27 days')
  AND event IN ('segment', 'scenario', 'estimate')
GROUP BY locale, source, scenario
ORDER BY simulacoes DESC, escolhas DESC;
```

Para comparar chamadas por origem, use como referência as páginas com autorização no mesmo intervalo.

```sql
SELECT locale, source,
       SUM(CASE WHEN event = 'page' THEN total ELSE 0 END) AS paginas,
       SUM(CASE WHEN event = 'hero' THEN total ELSE 0 END) AS cliques_inicio,
       SUM(CASE WHEN event = 'closing' THEN total ELSE 0 END) AS cliques_final
FROM site_metrics
WHERE day >= date('now', '-27 days')
  AND event IN ('page', 'hero', 'closing')
GROUP BY locale, source
ORDER BY paginas DESC;
```

Os números refletem interações de quem aceitou a medição e podem sofrer perdas de rede. Não permitem deduzir visitantes únicos, a ordem das ações, receita ou economia efetiva de tempo.

## Painel privado de resultados

O [gerador do painel](../scripts/insights.mjs) transforma a consulta de 28 dias em um HTML que funciona sem rede. O arquivo mostra as sete ações por área, permite filtrar idioma e origem e pode ser impresso. Ele fica fora da pasta pública e não precisa de um servidor.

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

### Como usar os sinais

- Compare campanhas no mesmo período e idioma. Uma campanha com mais cliques em soluções e poucos testes de exceção pode justificar uma revisão do exemplo correspondente.
- Compare os ajustes da estimativa e os downloads por área. Se houver muita interação e poucos downloads, verifique o texto do botão, o conteúdo oferecido e o funcionamento em celulares.
- Para validar ganhos de tempo, use uma amostra de trabalho real antes e depois do piloto e acompanhe retrabalho e erros. Os valores privados digitados no simulador nunca entram no painel.
