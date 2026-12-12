# AliaCode

Site institucional da AliaCode em [português](https://aliacode.com/) e [inglês](https://aliacode.com/en/). O projeto usa Astro com páginas estáticas e uma única função de métricas no Cloudflare Pages. O domínio canônico é `aliacode.com`. As rotas de erro também são localizadas.

## Experiência

O conteúdo completo é legível em ordem, sem cliques. A abertura revela a avenida com cortes do logotipo e rastros de luz. Em telas com mouse, a iluminação da foto responde ao ponteiro se a preferência de movimento permitir. Os títulos são letreiros vetoriais em português e inglês com equivalentes em HTML.

As três gravuras das aplicações são curvas geradas no navegador. Entram uma vez ao chegar à tela. Com movimento reduzido, as peças já aparecem completas. Sem JavaScript, os textos, as fotos e a localização dos veículos continuam disponíveis.

Depois do pátio, as cenas de voz e previsão mostram uma remarcação de entrega e um intervalo de quatro dias sem estoque. São exemplos ilustrativos. A seção do estúdio apresenta o problema de classificação retomado no método. O FAQ tem sete respostas visíveis no HTML, inclusive com JavaScript desativado.

As fotografias de [White Malaki](https://unsplash.com/photos/a-black-and-white-photo-of-a-man-talking-on-a-cell-phone-TqwlcphpczM) e [Daniel Miksha](https://unsplash.com/photos/aerial-view-of-stacked-shipping-containers-at-a-port-37mW7MvAOvU) são servidas localmente sob a [licença Unsplash](https://unsplash.com/license). A avenida, o estúdio e o pátio são ilustrações fotográficas geradas por IA. O encerramento usa a fotografia [São Paulo à noite, ISS006-E-44689](https://science.nasa.gov/earth/earth-observatory/sao-paulo-brazil-at-night-3427/) da NASA.

O exemplo de logística usa a saída pré-calculada do EfficientDet Lite0 em uma imagem fixa de 1140 × 760. O array `fleet` em [Landing.astro](src/components/Landing.astro) contém posição e tamanho das caixas, em pixels da imagem original. A imagem e as quatro marcações são um conjunto. Ao trocar a imagem, calcule as marcações novamente na VPS. Nenhum modelo é enviado ao visitante.

## Arquivos principais

| Conteúdo | Arquivos |
| --- | --- |
| Textos e metadados | [site.ts](src/content/site.ts), [narrative.ts](src/content/narrative.ts), [Layout.astro](src/layouts/Layout.astro) |
| Abertura | [Hero.astro](src/components/Hero.astro), [Lettering.astro](src/components/Lettering.astro), [Avenue.astro](src/components/Avenue.astro) |
| Gravuras | [Engraving.astro](src/components/Engraving.astro), [engraving.ts](src/lib/engraving.ts), [Signal.astro](src/components/Signal.astro) |
| Narrativa e imagens | [Landing.astro](src/components/Landing.astro), [global.css](src/styles/global.css) |
| Voz, previsão, método e FAQ | [Operations.astro](src/components/Operations.astro), [Approach.astro](src/components/Approach.astro), [narrative.css](src/styles/narrative.css) |
| Publicação | [Cabeçalhos](public/_headers), [roteamento](public/_routes.json), [validações](scripts/check-dist.mjs) |

## Validação na nuvem

Execute os comandos na VPS ou no CI, com Node.js 22.12 ou superior e a versão do npm compatível com o lockfile. Não hospede o site, serviços de desenvolvimento ou builds no Mac.

```sh
export ASTRO_TELEMETRY_DISABLED=1 PUBLIC_METRICS_ENABLED=true
npm ci
npm run test:unit
npm run build
npm run check
npx playwright install --with-deps chromium
npm run test:e2e -- --workers=2
```

Sem `BASE_URL`, o Playwright inicia e encerra o preview estático. Ele cobre desktop e celular. Use a URL de um preview Pages para também validar as páginas de erro reais, os cabeçalhos e o roteamento. A suíte de privacidade intercepta requisições e comprova que o cliente continua sem enviar eventos, inclusive com a preferência antiga gravada.

```sh
export BASE_URL="https://<id-do-preview>.aliacode.pages.dev"
npx playwright install --with-deps firefox webkit
CROSS_BROWSER=true npm run test:e2e -- --workers=1
TYPOGRAPHY=1 npm run test:e2e -- tests/typography.spec.ts --project=desktop --workers=1
SAMPLES=3 npm run --silent measure > medidas.json
```

O script mede carregamentos com cache frio, deslocamento visual, bytes e tempo de resposta da foto de abertura. Compare versões sob as mesmas condições. Os resultados de um navegador de teste não substituem dados de visitantes. Para refazer as imagens sociais em `public/share/`, use `node scripts/covers.mjs` com `BASE_URL` apontando para o endereço de loopback do preview na VPS, confira as duas imagens e compile novamente.

## Publicação e reversão

O workflow [Cloud quality](.github/workflows/quality.yml) testa as branches `codex/**`, a `main` e pull requests. Quando um push em `main` passa na validação, o workflow chama o hook de publicação do projeto Pages. O segredo fica no GitHub. Confira o SHA do deploy ativo e repita os fluxos no domínio público. O workflow também aceita uma URL em `base_url` para uma execução manual sem publicação.

O build da Cloudflare usa `npm run build` e publica `dist/`. O Pages inclui a função em `functions/api/metrics.js`. Configure `METRICS_DB` em bancos D1 distintos para preview e produção. A função atende apenas versões antigas. A página atual não consulta preferências e não envia eventos. Consulte o [guia de métricas históricas](docs/metricas.md) para analisar o período anterior.

Para reverter uma publicação problemática, restaure o último deploy de produção validado no Pages. Confira as duas páginas e os erros 404, preserve os bancos e corrija a origem do problema antes do próximo push em `main`.
