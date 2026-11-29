# Research: Anexos e identificação opcional no portal

Fontes: contratos da API (`canal-denuncias-api/specs/013-report-attachments/contracts/anexos-api.md` e
`specs/014-identity-vault/contracts/identidade-api.md`), spec e research da feature 013 da API (R11, R12, "Wizard",
"Limite do corpo no proxy"), D94 a D99 do registro de decisões da API, `openapi/public.json` do front e o código atual do
portal (`features/new-report`, `features/tracking`, `credentials.interceptor.ts`).

## R1. Quando e onde os anexos do wizard são enviados

**Decision**: depois do 201 do envio, a revisão entrega os arquivos ao `AttachmentUploads` (serviço com escopo da
rota-pai `/nova-denuncia`) e navega para a tela do protocolo, que mostra o protocolo e a chave imediatamente e o
andamento de cada anexo abaixo. O serviço envia um arquivo por vez. "Concluir" e sair com anexos ainda em envio pedem
confirmação (os restantes são cancelados). Inatividade de 30 minutos apaga também o andamento.

**Rationale**: o protocolo e a chave são a única coisa que não pode se perder; se o envio dos anexos travar, a pessoa
ainda os vê. O backlog pede o andamento e a orientação na tela do protocolo. Um por vez porque a API processa no máximo 4
por instância (D94) e o limite de frequência é 10 a cada 15 minutos por denúncia (D97).

**Alternatives considered**: enviar na revisão antes de navegar (a chave ficaria escondida durante o envio); enviar em
paralelo (503 `ATTACHMENTS_BUSY` e nenhum ganho real).

## R2. Credencial do wizard

**Aprovado pelo usuário em 29/11/2026** (exceção escrita no AGENTS à regra "token só na `ReporterSession`").

**Decision**: o serviço abre o acesso com `trackingSessionsControllerOpen` (protocolo e chave do comprovante), guarda a
credencial só no próprio serviço (memória da rota-pai) e a manda em cada envio por um token de contexto HTTP novo da
lib, `REPORTER_BEARER` (`@canal/shared/http`): o `credentialsInterceptor` usa a credencial do contexto, quando houver,
no lugar da `ReporterSession`, só nas rotas de `bearerFor`. Todos os status de erro dos envios e do encerramento vão em
`API_CALLER_HANDLES`, então 401 não aciona o `ReporterAccess` (não leva à consulta). No fim (ou ao destruir o fluxo), o
serviço chama `trackingSessionsControllerClose` com a mesma credencial, sem esperar nem mostrar erro, e a apaga.

**Rationale**: a `ReporterSession` guarda uma credencial só, a do acompanhamento; usá-la no wizard trocaria a de um
acompanhamento aberto na mesma aba (os anexos iriam para outra denúncia) e o 401 levaria a pessoa para a consulta,
perdendo o comprovante. O token de contexto deixa a credencial do wizard isolada, sem mudar a política (`bearerFor`) nem
o encerramento do acompanhamento. Continua só em memória (princípio I); o AGENTS ganha a exceção escrita. Encerrar no fim
evita deixar uma credencial válida por 15 minutos sem uso.

**Alternatives considered**: cabeçalho `Authorization` explícito (o interceptor o sobrescreveria com a credencial do
acompanhamento); encerrar o acompanhamento aberto antes (mudaria a tela de outra rota e o leva à consulta).

## R3. Cliente gerado

**Decision**: entrada nova `@canal/shared/api/public/attachments` com `reporterAttachmentsControllerUpload`, `List` e
`Content` (gerados no commit 41d9e78), importada só pelos chunks do wizard e do acompanhamento; tipos derivados
(`ApiBody`) e validador `toPublicAttachment(s)` com as chaves exatas, como `tracking.model.ts`. O `identity` do envio vem
do tipo gerado `ReportsPublicControllerSubmit$Params['body']` (commit do agente dos ajustes; esta feature não roda
`api:sync`).

**Rationale**: AGENTS (entradas por área para não irem ao bundle inicial) e princípio V.

**Progresso**: a função gerada filtra só a resposta final (`HttpResponse`), sem eventos de progresso; o andamento é por
situação (aguardando, enviando, enviado, recusado) com `mat-progress-bar` indeterminado no arquivo em envio. Porcentagem
exigiria uma requisição escrita à mão.

## R4. Validação no navegador

