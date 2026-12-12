# AliaCode

Site institucional da AliaCode em [português](https://aliacode.com/) e [inglês](https://aliacode.com/en/). O projeto usa Astro com páginas estáticas e uma única função de métricas no Cloudflare Pages. O domínio canônico é `aliacode.com`. As rotas de erro também são localizadas.

## Experiência

A seção de aplicações recebe um desafio em português ou inglês. Um classificador local compara o texto com exemplos dos sete tipos de projeto e pede esclarecimento em caso de dúvida. O resultado é um escopo inicial baseado em modelos editoriais, com o problema informado, os sistemas reconhecidos, um piloto e um critério de avaliação. Não há envio do texto a uma API de IA nem integração com dados do visitante.

O PDF gerado no navegador inclui a descrição privada e os sistemas que a pessoa editou. O [link de exemplo](https://aliacode.com/?ai=sales#projeto) preserva somente a categoria e o idioma. Os sete exemplos também estão disponíveis sem JavaScript. A página mantém razão social e CNPJ no rodapé, sem formulário comercial, e-mail ou WhatsApp.

O [laboratório](https://aliacode.com/#laboratorio) executa o [detector de objetos do MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/object_detector/web_js) no dispositivo. Aceita JPEG, PNG ou WebP de até 8 MB e 26 megapixels. O navegador precisa de WebAssembly e WebGL para executar o detector. A imagem é reduzida a até 1280 px no lado maior. O modelo retorna até 30 objetos com escore mínimo de 0,45. Só carros, caminhões, motos e ônibus recebem marcações. A contagem é uma demonstração e pode falhar com veículos pequenos ou sobrepostos.

O build verifica o SHA-256 do [EfficientDet Lite0](https://huggingface.co/litert-community/MediaPipe-ObjectDetector-EfficientDet-Lite0) e publica o modelo junto ao motor WebAssembly na própria origem. Os termos estão em [Apache 2.0](public/ai/Apache-2.0.txt). Só uma das variantes do motor é requisitada e apenas após iniciar a análise. Ao atualizar MediaPipe ou os pesos, versionar também o caminho em `scripts/vision-assets.mjs`, `vision.ts`, nos cabeçalhos e nos testes.

A avenida, o estúdio e o pátio de exemplo são ilustrações fotográficas geradas por IA. O encerramento usa a fotografia [São Paulo à noite, ISS006-E-44689](https://science.nasa.gov/earth/earth-observatory/sao-paulo-brazil-at-night-3427/), cedida pelo Earth Sciences and Image Analysis Laboratory, NASA Johnson Space Center. As imagens são exibidas em preto e branco via CSS. A abertura usa AVIF ou WebP com recorte próprio para celulares e animação breve, desativada com a opção de movimento reduzido. A família Inter e sua licença são servidas pelo site em `public/fonts/`.

## Onde editar

| Conteúdo | Arquivos |
| --- | --- |
| Textos, FAQs e identificação | [site.ts](src/content/site.ts) |
| Escopos e classificação | [projects.ts](src/content/projects.ts), [intent.ts](src/lib/intent.ts) |
| Interface e navegação | [Landing.astro](src/components/Landing.astro), [Header.astro](src/components/Header.astro), [experience.ts](src/lib/experience.ts) |
| Estilos responsivos | [global.css](src/styles/global.css), [project.css](src/styles/project.css), [lab.css](src/styles/lab.css) |
| PDF e análise de imagens | [brief.ts](src/lib/brief.ts), [Vision.astro](src/components/Vision.astro), [vision.ts](src/lib/vision.ts) |
| Metadados e políticas de resposta | [Layout.astro](src/layouts/Layout.astro), [_headers](public/_headers), [_routes.json](public/_routes.json) |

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

Sem `BASE_URL`, o Playwright inicia e encerra o preview estático. Ele cobre desktop e celular. Use a URL de um preview Pages para também validar as páginas de erro reais, os cabeçalhos e o roteamento. O teste de consentimento intercepta as gravações. Para verificar a função e o D1 juntos, siga o [roteiro de métricas](docs/metricas.md) em preview.

```sh
export BASE_URL="https://<id-do-preview>.aliacode.pages.dev"
npx playwright install --with-deps firefox webkit
CROSS_BROWSER=true npm run test:e2e -- --workers=1
TYPOGRAPHY=1 npm run test:e2e -- tests/typography.spec.ts --project=desktop --workers=1
SAMPLES=3 npm run --silent measure > medidas.json
```

O laboratório mede carregamentos com cache frio, deslocamento visual, bytes e interação. Compare versões sob as mesmas condições. Os resultados de um navegador de teste não substituem dados de visitantes. Para refazer as imagens sociais em `public/share/`, use `node scripts/covers.mjs` com `BASE_URL` apontando para o endereço de loopback do preview na VPS, confira as duas imagens e compile novamente.

## Publicação e reversão

O workflow [Cloud quality](.github/workflows/quality.yml) testa as branches `codex/**`, a `main` e pull requests. Quando um push em `main` passa na validação, o workflow chama o hook de publicação do projeto Pages. O segredo fica no GitHub. Confira o SHA do deploy ativo e repita os fluxos no domínio público. O workflow também aceita uma URL em `base_url` para uma execução manual sem publicação.

O build da Cloudflare usa `npm run build` e publica `dist/`. O Pages inclui a função em `functions/api/metrics.js`. Configure `METRICS_DB` em bancos D1 distintos para preview e produção. A variável `PUBLIC_METRICS_ENABLED=true` disponibiliza a opção no rodapé. A medição só começa após a pessoa aceitar. Os eventos, limites, consulta de 28 dias e desativação estão no [guia de métricas](docs/metricas.md).

Para reverter uma publicação problemática, restaure o último deploy de produção validado no Pages. Confira as duas páginas e os erros 404, preserve os bancos e corrija a origem do problema antes do próximo push em `main`.
