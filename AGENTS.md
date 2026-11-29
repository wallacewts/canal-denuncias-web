# AGENTS.md

Front-end do Canal de Denúncias de Vazamento de Dados: workspace Angular 22 com `projects/portal` (denunciante
anônimo), `projects/backoffice` (equipe interna) e `projects/shared` (importado como `@canal/shared`). Leia o
README.md antes de mudar algo. A versão do Angular é provavelmente mais nova do que você conhece: confira o que o CLI
gera em vez de assumir APIs antigas (zoneless e componentes standalone são o padrão; testes rodam no Vitest).

## Regras que não podem ser quebradas

- Nenhuma telemetria, analytics, CDN, fonte ou script externo. Fontes e ícones entram por pacote npm e vão no bundle.
  Não ative o analytics do Angular CLI (`cli.analytics` fica `false` em angular.json).
- Nada de `localStorage`, `sessionStorage`, IndexedDB ou `document.cookie`. A sessão é cookie `HttpOnly` da API.
- Protocolo, chave e dados do relato nunca vão na URL (nem em parâmetro de rota, nem em query string).
- O portal não registra acesso: o nginx do portal fica com `access_log off`.
- A CSP é estrita (nonce por requisição + Trusted Types). Não use `innerHTML` com string crua, `bypassSecurityTrust*`,
  `eval` ou estilos/scripts inline sem nonce. Não afrouxe a CSP em `docker/nginx/security-headers.inc.template` sem
  registrar uma decisão.
- Chamadas à API usam o prefixo `api:` (`http.get('api:/public/v1/...')`), tratado por `apiInterceptor`. Prefira o cliente
  gerado (`@canal/shared/api/public` e `/admin`). Nunca edite `projects/shared/src/lib/api/generated/`: atualize com
  `npm run api:sync` (copia os contratos da API; serviço `api-sync`) e `npm run api:generate`, pelo container. O CI
  roda `npm run api:check`.
- O portal nunca importa `@canal/shared/api/admin` (o lint reprova).
- Nada de `console.*` no código dos apps e da lib (regra `no-console`). Erros são tratados pelo `errorInterceptor` e pelo
  `AppErrorHandler`.
- O token do denunciante fica só em `ReporterSession` (memória). Exceção aprovada pelo usuário (feature 014, R2): a
  credencial do envio dos anexos do wizard fica só na memória do `AttachmentUploads` (rota-pai do fluxo), vai por
  `REPORTER_BEARER` (`@canal/shared/http`) e é encerrada no fim, sem trocar nem encerrar um acompanhamento aberto na
  mesma aba. Estado sensível de tela usa `ScreenState<T>` fornecido no
  componente de rota.
- O proxy `/api` do portal remove IP e cookies; não mude isso sem registrar decisão.
- Comandos só pelo Docker (feature 016): o host tem só Docker e Docker Compose, sem Node. Um único `up` sobe cada
  ambiente: `docker compose -f docker-compose.dev.yml up -d --wait` (dev) e `docker compose up -d --wait` (produção
  local). Cada ambiente tem um entrypoint sh com toda a inicialização: `docker/dev/entrypoint.sh` (volumes para o
  usuário do host, `npm ci` quando o `package-lock.json` muda, com `flock` para o portal e o backoffice instalarem uma
  vez só, e depois o comando do serviço) e `docker/nginx/entrypoint.sh` (gera a configuração a partir dos templates,
  só variáveis `APP_*`, e sobe o nginx; `npm ci` e build ficam na imagem). Todo comando npm roda no container:
  `docker compose -f docker-compose.dev.yml run --rm workspace npm ...` (testes, lint, build, checks, `api:generate`,
  `api:check`, `test:scripts`) e `run --rm api-sync` (`api:sync`, com o repositório da API montado). Nunca rode `npm`,
  `npx` ou `node` no host, nunca crie script npm que chame o Docker, script sh de atalho ou Makefile
  (`scripts/docker-only.test.mjs` reprova). Os hooks do Git (`.husky/`) chamam o `workspace` com
  `run --rm --no-deps -T`. Agentes em paralelo serializam os e2e com uma trava própria (`flock`), que não vai para o
  README. O README é para o desenvolvedor: comandos e explicação direta, sem códigos de decisão (`Dxx`), números de
  feature ou referências ao Spec Kit; decisões ficam em `docs/` e aqui.
