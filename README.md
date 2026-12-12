# AliaCode

Site institucional da AliaCode em [português](https://aliacode.com/) e [inglês](https://aliacode.com/en/). O projeto usa Astro com páginas estáticas e uma única função de métricas no Cloudflare Pages. O domínio canônico é `aliacode.com`. As rotas de erro também são localizadas.

## Experiência

- A escolha entre Atendimento, Operação e Conhecimento muda o texto de abertura, o exemplo e as premissas do simulador. Um link como [conferência de notas](https://aliacode.com/?area=operacao#caso-operacao) também abre o exemplo correto sem JavaScript.
- Cada área tem uma situação comum e uma exceção. Os exemplos são ilustrativos. Nenhuma solicitação é enviada a um modelo de IA ou a sistemas externos.
- O simulador compara o tempo mensal antes e depois de uma redução hipotética. Cada área mantém seus próprios valores durante a página atual. O link compartilhado leva apenas ao exemplo. O PDF inclui os números escolhidos e é gerado no navegador.
- A abertura usa a marca em SVG, uma fotografia responsiva e animações breves em CSS. O texto e os links permanecem disponíveis durante o movimento. A preferência por movimento reduzido mantém a cena estática.
- A família Inter é servida pelo site com licença em `public/fonts/`. O arquivo v3 contém o subconjunto latino com os pesos de 400 a 650 e tamanho óptico de 16 pontos. O navegador escolhe entre AVIF e WebP e faz uma única solicitação de foto na abertura.
- Em Integrações, o visitante pode acompanhar quatro etapas do pedido fictício 1048. A seção funciona sem JavaScript. As duas imagens são ilustrações geradas por IA e não representam clientes, funcionários nem instalações da empresa.
- A página não contém formulário comercial, e-mail ou WhatsApp. A razão social e o CNPJ estão no rodapé.

## Onde editar

| Conteúdo | Arquivos |
| --- | --- |
| Títulos, soluções, processo, FAQ e dados da empresa | [site.ts](src/content/site.ts) |
| Exemplos, simulador e textos do PDF | [workflows.ts](src/content/workflows.ts) |
| Composição e navegação | [Landing.astro](src/components/Landing.astro), [Header.astro](src/components/Header.astro), [experience.ts](src/lib/experience.ts) |
| Aparência e comportamento responsivo | [global.css](src/styles/global.css), [workflow.css](src/styles/workflow.css) |
| Cálculo e limites | [estimator.ts](src/lib/estimator.ts) |
| PDF, abertura e integrações | [brief.ts](src/lib/brief.ts), [Avenue.astro](src/components/Avenue.astro), [Integrations.astro](src/components/Integrations.astro) |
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
