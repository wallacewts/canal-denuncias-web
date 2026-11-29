# Research: Anexos e identidade do denunciante no backoffice

As rotas de anexos (feature 013 da API) já estão no cliente gerado commitado (`staff-attachments-controller-list`,
`-content`, `-upload`). As seis rotas de identidade (feature 014 da API) entram no cliente pelo commit do agente da
feature 013 do front ("ajustes"), que roda `api:sync` e `api:generate`; esta feature não roda o sync e só começa o
implement depois desse commit (confere com `git log -- projects/shared/src/lib/api/generated` e a presença de
`reveal-requests-controller-*`/`reveal-decisions-controller-*`). Nomes reais das habilidades no catálogo da API
(`src/modules/access-control/abilities.ts`): `identity.request` (Gestora e Analista; alcance da Analista: atribuídas) e
`identity.approve` (DPO). A leitura dos parâmetros (`GET /admin/v1/settings`) é permitida ao DPO (`SettingsPolicy.view`
= `settings.sla` ou `retention.manage`).

## R1. Entradas do cliente gerado

**Decisão**: duas entradas novas, carregadas só pelas rotas que as usam: `@canal/shared/api/admin/attachments`
(`projects/shared/src/api/admin-attachments.ts`, as três funções de anexos) e `@canal/shared/api/admin/identity`
(`admin-identity.ts`, as seis de revelação). Caminhos novos no `tsconfig.json` (edição pontual, relida antes).
**Motivo**: pedido da tarefa ("entradas próprias do cliente"); a fila do DPO não precisa das funções da tratativa, e o
detalhe carrega as duas entradas no próprio chunk, sem crescer o bundle inicial.
**Alternativas**: pôr tudo em `/admin/case` (recusado: a fila levaria a tratativa inteira para o chunk dela).

## R2. Tipos derivados

**Decisão**: `features/reports/attachments.types.ts` (`StaffAttachment`, `AttachmentUploader`, `AttachmentMimeType`) e
`features/identity/identity.types.ts` (`RevealRequestSummary`, `RevealRequestStatus`, `RevealRequestForDecision`,
`RevealQueuePage`, `RevealedIdentity`), todos com `ApiBody<F>`; nenhum tipo de resposta escrito à mão.

## R3. Serviços

**Decisão**: `AttachmentsApi` (`features/reports/attachments.api.ts`): `list(reportId)`, `download(reportId,
attachmentId)` → `Blob`, `upload(reportId, file)` (sem `messageId`, R6). `IdentityApi`
(`features/identity/identity.api.ts`): `requests(reportId)`, `request(reportId, justification)`, `identity(requestId)`,
`queue({ status, after })`, `approve(id)`, `reject(id)`. As leituras de lista e o pedido devolvem também o instante da
API (cabeçalho `Date` da resposta, `serverNow`) para a contagem (R9). `API_CALLER_HANDLES`: anexos — leitura e download
400/404/410, envio 400/404/409/410/413/415/422/429/503; identidade — pedidos 400/404/410, pedido 400/404/409/410,
identidade 403/404/410/503, fila 400, decisões 403/404/409/410. 401, 5xx sem tratamento próprio e rede seguem o
`errorInterceptor`.
**Motivo**: o envio tem mensagem própria para 413, 415, 422 e os dois 503 com código (contrato); o 503 sem código também
fica com a tela (mensagem padrão escrita pela tela, sem duplicar o aviso do interceptor).

## R4. Aba "Anexos" (`AttachmentsPanel`)