- Testes de ponta a ponta: `docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e` e, no
  fim, sempre o `down --remove-orphans` dos mesmos arquivos (Playwright no container oficial; o script `npm run e2e` é só
  o comando de dentro do container). Todo teste usa a fixture `privacyGuards` de
  `e2e/fixtures/privacy-guards.ts`. Nunca use `bypassCSP`. Por enquanto só no Chromium (`E2E_BROWSERS`, padrão
  `chromium`; o Firefox está desativado temporariamente, ver `docs/validacoes/navegadores-e2e.md`). Contra a API real
  (com ela rodando no host): `source ~/.e2e-canal &&` o mesmo `run` com `-f docker-compose.e2e-api.yml` a mais (o
  compose repassa `E2E_API_EMAIL`, `E2E_API_PASSWORD` e `E2E_API_TOTP_SECRET` do ambiente, sem valor no arquivo), só
  os testes de `e2e/backoffice-api/` e `e2e/portal-api/` (o envio real cria uma denúncia de teste no banco da API), num
  único processo (`workers: 1`); entradas da mesma conta usam `freshTotp` (`e2e/support/totp.ts`), porque a API recusa
  um código do autenticador já aceito. O arquivo de credenciais e as variáveis nunca são lidos, impressos nem copiados.
- Ambiente de desenvolvimento em Docker: `docker-compose.dev.yml` (imagem `docker/dev/Dockerfile`, Node 26.13.1 com
  `git`; comandos de subida, logs e parada no README), portas 4201/4301/4443 em `DEV_BIND_ADDRESS` (padrão 127.0.0.1;
  no WSL2, 0.0.0.0), sem tocar nas 4200/4300 do compose de produção. O proxy `/api` do `ng serve` fica em `docker/dev/proxy.*.mjs` e repete as garantias do nginx (portal sem IP
  e sem cookies; backoffice com `Host` e porta, cookie e `Date` da API): mudou um proxy, mude o outro na mesma mudança.
  Os e2e rodam sempre no build de produção (nginx), nunca no `ng serve`, que não tem CSP; não copie a CSP para o dev
  server nem afrouxe os testes para ele. Nunca `docker compose ... down -v` (apaga os volumes do ambiente). Decisão em
  `docs/validacoes/ambiente-dev.md`.
- Códigos de erro da API ficam no topo do corpo (`code`, D56); leia com `errorCodes` e os números de `details` com
  `errorDetail`, os dois de `@canal/shared/http` (nunca mostre o `message` da API). O tipo do corpo de uma função gerada
  é `ApiBody<F>` (`@canal/shared/api/admin` e `/public`); as funções geradas ficam em entradas por área
  (`@canal/shared/api/admin/auth`, `/users`, `/reports` e `@canal/shared/api/public/reports`, `/tracking`) para não
  irem para o bundle inicial.
- O servidor simulado da API fica em `tools/mock-api` (e2e e serviço `mock-api` do ambiente de dev). Os apps nunca importam `tools/` nem
  `e2e/` (o lint reprova), e o `check:build` reprova sentinelas do simulador (`DV-SIMUL`, `SIMULADA`, `__mock`) no build.
- O envio de denúncia usa o cliente gerado (`@canal/shared/api/public/reports`), com os tipos derivados em
  `features/new-report/report-submission.model.ts`; 409 e 413 do envio têm mensagem genérica na revisão. O simulador
  é conferido contra `openapi/public.json` (`tools/mock-api/contract.test.mjs`). A abertura do acesso, o andamento e o
  encerramento do acompanhamento usam o cliente gerado (`@canal/shared/api/public/tracking`), com os tipos derivados e
  os validadores (`toAccessGrant`, `toTrackingReport`) em `features/tracking/tracking.model.ts`; o simulador é conferido
  por `tools/mock-api/tracking-contract.test.mjs`. As mensagens (MSG-01 e MSG-02) também: tipos derivados e
  `toTrackingMessages` no mesmo `tracking.model.ts`, simulador conferido por `tools/mock-api/messages-contract.test.mjs`;
  no envio, 400, 409 (`REPORT_CLOSED` e `MESSAGE_LIMIT_REACHED`, com textos diferentes) e 429 `TOO_MANY_MESSAGES` ficam
  no formulário, sem perder o rascunho, e o 503 com a mensagem padrão. O acesso
  da equipe já usa o cliente gerado (`@canal/shared/api/admin`); `features/auth/auth.types.ts` só valida as respostas e
  deriva o modelo dos tipos gerados. Não crie outros tipos de resposta da API escritos à mão.
