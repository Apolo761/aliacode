# Solicitações de projeto

A home e as páginas de serviço em português e inglês usam o mesmo formulário. Nome, e-mail e resumo são obrigatórios. Empresa e telefone são opcionais. O site inclui idioma e serviço de origem. Não coleta dados de campanhas ou imagens. O formulário funciona sem JavaScript, por POST para `/api/projetos`. A confirmação indica que o pedido foi registrado no banco.

## Configuração

| Ambiente Pages | D1 em PROJECTS_DB | PROJECT_MAILER |
| --- | --- | --- |
| Preview | aliacode-projects-preview | Ausente para isolar testes |
| Produção | aliacode-projects-production | Serviço privado aliacode-project-mailer |

A migração [0001_project_requests.sql](../migrations/projetos/0001_project_requests.sql) pertence apenas aos dois bancos de solicitações. O banco de métricas é independente. Aplique a migração uma vez em cada banco novo. Ao reverter o Pages, mantenha os bancos e as solicitações existentes.

A [função](../functions/api/projetos.js) valida origem, tamanho, campos e sinais de automação. Um reenvio idêntico em uma hora não dispara outra mensagem. O registro no D1 antecede a notificação pelo [Worker privado](../mailer/worker.mjs). Esse Worker usa o domínio de envio projetos.aliacode.com e o destinatário fixo contato@aliacode.com. O campo Reply-To permite responder diretamente à pessoa interessada. Preserve o recebimento do domínio principal na Hostinger.

## Acompanhamento da caixa

No console D1 do banco de produção, monitore os totais por serviço e a fila de revisão. Os exemplos abaixo não exibem dados pessoais.

```sql
SELECT date(created_at) AS dia_utc, service, locale, notification_status, count(*) AS total
FROM project_requests WHERE created_at >= datetime('now', '-28 days')
GROUP BY 1, 2, 3, 4 ORDER BY 1 DESC;

SELECT id, created_at, service, notification_status
FROM project_requests
WHERE notification_status != 'accepted' AND created_at < datetime('now', '-5 minutes')
ORDER BY created_at;
```

- `accepted` indica que o serviço aceitou a mensagem. A entrega na caixa depende do servidor de destino.
- `failed` indica que o envio falhou. Confira o serviço, o domínio e o binding antes de tentar um contato manual.
- `pending` inclui notificações em andamento ou que precisam de revisão. O site tenta até 60 notificações por dia UTC. Os pedidos adicionais ficam salvos para consulta manual, sem reenvio automático.
- `unconfigured` é esperado em preview. Em produção, verifique o binding de serviço.

Use o identificador para localizar o pedido específico no ambiente restrito e responder. Restrinja o acesso à equipe responsável, revise periodicamente o que ainda precisa manter e evite copiar dados de solicitantes para logs, capturas ou testes. O site não apaga pedidos automaticamente.

## Testes em nuvem

Rode a suíte do repositório e `node --test mailer/worker.test.mjs` na VPS ou no CI. O navegador intercepta as requisições de teste. Em um preview Pages, valide também um envio sintético com e sem JavaScript e confirme somente no D1 de preview. O push de código do site não atualiza o Worker privado. Alterações nele exigem publicação à parte usando [a configuração do Worker](../mailer/wrangler.jsonc). Mantenha as rotas externas e as URLs de preview do Worker desabilitadas.
