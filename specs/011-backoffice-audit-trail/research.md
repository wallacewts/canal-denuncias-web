# Research: Trilha de auditoria no backoffice

Decisões técnicas da feature 011. Fontes: `canal-denuncias-api/specs/003-audit-trail/contracts/admin-audit-api.md`,
`src/modules/audit/audit.controller.ts`, `audit-query.service.ts`, `audit-verifier.service.ts`,
`audit-metadata.schemas.ts` e `access-control/abilities.ts` da API; features 007, 008 e 010 do front.

## R1. Cliente gerado: entrada própria e tipos derivados

- **Decision**: as duas funções geradas (`auditControllerList`, `auditControllerVerify`) entram numa entrada nova,
  `@canal/shared/api/admin/audit` (`projects/shared/src/api/admin-audit.ts` e caminho no `tsconfig.json`). Os tipos
  de tela ficam em `features/audit/audit.types.ts`, derivados por `ApiBody<typeof …>` e pelo
  `AuditControllerList$Params` gerado. Ação e tipo de recurso vêm dos parâmetros gerados (enums fechados mesmo que a
  resposta os declare como `string`); tipo de ator e resultado vêm da resposta.
- **Rationale**: o princípio V e o `AGENTS.md` proíbem tipo de resposta escrito à mão; a entrada por área mantém as
  funções fora do bundle inicial (como `admin/settings` na 010). Hoje o OpenAPI não declara as respostas e as funções
  descartam o corpo; o usuário decidiu esperar a API declarar `Page<AuditLogView>` e `VerificationResult` (Q1). O
  implement começa com `api:sync` + `api:generate` (commit separado).
- **Alternatives considered**: chamar com `HttpClient` e tipo escrito à mão (recusada pelo usuário); importar do barril
  `@canal/shared/api/admin` (levaria as funções para o bundle da área errada).
- **Como a API declarou (T001, commit `d4db777` da API, cliente regerado em `f8233da`)**: `items` (máximo 100) e
  `nextCursor` (`string | null`); `action`, `resourceType`, `actorType` e `result` como enums; `metadata` como objeto
  cujas chaves trazem primitivo, lista de primitivos ou objeto de primitivos de um nível, ou `null`; `ip` e `userAgent`
  `string | null`. Verificação: `{ ok, checked, firstBrokenId, anchoredAt }`, com `anchoredAt` sendo o **id** do
  registro-âncora (não uma data). Erros declarados: 400, 401 e 403 no GET; 401 e 403 no POST. A contingência abaixo
  não foi necessária.
- **Contingência**: se o schema gerado declarar `actorType` ou `result` como `string` livre, o `Record` exaustivo usa
  a união dos valores do contrato markdown da API, listada uma vez em `audit-labels.ts` com comentário, e o analyze
  do implement registra a divergência. Se declarar `metadata` sem tipo (`object`/`unknown`), a tela trata como
  `unknown` e valida a forma em tempo de execução (R5).

## R2. Rota, menu e permissão

- **Decision**: nada muda em `app.routes.ts`, `layout/shell.ts` ou `features/auth/*`. A rota `/auditoria` já existe
  com `data: { nav: 'Trilha de auditoria', ability: 'audit.read' }`, `permissionGuard` e `loadComponent` para
  `features/audit/audit-trail-page`; a tela troca o placeholder no mesmo arquivo e mantém o nome `AuditTrailPage`.
- **Rationale**: evita conflito com a 010, que está mexendo em rotas, menu e guard. `audit.read` é só do AUDITOR no
  catálogo da API (D25), e o menu e a rota já leem as `abilities` do `/me`.
- **Alternatives considered**: lista de permissões na rota (não há outra permissão que dê acesso à trilha).

## R3. Filtros na query string e período

- **Decision**: `audit-filters.ts` com `filtersFromParams`/`filtersToParams`/`toListParams`, no padrão de
  `report-filters.ts`. Parâmetros da URL: `actorUserId`, `action`, `resourceType`, `resourceId`, `from` e `to` (estes
  dois como `AAAA-MM-DD`). Valor inválido na URL é ignorado (não vai à API). Na chamada, `from` vira 00:00:00.000 do
  dia no fuso do navegador e `to` 23:59:59.999, em ISO 8601 (`toISOString`, que a API aceita). O formulário de
  filtros é um Reactive Form tipado com "Aplicar filtros" e "Limpar filtros"; a validação (UUID com a regex do
  contrato, identificador `^[A-Za-z0-9_.:-]{1,64}$`, início ≤ fim) roda antes de navegar.