- Páginas institucionais do portal (feature 009): textos em arquivos de conteúdo (`features/privacy/privacy-notice.content.ts`,
  `features/help/help.content.ts`), só interpolados (nunca HTML); dado da empresa não informado fica `null` e aparece como
  "[a preencher: …]", listado por `pendingFields` (nunca invente um valor como real). Desde a feature 013 os dados da
  empresa são de demonstração (fictícios, a trocar antes de produção) e os prazos copiam os da API
  (`docs/validacoes/aviso-de-privacidade.md`). A página não encontrada (rota curinga) não lê
  nem mostra o endereço. No envio, 502, 503 e 504 (`SERVICE_UNAVAILABLE_STATUSES`) ficam em `API_CALLER_HANDLES` e têm
  mensagem própria na etapa de categoria e na revisão, sem perder o rascunho; simulador com `categories` e
  `submit: 'unavailable'`.
- O bundle inicial do portal tem aviso em 440 kB (D52). Código de tela novo vai em rota com `loadComponent`.
- Em código carregado sob demanda, nunca importe do barril `@canal/shared` um símbolo que já está no bundle inicial
  (interceptors, políticas, tokens de HTTP): o build levaria a lib inteira para o bundle inicial (+100 kB na feature
  003). Use a entrada secundária (`@canal/shared/http` para `API_CALLER_HANDLES`). O `check:build` falha se o barril
  aparecer no bundle inicial; por isso o `npm run build` usa `--stats-json`.
- O acesso do denunciante só é encerrado pelo `ReporterAccess` (`features/tracking/reporter-access.ts`): expirar, 401,
  "Sair" e `pageshow` passam por ele. "Sair" e `pageshow` chamam antes o `DELETE /tracking/sessions/current` (PUB-04),
  sem esperar nem mostrar erro; expirar e 401 não chamam nada. O Bearer vai só nas rotas de `bearerFor` da política
  (`/public/v1/me/` e o encerramento, nunca a abertura). Respostas que chegam depois do encerramento são descartadas
  (`isCurrent`). A mensagem do encerramento aparece só na tela de consulta (`endReason`), nunca como snackbar. Na
  consulta, 400 e 401 têm a mensagem genérica; 429 `TOO_MANY_ATTEMPTS` tem a de muitas tentativas com a espera do
  `Retry-After` em minutos (`tooManyAttempts` de `@canal/shared/rate-limit`, regra única do portal e do backoffice,
  feature 013; nunca reexporte por `@canal/shared/http`, que está no bundle inicial); 5xx (inclusive o 503 sem `code`)
  ficam com a mensagem padrão.
- Status que a tela trata sozinha vão em `API_CALLER_HANDLES` (o `errorInterceptor` não mostra mensagem nem roda o
  401 para eles). No portal, o 401 é silencioso (`silentUnauthenticated`): o `ReporterAccess` avisa a pessoa.
- O simulador tem cenários de acompanhamento (`access`, `me`, `close`, `report`, `messages`, `send`) e `newTeamMessage()`
  (`e2e/support/mock-api.ts`), no formato da API real: credencial opaca de 43 caracteres com a sentinela `SIMULADA_`
  (`MOCK_TOKEN_SENTINEL`), 401 `INVALID_CREDENTIALS` e `REPORTER_UNAUTHORIZED`, 429 com `Retry-After`, 503 sem `code`,
  linha do tempo sem status repetido em sequência e o encerramento (`closes` nas estatísticas). Ids de mensagem no
  formato da API (opacos, 22 caracteres base64url, com `SIMULADA_`) e estáveis entre leituras; o envio tem os cenários
  `closed` e `limit` (409 com o código), `rate-limited` (429 com `Retry-After`) e `unavailable` (503 sem `code`).