**Decisão**: aba logo depois de "Mensagens" (Relato, Mensagens, Anexos, Notas internas, Linha do tempo, Identidade,
Conflitos de interesse); busca só na primeira vez que a aba aparece (`ATTACHMENTS_VIEWED` na trilha). Lista
(`<ul>` com rótulo) em cartões com borda `--canal-border`: nome (quebra com `overflow-wrap: anywhere`), "Tipo · tamanho",
"Enviado por {Denunciante | nome} em {staffDateTime}" e "Veio com uma mensagem" quando `messageId` não é nulo, e o botão
"Baixar" com nome acessível "Baixar {nome}". Aviso fixo: "Só ficam guardados os arquivos aprovados pelo antivírus. Os
recusados não entram na lista." Rótulos de tipo em `Record<AttachmentMimeType, string>` exaustivo (texto genérico para
tipo novo); tamanho em `Intl.NumberFormat('pt-BR')` com base 1024 ("820 bytes", "12,5 KB", "2,4 MB").
**Alternativas**: bloco no "Relato" (recusado: buscaria a lista ao abrir o detalhe, gerando trilha sem a pessoa pedir).

## R5. Download

**Decisão**: `AttachmentsApi.download` usa a função gerada (`responseType: 'blob'`); a tela entrega o `Blob` com
`downloadFile(nome, blob)` de `@canal/shared/files` (generalização de `downloadTextFile`: âncora com `download` e URL
liberada um instante depois; sem sink de Trusted Types). O nome salvo é o `name` da lista (a API já o higieniza),
sem ler o `Content-Disposition`. Um download por vez por anexo; o botão fica ocupado. Erros: 404 → "Não foi possível
baixar este anexo. A lista foi atualizada." e a lista é relida (se a denúncia saiu do escopo, a releitura dá `gone`); 410
→ `gone`; 5xx (inclusive a falha de integridade) → mensagem padrão do `errorInterceptor`, nada salvo. O corpo de erro do
download é `Blob` e não é lido (o status basta).
**Coordenação**: se o agente do portal já tiver criado um utilitário equivalente na lib, ele é reutilizado no lugar de
`downloadFile`.
**Alternativas**: link direto para a rota da API (recusado: sem controle de erro e abriria arquivo do navegador);
`window.open` de `blob:` (recusado: abriria o conteúdo; a tarefa pede só download).

## R6. Envio da equipe

**Decisão**: botão "Enviar arquivo" que abre o seletor (`<input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt,…">`
escondido, acionado pelo botão), só com `reports.treat` e `closedAt` nulo. Validação antes do envio
(`validateStaffFile`): extensão e tipo do navegador entre PDF/PNG/JPEG/TXT, tamanho > 0 e ≤ 10 MiB (o padrão da API,
`ATTACHMENT_MAX_BYTES`). Durante o envio, "Enviando e verificando {nome}…" (`role="status"`), botão ocupado. Aceito: o
anexo entra no fim da lista e "Arquivo {nome} enviado." é anunciado. Anexo sempre interno (sem `messageId`), com o aviso
"O arquivo fica só para a equipe; o denunciante não o vê.".
**Mensagens** (`classifyUploadError`, `features/reports/attachment-messages.ts`):

| Recusa                            | Mensagem                                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| 415 `ATTACHMENT_TYPE_NOT_ALLOWED` | O arquivo não é um PDF, PNG, JPEG ou texto aceito. PDF protegido por senha também é recusado. |
| 422 `ATTACHMENT_INFECTED`         | O antivírus encontrou uma ameaça neste arquivo. Ele não foi guardado.                         |
| 413 `ATTACHMENT_TOO_LARGE`        | O arquivo passa do limite de {maxBytes legível}. Envie um arquivo menor.                      |
| 409 `ATTACHMENT_LIMIT_REACHED`    | Esta denúncia já tem o máximo de {max} anexos da equipe.                                      |
| 400 `ATTACHMENT_EMPTY`            | O arquivo está vazio. Escolha outro arquivo.                                                  |
| 400 (outro)                       | O arquivo não foi aceito. Escolha o arquivo de novo e tente outra vez.                        |
| 409 `REPORT_CLOSED`               | A denúncia foi encerrada e não aceita novos arquivos. A tela foi atualizada. (+ `refresh`)    |
| 503 `ANTIVIRUS_UNAVAILABLE`       | A verificação de antivírus está indisponível. Tente de novo em alguns minutos.                |
| 503 `ATTACHMENTS_BUSY` e 429      | Há muitos arquivos sendo verificados agora. Tente de novo em alguns instantes.                |
| 503 sem código e outros 5xx       | Não foi possível enviar o arquivo agora. Tente de novo em alguns minutos.                     |
| 404 / 410                         | `gone` (mensagens da feature 007)                                                             |

