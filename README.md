# AliaCode

Site institucional da AliaCode em [português](https://aliacode.com/) e [inglês](https://aliacode.com/en/). O projeto usa Astro com páginas estáticas e funções no Cloudflare Pages para solicitações de projeto e métricas históricas. O domínio canônico é `aliacode.com`. As rotas de erro também são localizadas.

## Experiência

A abertura usa um retrato criado com IA. Os caracteres acompanham as áreas claras da imagem, mudam lentamente e reagem ao mouse. Entre os logos das integrações e o manifesto, os caracteres passam de claros a escuros na transição entre os dois fundos. Eles também formam o nó do manifesto, as camadas do estúdio, os exemplos de aplicação, a digital de governança e a onda final.

As animações abaixo da abertura carregam na primeira rolagem ou após 1,9 segundo. A página pausa os ciclos fora da área visível e em abas ocultas. Com movimento reduzido, o retrato mantém os caracteres estáticos e as demais ilustrações usam sua versão vetorial. O conteúdo continua disponível sem JavaScript ou Canvas.

O cabeçalho translúcido mantém a marca à esquerda, a navegação no centro e o link de aplicações e a troca de idioma à direita. Em telas de até 860 px, o menu hambúrguer reúne os links e o atalho para as aplicações. O idioma continua visível no cabeçalho. O menu usa HTML nativo e funciona mesmo sem JavaScript.

O manifesto e a apresentação do estúdio explicam como a AliaCode escolhe a tecnologia para cada projeto. A página traz seis soluções, um fluxo de decisão, exemplos de voz, inspeção e logística, as etapas de desenvolvimento, integrações e critérios de governança. Os exemplos ilustram aplicações possíveis. O FAQ traz sete perguntas recolhidas, cada uma com um controle nativo que funciona por clique, toque ou teclado mesmo sem JavaScript. As animações respeitam a preferência por movimento reduzido.

A página serve localmente Inter, [Newsreader](https://fonts.google.com/specimen/Newsreader) e os símbolos do [Simple Icons](https://simpleicons.org/). As licenças acompanham os arquivos em `public/fonts/` e `public/integrations/`.

As versões compactas das fontes cobrem os dois idiomas. O navegador busca os arquivos originais se precisar de caracteres adicionais. Para atualizar as versões compactas, execute `python3 scripts/subset-fonts.py` na VPS com as versões de FontTools e Brotli indicadas no script. Atualize os nomes gerados em `Layout.astro`, `global.css` e `scripts/check-dist.mjs`. O build agrupa os oito símbolos de integração em um SVG e inclui no nome um hash do conteúdo para manter o cache válido.

A apresentação do estúdio, os exemplos e o encerramento usam ilustrações vetoriais. As fotografias de versões anteriores continuam disponíveis nas URLs originais. As fotografias de [White Malaki](https://unsplash.com/photos/a-black-and-white-photo-of-a-man-talking-on-a-cell-phone-TqwlcphpczM) e [Daniel Miksha](https://unsplash.com/photos/aerial-view-of-stacked-shipping-containers-at-a-port-37mW7MvAOvU) são servidas localmente sob a [licença Unsplash](https://unsplash.com/license). A avenida, o estúdio e o pátio são ilustrações fotográficas geradas por IA. O encerramento anterior usava a fotografia [São Paulo à noite, ISS006-E-44689](https://science.nasa.gov/earth/earth-observatory/sao-paulo-brazil-at-night-3427/) da NASA.

## Arquivos principais

| Conteúdo | Arquivos |
| --- | --- |
| Textos e metadados | [site.ts](src/content/site.ts), [narrative.ts](src/content/narrative.ts), [Layout.astro](src/layouts/Layout.astro) |
| Abertura e encerramento | [Hero.astro](src/components/Hero.astro), [Atmosphere.astro](src/components/Atmosphere.astro), [Signature.astro](src/components/Signature.astro) |
| Movimento e caracteres | [motion.ts](src/lib/motion.ts), [artwork.ts](src/lib/artwork.ts), [motion.css](src/styles/motion.css) |
| Cabeçalho e etapas de desenvolvimento | [Header.astro](src/components/Header.astro), [Workflow.astro](src/components/Workflow.astro) |
| Soluções ilustradas | [Capabilities.astro](src/components/Capabilities.astro) |
| Estúdio, engenharia e aplicações | [StudioArt.astro](src/components/StudioArt.astro), [Engineering.astro](src/components/Engineering.astro), [Applications.astro](src/components/Applications.astro) |
| Página, governança e FAQ | [Landing.astro](src/components/Landing.astro), [global.css](src/styles/global.css) |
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
SAMPLES=3 npm run --silent measure > antes.json
# Depois da alteração, repita a medição no mesmo ambiente.
BASELINE_FILE=antes.json SAMPLES=3 npm run --silent measure > depois.json
```

O script mede carregamentos com cache frio, deslocamento visual, bytes e tempo de resposta da foto de abertura. Compare versões sob as mesmas condições. Os resultados de um navegador de teste não substituem dados de visitantes. Para refazer as imagens sociais em `public/share/`, use `node scripts/covers.mjs` com `BASE_URL` apontando para o endereço de loopback do preview na VPS, confira as duas imagens e compile novamente.

## Publicação e reversão

O workflow [Cloud quality](.github/workflows/quality.yml) testa as branches `codex/**`, a `main` e pull requests. Quando um push em `main` passa na validação, o workflow chama o hook de publicação do projeto Pages. O segredo fica no GitHub. Confira o SHA do deploy ativo e repita os fluxos no domínio público. O workflow também aceita uma URL em `base_url` para uma execução manual sem publicação.

O build da Cloudflare usa `npm run build` e publica `dist/`. O Pages inclui a função em `functions/api/metrics.js`. Configure `METRICS_DB` em bancos D1 distintos para preview e produção. A função atende apenas versões antigas. A página atual não consulta preferências e não envia eventos de métricas. A função `functions/api/projetos.js` recebe dados apenas quando o visitante envia o formulário. Consulte o [guia de métricas históricas](docs/metricas.md) para analisar o período anterior.

Para reverter uma publicação problemática, restaure o último deploy de produção validado no Pages. Confira as duas páginas e os erros 404, preserve os bancos e corrija a origem do problema antes do próximo push em `main`.

## Páginas de serviço e descoberta

O projeto publica cinco pares de páginas de serviço e as duas versões da página inicial. Edite os exemplos, perguntas, títulos e descrições em [services.ts](src/content/services.ts). Os exemplos são ilustrativos. O componente [ServicePage](src/components/ServicePage.astro) gera o HTML completo, incluindo as etapas do piloto e o formulário. As duas rotas dinâmicas usam slugs localizados. O [sitemap](src/pages/sitemap.xml.ts), os links de idioma e os metadados usam os mesmos [pares de rotas](src/lib/service-routes.ts).

Antes de trocar um slug, preserve a URL anterior com redirecionamento permanente. Teste as URLs e os idiomas nas duas direções. O script de validação confere o HTML gerado e o grafo JSON-LD. O FAQ permanece legível sem JavaScript. O domínio canônico é sempre aliacode.com, inclusive nas versões para compartilhamento.

Para avaliar resultados, consulte o Search Console por país, idioma, página e consulta. Compare períodos equivalentes de 28 dias após a indexação. Separe buscas de marca das demais. Acompanhe o conjunto de URLs de cada tema para distinguir novas visitas de mudanças entre páginas. Avalie solicitações válidas por serviço separadamente dos cliques. As páginas não gravam eventos de navegação. Consulte o [guia do formulário](docs/projetos.md) para conferir a entrega das solicitações.