- A sessão da equipe só é encerrada pelo `StaffSession` (`features/auth/staff-session.ts`): inatividade, limite de 8
  horas, 401, "Sair" e saída em outra aba passam pelo `end()`. Horários de expiração vêm da API (nunca um prazo escrito
  no front); a correção de relógio usa o `Date` da API, que o nginx do backoffice repassa. Menu e rotas usam só as
  permissões (`abilities`) do `/me`; `data.ability` aceita uma lista, lida como "qualquer uma" (`routeAllowed` em
  `features/auth/auth.guards.ts`, usado pelo guard e pelo menu). "Sair" (menu e "Sair desta sessão" do perfil) passa
  por `StaffSession.signOut()`; a sessão atual nunca é encerrada pelo `DELETE /me/sessions/:id`, que não apaga o cookie. No backoffice, 403 `PASSWORD_CHANGE_REQUIRED` leva à troca de senha e 403
  `STEP_NOT_ALLOWED` à etapa certa (`onForbidden` da política), sem a mensagem de acesso negado.
- Proteção contra falsificação de requisição: a da API por origem (AUTH-07), sem token XSRF (D63: o `provideApi` usa
  `withNoXsrfProtection()`; não volte a ligar a proteção XSRF do Angular). O proxy do backoffice repassa o `Host`
  original com a porta.
- Arquivo baixado no navegador: `downloadTextFile` (texto gerado) e `downloadFile` (um `Blob`, como o anexo vindo da API)
  de `@canal/shared/files`.
- Senha provisória (gestão da equipe, feature 005): existe só nos dados do `TemporaryPasswordDialog`, nunca em estado
  de página, serviço, arquivo ou log; a página fecha os próprios diálogos ao ser destruída, para a senha sumir também no
  encerramento da sessão. Ações sobre a própria linha ficam escondidas (D21), mas quem decide é a API.
- O simulador tem as rotas de equipe (`tools/mock-api/users.mjs`), as contas `admin`, `admin-2` e
  `analista-com-denuncias`, os cenários `users: many | only-admin` e `userSessions(email)` para conferir sessões
  encerradas.
- Caixa e detalhe de denúncias (feature 007): tipos derivados em `features/reports/reports.types.ts`; filtros na query
  string (não sensíveis), cursor só em memória; o relato vive só no `ReportDetailState` da rota do detalhe e nunca vai
  para URL ou título; inexistente, fora do escopo e id malformado têm a mesma mensagem; o front não calcula prazo,
  vencimento nem escopo. O simulador tem `tools/mock-api/reports.mjs` (60 denúncias com sentinela `DV-SIMUL`), as contas
  `gestora` e `dpo` e os cenários `reports: empty | error` e `reportDetail: error | unavailable`; o teste de contrato é
  `tools/mock-api/reports-contract.test.mjs`. O e2e real da caixa fica dentro do teste da equipe
  (`e2e/backoffice-api/users.spec.ts`), para não gastar outra entrada da Administradora.
- Tratativa do caso (feature 008): funções geradas na entrada `@canal/shared/api/admin/case`, tipos derivados em
  `features/reports/case.types.ts` e `CaseApi`; toda escrita devolve o estado do caso, aplicado sobre o detalhe por
  `applyCaseState` (sem nova leitura do relato). As ações de status vêm só de `allowedTransitions` (nenhuma tabela de
  transições no app; a do simulador fica em `tools/mock-api/case-rules.mjs`), o pedido leva sempre o `from`, e `unmet`
  aparece em texto (`unmetLabel`, `Record` sobre o tipo gerado e texto genérico para código desconhecido). "Encerrada" é
  `closedAt !== null`; responsável, prioridade e conflitos dependem de `reports.triage`, notas de `reports.treat`, e a
  autodeclaração de conflito de `reports.triage` ou `reports.treat` (o DPO não tem nenhum botão, D20). Justificativa, nota
  e motivo ficam só nos componentes da rota do detalhe (painéis e diálogos fechados ao sair); notas, linha do tempo e
  bloqueios só são buscados com a aba visível (cada leitura é auditada). Depois de declarar conflito, a caixa recebe o
  aviso pelo estado da navegação (`report-navigation.ts`). A tabela da caixa e da fila é o `ReportTable`. O simulador tem
  `tools/mock-api/case.mjs` (12 rotas), a conta `analista-2` e os cenários `caseWrite: changed | unavailable`,
  `notes: many` e `unmet: unknown`; contrato em `tools/mock-api/case-contract.test.mjs`. O e2e real da tratativa fica no
  teste da equipe, com a Gestora já logada; aguardar o denunciante exige antes uma mensagem da equipe (feature 012 da API),
  enviada no e2e pela aba "Mensagens".