**Motivo**: a ligação a uma mensagem (anexo visível ao denunciante) não está no backlog e exigiria ler a conversa (marca
as mensagens do denunciante como lidas) ou mudar o envio da mensagem; fica como pendência.

## R7. Aba "Identidade" (`IdentityPanel`)

**Decisão**: aba "Identidade" só com `hasIdentity` e `identity.request`, depois de "Linha do tempo" e antes de
"Conflitos de interesse"; os índices das abas condicionais são calculados (`identityTab`, `conflictsTab`). Os pedidos da
denúncia são buscados na primeira vez que a aba aparece e depois de cada escrita/recusa que muda o status. Estados de
tela, derivados só da lista da API e do relógio da API:

- **pendente** (algum `PENDING`): "Aguardando a decisão do DPO." (com "Você pediu em …" quando `requestedByMe`, ou "Outra
  pessoa da equipe pediu em …"); sem formulário;
- **aprovado em vigor** (o mais recente `requestedByMe` com `APPROVED` e `expiresAt` no futuro pela hora da API):
  "Mostrar identidade", aviso "Cada vez que você mostra a identidade, a consulta fica registrada na trilha de
  auditoria." e o tempo restante;
- **livre**: formulário "Justificativa" (50 a 2.000, não só espaços, contador "N de 2.000 caracteres (mínimo 50)") com
  o aviso "O pedido e cada visualização ficam registrados na trilha de auditoria. O DPO decide se aprova; se aprovar,
  só você poderá ver a identidade, por tempo limitado." e "Enviar pedido".
  Abaixo, "Pedidos desta denúncia": lista com status ("Pendente", "Aprovado", "Rejeitado", "Expirado", `Record`
  exaustivo), "Seu pedido"/"Pedido de outra pessoa", criado em, decidido em, janela até.
  **Recusas**: 409 `REVEAL_REQUEST_PENDING` → "Já existe um pedido pendente para esta denúncia." + releitura; 409
  `REPORT_WITHOUT_IDENTITY` → "Esta denúncia não tem identificação."; 400 → "A justificativa não foi aceita. Revise o texto
  e tente de novo." (texto mantido); 404/410 da denúncia → `gone`.

## R8. Mostrar a identidade

**Decisão**: a identidade vive só num sinal do `IdentityPanel` (nunca em serviço, estado de rota, anúncio ou título). É
buscada no clique; a resposta mostra "Nome", "Cargo" e "Contato" (os dois últimos só se vierem) numa `<dl>` com borda
`--canal-warning-*` e a contagem. Some (sinal zerado) quando: a contagem chega a zero (anúncio "A janela de
visualização terminou. A identidade foi retirada da tela." e releitura dos pedidos); a aba deixa de estar visível
(`active` falso); o componente é destruído (saída da rota, encerramento da sessão, `gone`). Recusas: 403 `REVEAL_EXPIRED`
→ "A janela de visualização terminou." + releitura; 403 `REVEAL_NOT_APPROVED` → "Este pedido não está aprovado." +
releitura; 404 → "Pedido não encontrado." + releitura; 503 → "O serviço de identidade está indisponível. Tente de novo
em alguns minutos."; 410 → `gone`. Duplo clique: uma busca.
**Alternativas**: guardar a identidade entre aberturas da aba (recusado: BIDV-04 manda sumir ao sair da aba).

## R9. Contagem regressiva com a hora da API

**Decisão**: cada resposta que traz um fim de janela (lista dos pedidos, identidade) leva o instante da API (`Date`
da resposta; sem ele, o relógio local). O painel calcula `deadlineLocal = Date.now() + (expiresAt - serverNow)` e um
`setInterval` de 1 s atualiza o tempo restante ("29 min 41 s"), com `role="timer"` e `aria-live="off"`; anúncios só no
fim. O intervalo é limpo no fim, ao sair da aba e na destruição.
**Motivo**: FR-013 e o caso de borda do relógio errado; o `StaffSession` já usa o mesmo cabeçalho para a sessão, e o nginx
repassa o `Date` da API. O simulador manda o `Date` do relógio simulado.

## R10. Fila do DPO (`RevealQueuePage`)

**Decisão**: rota `identidade/pedidos`, título "Pedidos de identidade | Backoffice", `data: { nav: 'Pedidos de
identidade', ability: 'identity.approve' }`, `permissionGuard`, `loadComponent`. Filtro "Status" (`<select>` nativo como
os outros filtros: Todos, Pendentes, Aprovados, Rejeitados, Expirados) na query string `status` (só os quatro códigos;
outro valor é ignorado), sem botão "Aplicar" (troca recarrega). Lista com `limit=20` e "Carregar mais" pelo
`nextCursor` (só em memória; cursor recusado recomeça do início com aviso). Cada pedido é um cartão: protocolo (texto,
não link), categoria, "Pedido por {nome} em {data}", status; botão "Ver justificativa" (`aria-expanded`) mostra a
justificativa (`pre-wrap`; nula → "A justificativa não está mais disponível (denúncia expurgada)."), decisão ("Decidido
por {nome} em {data}"), janela ("Janela até {data}") e o link "Abrir denúncia" (`/denuncias/:id`, id interno, como a
caixa). Botões "Aprovar" e "Rejeitar" só com `canDecide`.
**Motivo**: não há rota de detalhe do pedido; a justificativa já vem em cada item (contrato §4, §7). "Expandir" evita
mostrar todas as justificativas de uma vez (menos exposição na tela), sem nova leitura.

## R11. Decisão

**Decisão**: "Aprovar" abre `ApproveRevealDialog` (`alertdialog`), que lê os parâmetros ao abrir (`IdentityApi.windowMinutes()`, função
gerada de `/admin/settings`, chave `identityReveal.windowMinutes`, com 403 e 5xx em `API_CALLER_HANDLES`: a falha não
mostra aviso, só o texto sem número): "A pessoa que pediu poderá ver a identidade por {N} minutos a partir da
aprovação. A aprovação fica registrada na trilha de auditoria." (sem a leitura: "…pelo tempo do parâmetro \"Janela de
revelação de identidade\" das configurações…"). "Rejeitar" abre a confirmação simples ("A pessoa que pediu será avisada
pelo status do pedido e poderá fazer um novo pedido."). Aceito: o item recebe `status`, `decidedAt`, `expiresAt` da
resposta, `canDecide: false` e `decidedBy` = a pessoa logada (sem reler a fila: a leitura grava
`IDENTITY_REVEAL_REQUESTS_VIEWED`); anúncio "Pedido aprovado." / "Pedido rejeitado.". 409 `REVEAL_ALREADY_DECIDED` →
"Este pedido já foi decidido. A lista foi atualizada." e releitura; 403 → "Você não pode decidir este pedido." e
`canDecide: false` no item; 404 → "Pedido não encontrado ou sem acesso. A lista foi atualizada." e releitura; 410 →
"A denúncia deste pedido foi expurgada. A lista foi atualizada." e releitura. Mensagens no `role="alert"` da fila.
**Alternativas**: decidir sem confirmação (recusado: BIDV-03 pede confirmação na aprovação; a rejeição é irreversível).

## R12. Proxy do backoffice

**Decisão**: no `docker/nginx/backoffice.conf.template`, uma `location ~ ^/api/admin/v1/reports/[^/]+/attachments$`
aninhada em `location /api/`, com o mesmo `proxy_pass` e cabeçalhos (repetidos, porque `proxy_pass` não é herdado) e
`client_max_body_size 11m; proxy_request_buffering off; proxy_read_timeout 60s;`. As demais rotas ficam com o padrão
(1 MB). No `docker/dev/proxy.backoffice.mjs`, `timeout`/`proxyTimeout` de 60 s (o proxy do dev server repassa o corpo
em fluxo, sem limite de tamanho; conferido por teste). CSP e cabeçalhos de segurança sem mudança. Teste estático
`scripts/proxy-config.test.mjs` (no `test:scripts`): a location existe com as três diretivas, o `client_max_body_size`
não aparece fora dela, o portal não muda, a CSP é a mesma. Decisão registrada em `docs/validacoes/anexos-identidade.md`
(nova) e citada no README.
**Coordenação**: o nginx do portal é da outra feature (anexos do denunciante); este arquivo não é tocado aqui.
**Alternativas**: limite no `server` inteiro (recusado: amplia a superfície de corpo grande para toda a API).

## R13. Simulador

**Decisão**: dois módulos novos, ligados pelo começo de `handleCase` em `case.mjs` (sem mexer no `server.mjs`, que outros
agentes estão mudando): `tools/mock-api/staff-attachments.mjs` (lista, download e envio multipart lido em `Buffer`,
tipo detectado pelo conteúdo como a API: `%PDF`, assinatura PNG, `FFD8FF`, texto UTF-8; anexos semeados nas denúncias 1,
2 e 3 com nomes `SIMULADA`) e `tools/mock-api/identity.mjs` (pedidos por denúncia, fila com cursor, decisões com quatro
olhos, identidade só de quem pediu e dentro da janela pelo relógio simulado, `Date` do relógio simulado). Denúncias com
identificação: 3 (sem pedidos, para o fluxo da Gestora), 6 (pedido pendente de "Analista Ocupada", para o DPO decidir) e
10 (pedido da Gestora aprovado em vigor e um rejeitado antigo). Cenários: `attachments: empty | error`,
`attachmentUpload: infected | type | too-large | limit | empty | closed | antivirus-down | busy | unavailable`,
`revealQueue: many | error`, `revealWindowSeconds: <n>` (janela curta da aprovação e do pedido semeado, para o e2e do fim
da janela), `identityService: unavailable`. Contrato em `tools/mock-api/attachments-identity-contract.test.mjs` contra
`openapi/admin.json` (`schema.mjs`), e testes de comportamento em `staff-attachments.test.mjs` e `identity.test.mjs`.

## R14. e2e

**Decisão**: simulador — `e2e/backoffice/attachments.spec.ts` (lista, download com o nome, envio aceito de um PDF de
1,5 MB pelo nginx, validação local, recusas, DPO sem envio, encerrada, axe claro/escuro e 320 px) e
`e2e/backoffice/identity.spec.ts` (Gestora pede, vê pendente; DPO pela fila aprova com a janela no diálogo e rejeita; a
Gestora mostra a identidade, troca de aba e ela some; janela curta some sozinha; privacidade com `trackSensitive` do nome
revelado e da justificativa; menu e rota negada para a Gestora; axe). API real — no `users.spec.ts`, depois do conflito:
a Administradora cadastra um DPO (mesma entrada), o DPO faz o primeiro acesso num terceiro contexto; uma denúncia com
`identity` é enviada pela rota pública do portal; a Gestora envia um PDF pela aba "Anexos", o baixa e pede a revelação;
o DPO aprova pela fila; a Gestora mostra a identidade e a vê sumir ao trocar de aba. O DPO é desativado no fim (também no
`finally`). Rodado uma vez no fim, com a trava e a espera de 15 minutos.

## R15. Design system

**Decisão**: dois padrões novos em `docs/design-system/components/`: `Attachments` (lista de anexos, envio e aviso do
antivírus) e `IdentityReveal` (formulário de pedido, status, identidade com contagem e a fila com decisão), com README e
preview no formato dos outros; a lista do README do design system ganha os dois (edição pontual).
