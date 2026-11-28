# Research: Mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe

As três rotas já estão no `openapi/admin.json` do front e no cliente gerado (`staff-messages-controller-list`/`send`,
`report-categories-controller-list`, `case-admin-controller-blockable`). Um `npm run api:sync` no início desta feature
trouxe também o trabalho em andamento da API (features 013 a 015: anexos, identidade, notificações, ainda não
commitados lá) e quebraria os `Record` exaustivos da trilha de auditoria (feature 011, em andamento por outro agente);
o sync foi desfeito e o contrato atual continua valendo (nenhuma mudança do cliente nesta feature).

## R1. Entradas do cliente gerado

**Decisão**: mensagens e pessoas bloqueáveis entram na entrada `@canal/shared/api/admin/case` (já carregada sob demanda
pelo detalhe); a lista de categorias entra em `@canal/shared/api/admin/reports` (a caixa). Nenhum caminho novo no
`tsconfig.json`.
**Motivo**: as funções são usadas só pelas mesmas rotas que já importam essas entradas; o `tsconfig.json` está sendo
mudado por outra feature.

## R2. Tipos derivados

**Decisão**: `StaffMessage`, `MessagesPage`, `MessageAuthor` e `BlockableUser` em `case.types.ts`; `ReportCategory` em
`reports.types.ts`, todos com `ApiBody<F>`. `ReportFilters` ganha `categoryId: string | null`.

## R3. Serviços

**Decisão**: `CaseApi.messages(id, after)` (limite 100, o máximo do contrato, para a conversa comum caber numa página),
`CaseApi.sendMessage(id, text)` e `CaseApi.blockable(id)`; `ReportsApi.categories()`; `ReportsApi.list` passa o
`categoryId`. Leituras com `API_CALLER_HANDLES` 400/404/410 e envio com 400/404/409/410 (como as notas). A lista de
categorias segue o `errorInterceptor` (mensagem padrão em 5xx) e a caixa mostra o filtro indisponível.

## R4. Aba "Mensagens" (`MessagesPanel`)

**Decisão**: aba logo depois de "Relato" (Relato, Mensagens, Notas internas, Linha do tempo, Conflitos), com o mesmo
padrão de carga das notas: busca só quando a aba aparece pela primeira vez (ler marca como lidas as mensagens do
denunciante para quem trata, e cada leitura é auditada). Lista ordenada com autor (`user.name` ou "Denunciante"),
`staffDateTime`, texto em `pre-wrap` e, só nas mensagens da equipe, "Lida pelo denunciante" / "Ainda não lida pelo
denunciante". "Atualizar" (`mat-stroked-button`, ao lado do título "Conversa com o denunciante") recomeça da primeira
página e anuncia as novas (ids que não estavam na tela). Campo "Nova mensagem" (contador "N de 5.000 caracteres", sem
`maxlength`) com o aviso de anonimato, "Enviar mensagem"; o campo existe com `reports.treat` e `closedAt` nulo.
**Alternativas**: busca periódica (recusada: cada leitura é auditada e marca lidas; ponto em aberto 6); reaproveitar o
componente do portal (recusado: o portal não pode compartilhar código com o backoffice por esse caminho e as regras de
voz são outras: "Você"/"Equipe de apuração" × nome da pessoa/"Denunciante").

## R5. Estado do caso depois do envio

**Decisão**: o envio aceito emite um novo resultado `refresh` (em `CaseResult`); a página relê o detalhe
(`ReportsApi.detail`) sem trocar a tela para "carregando" e aplica só o estado do caso com `applyCaseState` (o detalhe
tem todos os campos do `ReportCaseState`, conferido por teste de tipo na 008), incrementa `caseVersion` (linha do tempo
aberta recarrega) e anuncia "Mensagem enviada.". 404/410 nessa releitura → `gone`; outro erro → nada muda (o
`errorInterceptor` avisa).
**Motivo**: o `POST /messages` devolve só a mensagem; o `unmet: REPORTER_MESSAGE` só some numa nova leitura do estado
(contrato da 012 da API). Recarregar a página inteira perderia a aba e o foco.

## R6. Recusas do envio

**Decisão**: `classifyMessageError` em `case-messages.ts`: 400 → "A mensagem não foi aceita. Revise o texto e tente de
novo."; 409 `REPORT_CLOSED` → "A denúncia foi encerrada e a mensagem não foi enviada. O texto que você escreveu continua
no campo." (rascunho mantido, envio desligado, `refresh` emitido); 404/410 → `gone`; o resto → mensagem padrão do
`errorInterceptor`, rascunho mantido. Com a denúncia encerrada e um rascunho recusado, o campo continua (só leitura do
botão) para a pessoa copiar o texto; sem rascunho, a nota "Esta denúncia foi encerrada. A conversa fica disponível para
leitura." substitui o campo.

