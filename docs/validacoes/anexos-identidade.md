# Anexos e identidade no backoffice (feature 015)

Data: 2026-11-28. Pedido: BREP-05 (anexos no detalhe), BIDV-01 a BIDV-04 (revelação da identidade) e o proxy do
backoffice aceitando os envios. Contratos da API: `canal-denuncias-api/specs/013-report-attachments/contracts/anexos-api.md`
e `canal-denuncias-api/specs/014-identity-vault/contracts/identidade-api.md`.

## Decisão: proxy do backoffice para o envio de anexos

O AGENTS e a constituição (princípio II, revisão de nginx) pedem decisão registrada para mudança no nginx. O número no
registro de decisões da API (`canal-denuncias-api/docs/adr/README.md`) fica para quem mantém aquele repositório; o
registro do front é este arquivo (a regra do portal está em `docs/validacoes/anexos-proxy.md`, feature 014).

- **Só a rota de anexos de uma denúncia** (`location ~ ^/api/admin/v1/reports/[^/]+/attachments$`): é o caminho do envio
  (`POST`) e da lista (`GET`, sem corpo, que não muda com isso); o download (`.../attachments/:id/content`) e todas as
  outras rotas continuam com o limite padrão do nginx (1 MB).
- **`client_max_body_size 11m`**: 10 MiB (`MAX_ATTACHMENT_BYTES` padrão da API) mais a sobrecarga do multipart. Acima
  disso o próprio nginx responde 413; a tela já recusa antes do envio qualquer arquivo acima de 10 MB.
- **`proxy_request_buffering off`**: o corpo vai em fluxo para a API, sem ser gravado em disco no proxy.
- **`proxy_read_timeout 60s`**: espera da resposta (antivírus e cifra na API).
- **Garantias do proxy repetidas no bloco** (a location por expressão regular não herda o `proxy_pass`): IP real
  (`X-Forwarded-For` com o `$proxy_add_x_forwarded_for`, `X-Real-IP`), `X-Forwarded-Proto`, `Host` original com a porta
  (proteção da API por origem) e o `Date` da API. O `APP_API_UPSTREAM` precisa continuar sem caminho (só esquema, host e
  porta), porque o nginx não aceita URI no `proxy_pass` de uma location por expressão regular.
- **CSP e cabeçalhos de segurança sem mudança** (`connect-src 'self'`: o envio e o download vão pelo `/api`).
- **Proxy de desenvolvimento** (`docker/dev/proxy.backoffice.mjs`): o `http-proxy` do dev server repassa o corpo em
  fluxo e não limita o tamanho; ganhou `timeout` e `proxyTimeout` de 60 s, a mesma espera do nginx. Limite conhecido,
  igual ao achado da feature 014 no portal: com `Expect: 100-continue` (só o `curl` manda), o `proxyReq` não roda e o
  `X-Real-IP` não é trocado; navegadores não mandam esse cabeçalho, e o nginx de produção não tem o problema.

Teste: `scripts/backoffice-proxy.test.mjs` (no `test:scripts`) confere as três diretivas na location, as garantias
repetidas, a ausência das diretivas fora dela, a CSP sem `unsafe-*` e o tempo do proxy de desenvolvimento. O e2e do
simulador (`e2e/backoffice/attachments.spec.ts`) envia um PDF de 1,5 MB pela tela, pelo nginx de produção.

## Decisões de tela

- **Varredura**: a API só guarda arquivo limpo (`scanStatus` é sempre `CLEAN`; recusas ficam na trilha). A aba mostra
  um aviso fixo em vez de um "resultado da varredura" por arquivo (backlog ajustado).
- **Anexo da equipe sempre interno**: o envio pela aba não manda `messageId`. Ligar o arquivo a uma mensagem da equipe
  (que o deixaria visível ao denunciante) fica como pendência: exigiria escolher a mensagem, e ler a conversa marca as
  mensagens do denunciante como lidas, ou anexar no envio da mensagem.
- **Aba "Identidade" só com `identity.request`**: o DPO decide pela fila e nunca vê a identidade; para ele continua o
  aviso de identidade lacrada no relato.
- **Contagem pela hora da API**: o painel usa o cabeçalho `Date` da resposta (o nginx repassa o da API) para converter o
  `expiresAt` em prazo local.
- **Fila sem releitura depois da decisão**: cada leitura da fila grava `IDENTITY_REVEAL_REQUESTS_VIEWED`; o pedido
  decidido é atualizado com a resposta da API.

## e2e contra a API real (T028)

Dentro do teste da equipe (`e2e/backoffice-api/users.spec.ts`), sem entrada a mais da Administradora: ela cadastra um
DPO, que faz o primeiro acesso num terceiro contexto; uma denúncia com `identity` é enviada pela rota pública do portal;
a Gestora envia pela aba "Anexos" um PDF mínimo válido (uma página, montado no teste: a API reconstrói o PDF com o
`pdf-lib` e recusa com 415 o que não abre), confere o item e o baixa com o nome da lista, e pede a revelação; o DPO
abre a justificativa e aprova pela fila (diálogo com a janela); a Gestora mostra a identidade dentro da janela, que não
vai para o título e some ao trocar de aba. O DPO fica desativado no fim (também no `finally`). O 503
`IDENTITY_SERVICE_UNAVAILABLE` no envio (identity-worker da API de dev parado) faz o teste falhar, sem pular a revelação.

Execução de 2026-11-28 (`npm run e2e:api`, com a trava e o intervalo de 15 minutos): 8 passaram e 1 pulado (o primeiro
acesso de conta sem autenticador, porque a conta de teste já tem o segredo), teste da equipe em 1,1 min.