- **Rationale**: FR-007 e FR-008; filtros não são sensíveis (UUID, códigos, datas), como na caixa da 007; voltar e
  recarregar mantêm a consulta. Campos de texto pedem aplicar explícito (sem requisição a cada tecla).
- **Alternatives considered**: datepicker do Material (mais código e adapter de datas; `input type="date"` nativo
  com `matInput` basta e é acessível); filtros em memória (perde a consulta ao voltar).

## R4. Lista, "Carregar mais" e erros

- **Decision**: `AuditTrailPage` segue o `ReportInboxPage`: `Subject` de pedidos com `switchMap` (resposta antiga
  descartada), cursor e itens só em sinais da tela, tamanho de página 50 (padrão da API), anúncio da quantidade nova em
  `role="status"` e foco no botão (ou na primeira linha nova). `AuditApi.list` passa `handles(400)`: 400 na primeira
  página mostra a mensagem de filtros inválidos no lugar da lista; 400 em "Carregar mais" recomeça do início com os
  mesmos filtros. 5xx na primeira página: "Não foi possível carregar a trilha." com "Tentar de novo" (mais a mensagem
  global); falha em "Carregar mais" mantém a lista e oferece de novo. 401 e 403 seguem o tratamento global.
- **Rationale**: mesmo padrão já testado da caixa; FR-002, FR-010.
- **Alternatives considered**: extrair um "lister" genérico da caixa (mexeria em `features/reports`, da 008).

## R5. Tabela e detalhes do registro

- **Decision**: `AuditTable` (padrão "Tabela de dados", tabela HTML nativa) com colunas Registro (id), Data e hora
  (`staffDateTime`, com segundos), Ator, Ação, Recurso e Resultado (`StatusChip`: sucesso `success`, negado `warning`,
  falha `danger`, sempre com texto) e uma coluna "Detalhes" com botão `aria-expanded`/`aria-controls` que abre uma
  linha logo abaixo (`colspan`) com `AuditRecordDetails`: `<dl>` com pessoa da equipe, IP e navegador (só para
  `STAFF`; "Não registrado" quando `null`) e a `metadata` como lista de chave e valor. Linhas abertas ficam num sinal
  de ids; trocar os filtros fecha todas.
- **Metadata**: `metadataEntries(value)` transforma o objeto numa árvore de `{ label, value | children }`: chave com
  rótulo de `METADATA_KEY_LABELS` (mapa parcial das chaves que os schemas da API usam; chave desconhecida aparece
  como veio), booleano em "Sim"/"Não", lista de valores simples unida por vírgula, data ISO no formato exato, objeto
  aninhado como sublista, `null` como "Vazio". Valor desconhecido (não JSON simples) vira texto por `String()`. Só
  interpolação, nunca HTML. Valores de enum aparecem como código (as chaves significam coisas diferentes por ação;
  traduzir exigiria copiar os schemas da API).
- **Ator**: `REPORTER` → "Denunciante", `SYSTEM` → "Sistema", `STAFF` → "Equipe" e o UUID abaixo (sem quebrar a
  tabela: o UUID inteiro, fonte do corpo, com quebra permitida). Para `REPORTER` e `SYSTEM`, IP e navegador nunca são
  lidos pelo template (função `staffTrace(record)` devolve `null` para eles), mesmo que a API mande valor (FR-004).
- **Rationale**: tabela comparável linha a linha com o detalhe sob demanda, sem rota de detalhe (a API não lê um
  registro por id); a `metadata` pode ser longa e não cabe numa célula.
- **Alternatives considered**: diálogo para os detalhes (perde o contexto da linha); `mat-expansion-panel` por linha
  (não é tabela; pior para comparar).

## R6. Rótulos