- Mensagens, filtro por categoria e bloqueio (feature 012 do front): funções geradas nas entradas existentes
  (`/admin/case` para mensagens e pessoas bloqueáveis, `/admin/reports` para as categorias), tipos em `case.types.ts` e
  `reports.types.ts`. A aba "Mensagens" (`MessagesPanel`) só busca com a aba visível (ler marca como lidas as mensagens do
  denunciante para quem trata) e mostra o campo só com `reports.treat` e `closedAt` nulo (o DPO só lê, D20); o envio não
  devolve o estado do caso, então o painel emite `refresh` e a página relê o detalhe e aplica só o estado
  (`applyCaseState`), sem trocar a tela. Recusas do envio em `classifyMessageError`, sempre com o rascunho mantido. O
  filtro "Categoria" vai na query string (`categoryId`, só UUID), com as desativadas marcadas e a caixa funcionando sem a
  lista. O `BlockDialog` usa `/blockable-users` (Analistas, Gestoras e DPO, com os perfis) e avisa quando a pessoa
  escolhida é quem está logada. O simulador tem `tools/mock-api/staff-messages.mjs`, a exigência da mensagem antes de
  aguardar o denunciante (`REPORTER_MESSAGE` em `case-rules.mjs`), `GET /report-categories` em `reports.mjs` e os
  cenários `staffMessages: many | error` e `reportCategories: error`; contrato em
  `tools/mock-api/staff-messages-contract.test.mjs`.
- Anexos e identidade no backoffice (feature 015): funções geradas nas entradas `@canal/shared/api/admin/attachments` e
  `/identity`; tipos em `features/reports/attachments.types.ts` e `features/identity/identity.types.ts`. A aba "Anexos"
  (`AttachmentsPanel`) só busca com a aba visível, baixa por `Blob` com `downloadFile` de `@canal/shared/files` (nome da
  lista, nunca abre no app) e envia só com `reports.treat` e `closedAt` nulo, sempre interno (sem `messageId`); recusas
  em `classifyUploadError`. A varredura é um aviso fixo (só arquivos limpos são guardados). A aba "Identidade"
  (`IdentityPanel`) existe só com `hasIdentity` e `identity.request`; o estado vem só da lista da API (`identityView`), a
  contagem usa o `Date` da resposta, e a identidade vive só no sinal do painel: some no fim da janela, ao trocar de aba e
  na destruição, e nunca vai para anúncio, título, URL ou armazenamento. A fila `/identidade/pedidos` (`identity.approve`)
  tem o filtro `status` na URL, a justificativa ao abrir o pedido (não há rota de detalhe) e "Aprovar"/"Rejeitar" só com
  `canDecide`, confirmados em diálogo (a aprovação lê `identityReveal.windowMinutes`); a decisão aceita é aplicada sem
  reler a fila. O nginx do backoffice aceita 11 MB, sem buffer e com 60 s só na rota de anexos (teste
  `scripts/backoffice-proxy.test.mjs`; decisão em `docs/validacoes/anexos-identidade.md`). O simulador tem
  `tools/mock-api/staff-attachments.mjs` e `identity.mjs` (ligados por `case.mjs`), identificação nas denúncias 3, 6 e
  10, e os cenários `staffAttachments`, `staffUpload`, `staffDownload`, `revealQueue`, `revealWindowSeconds` e
  `identityService`; contrato em `tools/mock-api/attachments-identity-contract.test.mjs`. O e2e real fica no teste da
  equipe, com um DPO criado pela Administradora no mesmo teste.