**Decision**: `checkAttachmentFile(file)` aceita por extensão (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.txt`) ou pelo
`file.type` (`application/pdf`, `image/png`, `image/jpeg`, `text/plain`), recusa 0 byte e acima de 10.485.760 bytes
(10 MiB, `MAX_ATTACHMENT_BYTES` padrão da API); o `<input type="file" multiple>` tem `accept` com as extensões e os
tipos. Quantidade: 5 por envio no wizard e no acompanhamento (padrão de `attachments.reporterMaxFiles`); a API é a fonte
da verdade do total (409 `ATTACHMENT_LIMIT_REACHED` com `details.max`).

**Rationale**: a API decide pelo conteúdo e ignora nome e tipo informado; o navegador só evita esperar um envio que
será recusado. A rota pública não expõe o parâmetro de quantidade.

## R5. Textos das recusas

**Decision**: `classifyUploadError(error)` devolve um motivo; `uploadFailureText(reason, details)` o texto:

| Status / código                       | Motivo         | Texto                                                                                  |
| ------------------------------------- | -------------- | -------------------------------------------------------------------------------------- |
| 415 `ATTACHMENT_TYPE_NOT_ALLOWED`     | `type`         | O conteúdo do arquivo não é PDF, PNG, JPEG ou texto (ou é um PDF protegido por senha). |
| 422 `ATTACHMENT_INFECTED`             | `infected`     | O antivírus encontrou uma ameaça neste arquivo, e ele não foi guardado.                |
| 413 (com ou sem código)               | `too-large`    | O arquivo passa de 10 MB.                                                              |
| 400 `ATTACHMENT_EMPTY`                | `empty`        | O arquivo está vazio.                                                                  |
| 400 (outros)                          | `invalid`      | O arquivo não pôde ser recebido. Tente de novo.                                        |
| 409 `ATTACHMENT_LIMIT_REACHED`        | `limit`        | A denúncia já tem o máximo de N anexos.                                                |
| 409 `REPORT_CLOSED`                   | `closed`       | A denúncia foi encerrada e não aceita novos anexos.                                    |
| 429 `TOO_MANY_ATTACHMENTS`            | `rate-limited` | Muitos anexos em pouco tempo. Aguarde N minutos e tente de novo.                       |
| 503 `ATTACHMENTS_BUSY`                | `busy`         | O canal está recebendo muitos arquivos agora. Tente de novo em instantes.              |
| 503 `ANTIVIRUS_UNAVAILABLE`           | `antivirus`    | A verificação de vírus está indisponível agora. Tente de novo mais tarde.              |
| 401 (só no wizard), 0, 5xx sem código | `unavailable`  | Não foi possível enviar o arquivo agora.                                               |

No wizard, a falha de abrir o acesso marca todos como `unavailable`. A tela do protocolo, com qualquer falha, mostra
"Os anexos não enviados podem ser enviados pelo acompanhamento: consulte a denúncia com o protocolo e a chave." A espera
do 429 usa `tooManyAttemptsMessage` (já no portal; ver R12).

## R6. Lista e download no acompanhamento

**Decision**: a carga do acompanhamento passa a buscar também `GET /me/attachments` (falha vira `null`, como as
mensagens); `TrackingAttachments` mostra a seção "Anexos" e cada mensagem mostra os anexos ligados a ela (por
`messageId`). "Baixar" chama `reporterAttachmentsControllerContent` (`responseType: blob`) e salva com
`downloadFile(name, blob)` (nova em `@canal/shared/files`, como `downloadTextFile`), com o nome da API. Erro do
download: texto na seção ("Não foi possível baixar o arquivo agora. Tente de novo."), com 404 incluso. Respostas depois do
encerramento do acesso são descartadas (`isCurrent`).

**Rationale**: D98/D99; a CSP (`connect-src 'self'`) permite `fetch`; `Blob` e âncora não usam sink de Trusted Types.

## R7. Envio de anexos no acompanhamento

**Decision**: o formulário de mensagem ganha o `AttachmentPicker`. "Enviar" com texto: envia a mensagem (como hoje) e,
com o id devolvido, cada anexo com `messageId`; sem texto e com arquivos: cada anexo sozinho. O botão vira "Enviar" e só
habilita com texto válido ou arquivos. Recusados ficam no formulário com o motivo; enviados saem. A nova tentativa reusa
o id da mensagem já enviada (não reenvia a mensagem). Depois do envio, relê andamento, mensagens e anexos. 409
`REPORT_CLOSED` relê o andamento (sem o campo). 401 segue o fluxo do acompanhamento (`ReporterAccess`). Em
`AWAITING_REPORTER`, com arquivos e sem texto, aparece o aviso "O anexo sozinho não conta como resposta. Para responder à
equipe, escreva uma mensagem." (lido do status público da API).

## R8. Proxy

**Decision**: no `portal.conf.template`, `location = /api/public/v1/me/attachments` com `client_max_body_size 11m`,
`proxy_request_buffering off`, `proxy_read_timeout 60s` e os mesmos cabeçalhos removidos (`X-Forwarded-For`,
`X-Real-IP`, `Forwarded`, `Cookie`) e `proxy_hide_header Set-Cookie` (as diretivas `proxy_set_header` não são herdadas
quando o bloco define as suas, então o bloco repete todas). `access_log off` vale do `server`. As demais rotas continuam
com 1 MB. O backoffice não muda nesta feature (anexos da equipe são de outra feature). Proxy de desenvolvimento: o
`http-proxy` do dev server não limita o corpo; recebe `proxyTimeout`/`timeout` de 60 s, iguais ao nginx. Decisão em
`docs/validacoes/anexos-proxy.md` (pedida pela regra de nginx do AGENTS e da constituição).

**Rationale**: proposta da API (feature 013); 11 MB = 10 MiB + sobrecarga do multipart. Sem buffer, o corpo não é
gravado em disco no proxy. O 413 do nginx (sem corpo da API) tem o mesmo texto do 413 da API.

## R9. Simulador

**Decision**: `tools/mock-api/reporter-attachments.mjs`, chamado no fim do `handleTracking` (rotas `/me/`): envio
multipart (lido com `Response.formData()` do Node), tipo pelos bytes iniciais (`%PDF`, PNG, JPEG, texto UTF-8 sem byte
nulo), conteúdo `EICAR` → 422, 0 byte → 400 `ATTACHMENT_EMPTY`, acima de 10 MiB → 413 com `details.maxBytes`, 6º anexo
do denunciante → 409 com `details.max: 5`, denúncia encerrada → 409 `REPORT_CLOSED`, `messageId` desconhecido → 400
`ATTACHMENT_MESSAGE_INVALID`; ids `SIMULADAANX` + 11 dígitos (22 caracteres); nomes `anexo-N.ext`; lista com os do
denunciante e um anexo da equipe ligado à mensagem `BASE3`; download `application/octet-stream`. Cenário
`attachments: ok | busy | antivirus-down | unavailable | rate-limited | slow`. Estatísticas: `uploads`, `uploadMessageIds`
e `uploadHeaders` (nomes dos cabeçalhos do último envio, para o e2e do proxy). Contrato contra `openapi/public.json`
(`attachments-contract.test.mjs`).

## R10. Aviso de privacidade e ajuda

**Decision**: tirar "(quando disponíveis)" e "quando disponível no formulário" do aviso e ajustar a ajuda onde fala de
anexos e identificação, sem mudar o sentido do texto validado pelo DPO; registrar em
`docs/validacoes/aviso-de-privacidade.md` que a ressalva saiu porque as funções foram entregues. Versão `1.1` e data
nova, `status` continua `'validated'`: a validação de 28/11/2026 já descrevia identificação e anexos, a ressalva só
dizia que ainda não estavam no formulário, e a retirada foi pedida pelo usuário junto com a entrega (a regra do arquivo
de validação pede `'for-dpo-review'` para texto mudado sem aprovação; aqui não há mudança de sentido). Confirmado pelo usuário
em 29/11/2026.

## R11. Design system

**Decision**: padrões novos `AttachmentPicker` (escolha, lista, recusas e andamento) e `IdentityStep`; `MessageThread`
(anexos no formulário e na conversa) e `ProtocolReceipt` (andamento dos anexos) atualizados; `WizardProgress` com 7
etapas.

## R12. Espera do 429

**Decision**: usar `tooManyAttemptsMessage` com uma frase própria (`TOO_MANY_ATTACHMENTS_LEAD`), como a das mensagens.
O agente dos ajustes está levando o `tooManyAttempts` para a lib: o import segue onde a função estiver no momento da
implementação (portal ou `@canal/shared/...`).