- **Decision**: `audit-labels.ts` com `Record` exaustivo sobre os tipos gerados: `ACTION_LABELS` (catálogo de ações),
  `RESOURCE_TYPE_LABELS`, `ACTOR_TYPE_LABELS`, `RESULT_LABELS` e `RESULT_TONES`; `actionLabel(code)` e
  `resourceTypeLabel(code)` devolvem "Ação não reconhecida (CÓDIGO)"/"Recurso não reconhecido (CÓDIGO)" para código
  fora do catálogo (o enum da API já tem `ATTACHMENTS_VIEWED` no código e não no OpenAPI). As opções dos selects saem
  das chaves dos `Record`, em ordem alfabética do rótulo.
- **Rationale**: SC-003; padrão de `unmetLabel` da 008.
- **Alternatives considered**: mostrar o código cru (não atende "rótulo por enum").

## R7. Verificação de integridade

- **Decision**: `AuditVerificationPanel` (componente filho da tela) com o botão "Verificar integridade"
  (`mat-flat-button`), indisponível durante a verificação; progresso com `LoadingState` ("Verificando a integridade
  da cadeia…", `role="status"`); resultado num bloco com borda `--canal-border` e `StatusChip`: íntegra (`success`,
  "Cadeia íntegra", "N registros verificados" com `Intl` pt-BR, horário do navegador), divergente (`danger`, "Cadeia
  com divergência", "Primeiro registro divergente: ID" em destaque e "N registros verificados antes dele"), âncora
  (texto "A verificação partiu do registro ID, o primeiro depois do último expurgo."). Resultado anunciado num
  `role="status"` (íntegra) ou `role="alert"` (divergente). Sem `API_CALLER_HANDLES`: erro segue o global e o botão
  volta. Sair da tela cancela a assinatura (resposta descartada). A verificação não recarrega a lista.
- **Rationale**: FR-009; a API é síncrona (até ~1 min em 100 mil registros, SC-006 dela), sem progresso parcial.
- **Alternatives considered**: barra de progresso determinada (a API não informa progresso).

## R8. Simulador

- **Decision**: `tools/mock-api/audit.mjs`, ligado no `server.mjs` como `settings.mjs`: `GET /api/admin/v1/audit-logs`
  com 120 registros determinísticos (ids decrescentes, cada ator, ação e resultado; ações do denunciante com
  `ip: null`; um registro `SIMULADA` de denunciante com `ip` preenchido para provar que a tela não mostra; `metadata`
  dos formatos reais, incluindo aninhada e lista), filtros iguais aos da API, cursor opaco, `limit` 1–100 e 400 com
  `code` para filtro inválido; `POST /api/admin/v1/audit-logs/verification` com cenário `verification: ok | broken |
anchored | error`. 403 para quem não tem `audit.read`. Conta nova `auditora` (perfil AUDITOR) em `auth.mjs` e no
  `STAFF` do e2e; cenário `audit: default | empty | error`. Teste de comportamento (`audit.test.mjs`) e de contrato
  contra `openapi/admin.json` (`audit-contract.test.mjs`), possível só depois da Q1.
- **Rationale**: padrão das features 007, 008 e 010; e2e sem API real.

## R9. e2e real

- **Decision**: a Administradora não tem `audit.read`. O `e2e/backoffice-api/users.spec.ts` já cria uma pessoa com o
  perfil Auditor (entre outros) e faz o primeiro acesso dela num segundo contexto; o passo novo usa esse contexto
  (sem nova entrada da Administradora) para abrir a trilha, conferir que a própria entrada da pessoa aparece com o
  ator certo, aplicar um filtro e verificar a integridade (resultado íntegro esperado na API de dev). Se a pessoa
  criada perder o Auditor no fluxo antes do passo, o passo vai antes dessa mudança.
- **Rationale**: limite de 10 entradas por 15 minutos da conta da equipe; cada rodada já gasta 7.

## R10. Design system e documentação

- **Decision**: novo `docs/design-system/components/AuditTrail/` (README e preview) com a linha de detalhes da tabela
  e o bloco de resultado da verificação; `DataTable/README.md` cita a trilha como segundo uso. `AGENTS.md` e `README.md`
  ganham a regra e a tela (edições pontuais); `docs/tarefas/10-backoffice-auditoria.md` marca os critérios; `docs/validacoes/bundle.md` registra a medição.
- **Rationale**: "mudança no visual atualiza o design system na mesma mudança".