- Anexos e identificação no portal (feature 014): funções geradas na entrada `@canal/shared/api/public/attachments`,
  tipos derivados e `toPublicAttachment(s)` em `features/attachments/attachment.model.ts`, regras do navegador
  (`attachment-rules.ts`: 10 MiB, 5 por envio, PDF/PNG/JPEG/TXT; a API decide pelo conteúdo e a quantidade é parâmetro,
  com o 409 `ATTACHMENT_LIMIT_REACHED` e `details.max` como fonte da verdade) e textos das recusas em
  `attachment-errors.ts` (nunca o `message` da API). O `AttachmentPicker` serve ao wizard e ao acompanhamento; os nomes
  escolhidos ficam só na tela. No wizard, os anexos vão depois do 201 pelo `AttachmentUploads` (acesso aberto com o
  protocolo e a chave, um arquivo por vez, andamento na tela do protocolo, credencial encerrada no fim). No
  acompanhamento, a mensagem vai antes e os anexos ligados a ela (`messageId`); lista e download (`AttachmentsApi.save`,
  `downloadFile` de `@canal/shared/files`) com o nome da API. A identificação só vai no envio com "Quero me
  identificar" (nome obrigatório pela API, nunca objeto vazio); o 503 `IDENTITY_SERVICE_UNAVAILABLE` tem mensagem própria
  na revisão. O nginx do portal aceita 11 MB só em `location = /api/public/v1/me/attachments`, com as garantias do proxy
  repetidas (`docs/validacoes/anexos-proxy.md`). O simulador tem `tools/mock-api/reporter-attachments.mjs` (tipo pelos
  bytes, EICAR, ids `SIMULADAANX…`), os cenários `attachments` e `submit: 'identity-unavailable'` e as estatísticas
  `uploads`, `uploadMessageIds` e `uploadHeaders`; contrato em `tools/mock-api/attachments-contract.test.mjs`.
- Trilha de auditoria (feature 011): funções geradas na entrada `@canal/shared/api/admin/audit`, tipos derivados em
  `features/audit/audit.types.ts` (ação e recurso com `Record` exaustivo em `audit-labels.ts` e texto genérico para
  código novo). Filtros na query string (UUID, códigos e datas), cursor e registros só na tela; o período vale o dia
  inteiro no fuso do navegador. IP e navegador aparecem só nos detalhes de ações da equipe; de denunciante e sistema
  nunca são lidos (D25), mesmo que a API os mande. A `metadata` só é interpolada (`metadataEntries`). A verificação é
  síncrona (`POST`), sem `API_CALLER_HANDLES`; `anchoredAt` é o id do registro-âncora. O simulador tem
  `tools/mock-api/audit.mjs` (120 registros; o 7 é de denunciante com IP, para provar que a tela não mostra), a conta
  `auditora` e os cenários `audit: empty | error` e `verification: broken | anchored | error | slow`; contrato em
  `tools/mock-api/audit-contract.test.mjs`. O e2e real fica no teste da equipe, com a pessoa criada (que tem o perfil
  Auditor).
- Painel e relatórios (feature 017): o painel escolhe os cartões só pelas permissões do `/me` (`reports.treat` →
  atribuídas, com as vencidas dessas; `reports.triage` → aguardando triagem e vencidas; `dashboard.read` → atalho dos
  relatórios; sem nenhuma, nenhuma chamada) e conta uma página de até 100 itens da caixa (`DashboardApi`, "100 ou mais"
  com próxima página; vencidas pelo `overdue` da API); os itens só são contados. Os relatórios usam as funções geradas
  da entrada `@canal/shared/api/admin/reporting`, tipos derivados em `features/reporting/reporting.types.ts`; período
  `from`/`to` na query string (`AAAA-MM-DD`, padrão de 30 dias com "hoje" em `America/Sao_Paulo`, até 366 dias); toda
  contagem pode ser `"<3"` e aparece como "Menos de 3" (`countText`): nunca some, subtraia nem calcule percentual sobre
  agregados. A série (12 meses) é um gráfico em SVG próprio (`MonthlyChart`, só atributos e classes, sem biblioteca nem
  `style`) com a tabela dos mesmos números; o CSV vai por `downloadFile` com o período aplicado. Decisões em
  `docs/validacoes/relatorios.md`. O simulador tem `tools/mock-api/reporting.mjs` e os cenários `reporting`, `monthly`
  e `reportingExport`, com `reportingCalls` nas estatísticas; contrato em `tools/mock-api/reporting-contract.test.mjs`.
  O e2e real fica no teste da equipe, com a pessoa criada (Gestora, com `dashboard.read`).