## R7. Filtro por categoria

**Decisão**: `select` nativo "Categoria" na caixa, entre Status e Prioridade, com "Todas", as categorias na ordem da API
(nome; desativada com " (desativada)") e, quando o endereço traz um UUID que a lista não tem, a opção selecionada
"Categoria não encontrada". `filtersFromParams` aceita só UUID (formato do contrato); o resto é ignorado.
`categoryId` vai para a query string e para a volta do detalhe (o mesmo `filtersToParams`). Categorias carregadas uma
vez por abertura da caixa; na falha, o `select` fica desabilitado com a dica "Não foi possível carregar as categorias."
**Motivo**: o mesmo padrão dos outros filtros (feature 007, R2); o id é interno e não sensível; D92 manda incluir as
desativadas.

## R8. Bloqueio de qualquer pessoa que lê denúncias

**Decisão**: o `BlockDialog` passa a buscar `blockable` (D93) em vez de `assignable`, mostra "Nome · perfis" com
`roleLabels` (`features/users/roles.ts`) e, além do aviso da responsável, avisa "Você perde o acesso a esta denúncia na
hora." quando a pessoa escolhida é quem está logada (`StaffSession.user().id`). Textos "Carregando as pessoas…",
"Nenhuma pessoa para bloquear nesta denúncia.". O 204 continua levando a `left`.

## R9. Simulador

**Decisão**: `tools/mock-api/staff-messages.mjs` (conversa por denúncia, semeada; leitura com cursor `SIMULADA.<id>`,
limite 1–100, padrão 20; marcação de lidas só para quem trata; envio 201/400/409/410), chamado por `case.mjs`, que ganha
as rotas `GET|POST messages` (`reports.read` / `reports.treat` com escopo de tratamento) e `GET blockable-users`
(`reports.triage`: contas ativas com Analista, Gestora ou DPO sem bloqueio ativo, por nome, `roles` só desses perfis).
`case-rules.mjs` passa a exigir a mensagem: `unmet: ['REPORTER_MESSAGE']` em `UNDER_INVESTIGATION → AWAITING_REPORTER`
sem mensagem da equipe depois da última entrada em apuração, e 400 `REPORTER_MESSAGE_REQUIRED` (depois de
`ASSIGNEE_REQUIRED`). `reports.mjs` serve `GET /report-categories` (`reports.list`) com as quatro categorias das
denúncias simuladas. Cenários novos (sem mudar o `server.mjs`, que aceita chaves novas): `staffMessages: many | error`,
`reportCategories: error`; `caseWrite: unavailable` vale também para o envio de mensagem (`changed` não, porque o
contrato do envio não tem `REPORT_CHANGED`). Conversa semeada: as denúncias em apuração pares (2, 6…) já têm mensagem
da equipe; as ímpares (5, 15…) não, para mostrar a condição pendente.

## R10. Testes

**Decisão**: unitários de `CaseApi`/`ReportsApi` (rotas e contexto), `classifyMessageError`, filtros, `MessagesPanel`,
`BlockDialog`, caixa e detalhe (resultado `refresh`); simulador em `staff-messages.test.mjs` e contrato em
`staff-messages-contract.test.mjs` (as três rotas contra `openapi/admin.json`, com `schema.mjs`); `case.test.mjs`
ajustado à mensagem exigida. e2e: `e2e/backoffice/messages.spec.ts` (US1, privacidade com `trackSensitive`, axe e
320 px na aba), filtro em `reports.spec.ts`, bloqueio em `case.spec.ts` e o caso completo da Gestora enviando a
mensagem pela tela. e2e real: no passo da Gestora em `users.spec.ts`, o `fetch` vira a aba "Mensagens"; o passo da caixa
filtra pela categoria da denúncia enviada; o passo do conflito abre "Bloquear pessoa" e confere a própria Gestora na
lista (e volta, sem bloquear).

## R11. Design system e documentação

**Decisão**: padrão novo `docs/design-system/components/CaseMessages/` (README e preview), citado na lista de padrões do
README do design system e ligado ao `MessageThread` do portal (mesma aparência de cartão; vozes diferentes). AGENTS.md e
README ganham as regras e o estado; `docs/tarefas/06-*.md` marca a BREP-04 e o filtro da BREP-01; o ponto em aberto 10 e
o ponto 6 (para o backoffice) ficam resolvidos; `docs/validacoes/bundle.md` registra a medição.
