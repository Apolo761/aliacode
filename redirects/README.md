# Redirecionamento de www

O Worker de ativos estáticos `aliacode-www-redirect` atende somente `www.aliacode.com/*`. Não há script de aplicação, domínio personalizado, endereço workers.dev ou URL de preview. O projeto Pages continua servindo a origem. Não copie este `_redirects` para a pasta pública do site, pois isso redirecionaria o próprio domínio de destino.

A regra permanente conserva o caminho e os parâmetros. O destino começa sempre por `https://aliacode.com/`, inclusive quando o caminho contém duas barras. As duas rotas de API têm regras exatas que reescrevem as chamadas para um arquivo ausente e retornam 404, sem redirecionar nem reenviar dados do visitante. A regra genérica de `/api/*` sozinha não obteve a mesma prioridade em produção e no emulador. Ao adicionar um endpoint, inclua a exceção exata antes dos curingas e teste os dois ambientes. Formulários e integrações devem fazer POST direto em `https://aliacode.com/api/projetos`.

## Verificação

Na VPS, em um ambiente isolado com Node 22 e Wrangler 4.176.0, abra a pasta `redirects/`. Inicie `wrangler dev --local --ip 127.0.0.1 --port 8787` e, em outro terminal da VPS, execute `node --test redirects.test.mjs`. Encerre o processo ao concluir. Os testes não seguem redirecionamentos nem enviam dados para a origem pública.

Antes de publicar, confirme que não há outras rotas que atendam o mesmo host. Confira a versão de ativos estáticos, o escopo da rota e a ausência de script. Depois da publicação, teste a URL inicial, a versão em inglês e os parâmetros de consulta em www e na origem canônica. O domínio principal deve abrir sem redirecionar para www.

## Reversão

Em Cloudflare, abra a zona `aliacode.com` e as rotas de Workers. Confira se a rota exata `www.aliacode.com/*` ainda aponta para `aliacode-www-redirect`. Remova somente essa associação. Mantenha o registro DNS e o domínio do Pages. Verifique com um cliente sem cache se www voltou a servir a página anterior e se o domínio principal continua respondendo normalmente. Redirecionamentos 301 podem continuar no cache de navegadores.