- Configurações e perfil (feature 010): quem edita cada parâmetro vem só do `editable` da API, e unidade e limites da
  resposta (`features/settings/`); os nomes das chaves são parciais de propósito (chave nova aparece pela própria chave).
  Categorias recarregam da API depois de cada escrita (a ordem é da API). O 429 `TOO_MANY_ATTEMPTS` da senha e do código
  mostra a espera do `Retry-After` e desabilita o botão até lá (`AttemptsWait` em `features/auth/too-many-attempts.ts`,
  só em memória, com a mensagem de `@canal/shared/rate-limit`); o 401 da senha continua genérico. O simulador tem
  `tools/mock-api/settings.mjs` (parâmetros e categorias, com a lista pública lendo as ativas), as sessões próprias no
  `auth.mjs` e os cenários `settings`, `sessions` e `rateLimitRetryAfter`; o teste de contrato é
  `tools/mock-api/settings-contract.test.mjs`.
- O simulador tem contas da equipe (`STAFF` em `e2e/support/mock-api.ts`), cenários `signIn` e `challenge`, relógio
  (`advanceClock`) e revogação de sessões. Recarregar no e2e: `reloadWhenSettled` (`e2e/support/reload.ts`).
- Toda tela nova segue o design system em `docs/design-system/` (tokens, componentes, voz e acessibilidade): use os
  papéis `--mat-sys-*` e os tokens do canal (`--canal-space-*`, `--canal-gutter-inline`, `--canal-border` para toda
  borda que delimita conteúdo, `--canal-warning-*` para atenção), nunca cor, espaço, raio ou peso de fonte soltos (só
  400, 500 e 700 vão no bundle). `npm run check:styles` (código-fonte) e o `check:build` (peso de fonte e
  `outline-variant` no build) reprovam o que fugir disso, e `e2e/*/design-tokens.spec.ts` mede borda e status nos
  quatro temas. Axe e layout rodam em claro e escuro, com as tags da WCAG 2.2 AA (`e2e/support/a11y.ts`). Mudança no
  visual atualiza o design system na mesma mudança.
- Layout (feature 018): toda página fica num `PageContainer` (`<lib-page>`, só de `@canal/shared/layout`, nunca do barril),
  com a largura do tipo de página (`--canal-content-max-width` no portal e nas telas de leitura da equipe,
  `--canal-width-admin` na moldura do backoffice, `--canal-width-form-narrow`/`-first-access` na entrada); nenhuma
  largura literal (o `check:styles` reprova). Padrões de tela do barril `@canal/shared` (fora da entrada de layout, para o
  `App` não levar ao bundle inicial o que eles importam): `PageSection`, `DataList`, `Notice`,
  `LoadError`, `FormActions` (botão principal com largura automática) e `CharCounter` ("123 / 5.000"); ação principal
  da página em `[pageActions]` do `PageHeader`; texto oculto só com `.canal-visually-hidden`. Uma rolagem só, a do
  documento: no backoffice o cabeçalho e o menu (256 px) ficam fixos e a área de conteúdo do Material não tem altura
  nem `overflow`; não volte a pôr rolagem interna nem `overflow: hidden` em contêiner de página. Os e2e
  `page-layout.spec.ts` medem centralização, rolagem única, volta ao topo e as abas do detalhe sem paginação, e o
  `expectNoHorizontalScroll` mede também os elementos que rolam. Decisões em `docs/validacoes/layout.md`.
- Textos de interface em português; nomes de código em inglês.

## Princípios

A constituição do projeto, em `.specify/memory/constitution.md`, prevalece sobre qualquer outra orientação. Todo plano do Spec Kit precisa passar pela checagem dela.
