---
description: 'Tarefas da feature 007: caixa e detalhe de denúncias no backoffice'
---

# Tasks: Caixa e detalhe de denúncias no backoffice

**Input**: Design documents from `specs/007-backoffice-report-inbox/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`report-screens.md`,
`mock-reports-api.md`), quickstart.md

**Tests**: obrigatórios para cada regra de privacidade, segurança e permissão (constituição, princípio VI), escritos
antes da implementação e vistos falhando. Os demais seguem a spec (unitários de serviço, rótulos, filtros e páginas; e2e
dos fluxos no simulador e na API real, FR-019).

**Organization**: tarefas agrupadas por user story, para cada uma ser implementada e testada sozinha.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US4)
- Caminhos a partir da raiz do repositório; `REPORTS/` = `projects/backoffice/src/app/features/reports/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: cliente gerado por área e validador de schema reaproveitável.

- [x] T001 Entrada `@canal/shared/api/admin/reports` em `projects/shared/src/api/admin-reports.ts` (funções
      `reports-admin-controller-list` e `-detail`, importadas do arquivo de cada rota) e caminho em `tsconfig.json`;
      conferir `npm run api:check` verde (research R1)
- [x] T002 [P] Extrair o validador de schema de `tools/mock-api/contract.test.mjs` para `tools/mock-api/schema.mjs`
      (`validate(value, schema, contract, skipPattern)`), sem mudar o resultado do teste de contrato do envio (R10)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos, rótulos, serviço de API e simulador que as quatro histórias usam.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever antes e ver falhar)

- [x] T003 [P] Testes do simulador em `tools/mock-api/reports.test.mjs` (contracts/mock-reports-api.md): 401 sem
      sessão; 403 `ACCESS_DENIED` para `admin` e `sem-permissoes`; escopo (Gestora e DPO todas, Analista só as três
      atribuídas); filtros e combinações; 400 sem eco para filtro e cursor inválidos; ordem por `dueAt` com nulos no fim;
      cursor sem repetir nem perder; detalhe com `content`; 404 igual para inexistente e fora do escopo; 410
      `REPORT_SHREDDED`; cenários `reports` e `reportDetail`; nenhum relato em log
- [x] T004 [P] Teste de contrato em `tools/mock-api/reports-contract.test.mjs`: respostas 200 da lista e do detalhe e
      os erros 400, 403, 404 e 410 cabem nos schemas de `openapi/admin.json` (sentinelas de protocolo com padrão
      dispensado, como no envio)
- [x] T005 [P] Testes de `REPORTS/reports.api.spec.ts`: `list` manda `limit=50`, só os filtros presentes e `after`;
      `detail` pede o id; contexto `API_CALLER_HANDLES` com 400 na lista e 400, 404 e 410 no detalhe; cookie de sessão
      enviado (política do backoffice)
- [x] T007 [P] Testes de `REPORTS/report-due.spec.ts`: data e hora; "Vencida" em texto; suspenso só em
      `AWAITING_REPORTER` com prazo nulo; "Sem prazo" com prazo nulo nos demais status (sem lista de encerrados)
- [x] T006 [P] Testes de `REPORTS/report-labels.spec.ts` e `REPORTS/report-filters.spec.ts`: rótulo para cada valor
      dos enums; tom do status (R7); query string → filtros aceita só valores do contrato e ignora o resto; filtros →
      query string sem parâmetros vazios

### Implementação

- [x] T008 Tipos derivados em `REPORTS/reports.types.ts` (`ReportSummary`, `ReportPage`, `ReportDetail`,
      `ReportContent`, `ReportStatus`, `Priority`, `ReporterType`, `Outcome`, `DataType`, `ReportFilters`) com
      `ApiBody<F>` e `$Params` (data-model.md)
- [x] T009 [P] `REPORTS/report-labels.ts` (rótulos `Record<Enum, string>`, tons do `StatusChip`, "quando aconteceu"
      formatado) e `REPORTS/report-filters.ts` (listas de valores conferidas pelo compilador, leitura e escrita da query
      string)
- [x] T010 [P] `REPORTS/reports.api.ts` (`ReportsApi.list(filters, after)` e `detail(id)` pelo cliente gerado, R6)
- [x] T011 [P] `REPORTS/report-due.ts`: componente do prazo (data e hora; "Vencida" em `StatusChip` `danger` quando
      `overdue`; "Suspenso (aguardando o denunciante)" com `dueAt` nulo em `AWAITING_REPORTER`; "—" com rótulo "Sem
      prazo" com `dueAt` nulo em qualquer outro status), usado pela caixa e pelo detalhe; T007 verde
- [x] T012 Simulador em `tools/mock-api/reports.mjs` (dados determinísticos com sentinela, escopo, filtros, ordem,
      cursor, detalhe, 404, 410, cenários), contas `gestora` e `dpo` e atribuição real das três denúncias da
      `analista-com-denuncias` em `tools/mock-api/auth.mjs`, ligação em `tools/mock-api/server.mjs`; T003 e T004 verdes
- [x] T013 [P] `e2e/support/mock-api.ts`: contas `gestora` e `dpo` em `STAFF`, cenários `reports` e `reportDetail` no
      `MockScenario`

**Checkpoint**: tipos, serviço, rótulos e simulador prontos; `npm run test:scripts` e os unitários verdes.

---

## Phase 3: User Story 1 - Ver as denúncias que posso tratar (Priority: P1) 🎯 MVP

**Goal**: caixa com a tabela, vencidas destacadas, prazo suspenso e "Carregar mais", no escopo de cada perfil.

**Independent Test**: no simulador, entrar como Gestora, Analista e Administradora e conferir a tabela, os destaques,
"Carregar mais", o escopo e o acesso negado (spec, US1).

### Testes (escrever antes e ver falhar)

- [x] T014 [P] [US1] `REPORTS/report-inbox-page.spec.ts`: colunas e rótulos; "Sem prioridade" e "Sem responsável";
      vencida, suspensa e encerrada (R7); "Carregar mais" acrescenta sem repetir, some sem cursor e não dispara duas
      buscas; foco e anúncio da quantidade; 400 no "Carregar mais" recomeça do início com aviso; erro mantém os itens com
      "Tentar de novo"; vazia; protocolo como link para `/denuncias/:id`
- [x] T015 [P] [US1] `e2e/backoffice/reports.spec.ts` (caixa): Gestora vê a tabela na ordem do simulador, "Vencida" e
      "Suspenso (aguardando o denunciante)" em texto, "Carregar mais" até o fim sem repetição; Analista vê só as três;
      `admin` sem item no menu e acesso negado em `/denuncias`; caixa vazia (cenário `reports: empty`); erro com
      "Tentar de novo" (cenário `reports: error`); guardas de privacidade com o protocolo rastreado

### Implementação

- [x] T016 [US1] `REPORTS/report-inbox-page.ts`: substitui o placeholder; tabela nativa com caption e região rolável
      rotulada (R4), `StatusChip`, `ReportDue`, `staffDateTime`, estados de carregando, vazia e erro, "Carregar mais"
      com `exhaustMap`, região `aria-live` (contracts/report-screens.md)
- [x] T017 [US1] Padrão "Tabela de dados" em `docs/design-system/components/DataTable/` com preview, como os outros
      componentes da pasta (caption, cabeçalhos, região rolável rotulada, só a tabela rola na horizontal, link na primeira
      coluna, status em texto), citado em `docs/design-system/README.md`
- [x] T018 [US1] `/denuncias` deixa de ser placeholder: `e2e/backoffice/routes.ts` (rotas, layout e axe com o
      simulador respondendo a caixa, em claro e escuro, 320 px e zoom de 200%), `e2e/backoffice/guards.spec.ts`,
      `e2e/backoffice/sign-in.spec.ts` e `projects/backoffice/src/app/layout/shell.spec.ts` ajustados (a conta `pronta`
      é Gestora e passa a receber denúncias do simulador); conferidos sem mudança: continuam verdes com a caixa real (o título da página não mudou)

**Checkpoint**: a caixa funciona sozinha no simulador (US1 entregue).

---

## Phase 4: User Story 2 - Filtrar a caixa (Priority: P1)

**Goal**: filtros de status, prioridade, "atribuídas a mim" e "vencidas" na query string, combináveis e limpáveis.

**Independent Test**: aplicar e combinar filtros, recarregar, voltar pelo navegador e limpar (spec, US2).

### Testes (escrever antes e ver falhar)

- [x] T019 [P] [US2] Em `REPORTS/report-inbox-page.spec.ts`: cada filtro navega com a query string e recomeça a lista;
      página antiga descartada ao trocar o filtro (`switchMap`); filtros lidos da URL ao abrir; valor desconhecido
      ignorado sem erro; "Limpar filtros" e lista vazia com filtros
- [x] T020 [P] [US2] Em `e2e/backoffice/reports.spec.ts` (filtros): status e prioridade combinados, "Atribuídas a mim"
      (Gestora com atribuídas no simulador) e "Vencidas"; recarregar mantém; voltar do navegador desfaz o último filtro;
      endereço com `status=QUALQUER` abre sem o filtro; a URL nunca leva protocolo nem texto do relato

### Implementação

- [x] T021 [US2] Filtros em `REPORTS/report-inbox-page.ts` (seção "Filtros" com selects nativos e checkboxes,
      `report-filters.ts`, navegação com `queryParams`, R2)
- [x] T022 [US2] Pendência do filtro por categoria registrada em `docs/tarefas/06-backoffice-caixa-e-detalhe.md`
      (BREP-01) e em `docs/tarefas/README.md`, com a rota de categorias legível por `reports.list` como dependência da
      API (R3)

**Checkpoint**: US1 e US2 funcionam juntas; o recorte sobrevive a recarga e ao histórico.

---

## Phase 5: User Story 3 - Ler o relato de uma denúncia (Priority: P1)

**Goal**: detalhe só de leitura com metadados, relato e aviso de identificação, descartado ao sair.

**Independent Test**: abrir pela caixa e pelo endereço, conferir relato e campos ausentes, sair e voltar, abrir como DPO
(spec, US3).

### Testes (escrever antes e ver falhar)

- [x] T023 [P] [US3] `REPORTS/report-detail-page.spec.ts`: metadados e relato com campos ausentes como "Não informado";
      texto com marcação exibido como texto; aviso de identificação sem dados; nenhum botão além de "Voltar para a caixa";
      foco no título; `ReportDetailState` vazio depois de destruir o componente; título da rota sem protocolo; texto
      vazio como "Não informado"; "Voltar para a caixa" com os filtros do estado da navegação e sem estado vai a
      `/denuncias`
- [x] T024 [P] [US3] Em `e2e/backoffice/reports.spec.ts` (detalhe): abrir pela caixa, conferir o relato máximo legível
      em 320 px (só a tabela rola, nunca a página), voltar com os filtros e o foco no link do protocolo de origem; abrir
      como DPO sem botões de ação; sair do detalhe e conferir que o texto do relato
      não está mais no DOM; guardas de privacidade com protocolo e trecho do relato rastreados (URL, título, armazenamento
      e console); axe em claro e escuro

### Implementação

- [x] T025 [US3] `REPORTS/report-detail.state.ts` (`ScreenState<ReportDetail>`, R5)
- [x] T026 [US3] `REPORTS/report-detail-page.ts`: substitui o placeholder (sem abas, R12); busca a cada abertura,
      seções "Dados da denúncia" e "Relato" em `dl`, aviso de identificação, "Voltar para a caixa" com os filtros do
      estado da navegação; na caixa, filtros e id de origem no estado ao abrir o detalhe e foco de volta no link do
      protocolo de origem (contracts/report-screens.md)
- [x] T027 [US3] `e2e/backoffice/routes.ts`: `/denuncias/:id` com uma denúncia do simulador nos testes de rotas,
      layout e axe

**Checkpoint**: caixa e detalhe completos no simulador (MVP desta feature).

---

## Phase 6: User Story 4 - Denúncia inexistente, fora do alcance ou expurgada (Priority: P2)

**Goal**: mesma mensagem para inexistente, fora do escopo e id malformado; mensagem própria para expurgada.

**Independent Test**: abrir pelo endereço uma inexistente, uma fora do escopo (Analista) e a expurgada (spec, US4).

### Testes (escrever antes e ver falhar)

- [x] T028 [P] [US4] Em `REPORTS/report-detail-page.spec.ts`: 404 e 400 com a mesma mensagem e sem snackbar; 410 com a
      mensagem de expurgo; 503/500 com "Tentar de novo" e nenhum dado parcial
- [x] T029 [P] [US4] Em `e2e/backoffice/reports.spec.ts`: inexistente e fora do escopo (Analista) com textos idênticos
      (comparação do conteúdo principal); id malformado; expurgada; detalhe com `reportDetail: unavailable`

### Implementação

- [x] T030 [US4] Estados `not-found`, `shredded` e `error` em `REPORTS/report-detail-page.ts`, com `errorCodes` para
      `REPORT_SHREDDED` (R6)

**Checkpoint**: todas as histórias funcionam no simulador.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T031 e2e contra a API real no teste da equipe, `e2e/backoffice-api/users.spec.ts` (R11, correção A1): a pessoa
      criada passa a ser Gestora de compliance; depois do primeiro acesso, passo novo com a denúncia enviada pela rota
      pública do portal, caixa filtrada por "Recebida" até achar o protocolo e detalhe com o relato; a mesma e única
      entrada da Administradora e a desativação no fim (também em falha). Contar as entradas por conta numa execução de
      `npm run e2e:api` (no máximo 8 a cada 15 minutos), rodar `source ~/.e2e-canal && npm run e2e:api` uma vez e
      registrar resultado e contagem em `docs/validacoes/caixa-detalhe.md`
- [ ] T032 [P] Medir o bundle (inicial do backoffice sem crescimento; chunks da caixa e do detalhe) e registrar em
      `docs/validacoes/bundle.md`
- [ ] T033 [P] Atualizar `AGENTS.md` (entrada `@canal/shared/api/admin/reports`, contas e cenários de denúncias do
      simulador) e `README.md` (telas implementadas, contas `gestora` e `dpo`)
- [ ] T034 [P] Marcar os critérios de BREP-01, BREP-02 e BREP-06 em `docs/tarefas/06-backoffice-caixa-e-detalhe.md`,
      com nota no filtro por categoria e na parte de conflito de interesse
- [ ] T035 Verificação final do `quickstart.md`, cada checagem em separado: `lint`, `lint:rules`, `test`,
      `test:scripts`, `build`, `check:build`, `check:styles`, `api:check` e `e2e` (Chromium)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependência.
- **Foundational (Phase 2)**: depende do Setup (T001 para tipos e serviço; T002 para T004). Bloqueia as histórias.
- **US1 (Phase 3)**: depende da Foundational.
- **US2 (Phase 4)**: depende da US1 (mesma página e mesmo spec).
- **US3 (Phase 5)**: depende da Foundational; o "voltar com os filtros" (T026) depende da US2.
- **US4 (Phase 6)**: depende da US3 (mesma página).
- **Polish (Phase 7)**: depende das histórias.

### Within Each User Story

- Testes escritos antes e vistos falhando; implementação depois; checkpoint verde antes da próxima fase.
- T016, T021 mexem em `report-inbox-page.ts`; T026 e T030 em `report-detail-page.ts`: em sequência.
- T015, T020, T024 e T029 mexem em `e2e/backoffice/reports.spec.ts`: em sequência.

### Parallel Opportunities

- T001 e T002; T003 a T007; T009, T010, T011 e T013.
- Depois da Foundational, US1 e US3 podem andar em paralelo (arquivos diferentes), exceto o T026, que espera a US2.
- T032, T033 e T034.

---

## Parallel Example: Foundational

```text
Task: "T003 Testes do simulador em tools/mock-api/reports.test.mjs"
Task: "T004 Teste de contrato em tools/mock-api/reports-contract.test.mjs"
Task: "T005 Testes de REPORTS/reports.api.spec.ts"
Task: "T006 Testes de REPORTS/report-labels.spec.ts e REPORTS/report-filters.spec.ts"
```

## Parallel Example: User Story 1

```text
Task: "T014 REPORTS/report-inbox-page.spec.ts"
Task: "T015 e2e/backoffice/reports.spec.ts (caixa)"
```

---

## Implementation Strategy

### MVP First

1. Setup e Foundational.
2. US1 (caixa) e checkpoint.
3. US3 (detalhe) e checkpoint: a equipe já lê denúncias.

### Incremental Delivery

1. US1 → US2 (filtros) → US3 → US4, cada uma com o próprio commit e checkpoint verde.
2. Polish: API real, bundle, documentação e verificação final.

---

## Notes

- Nada de relato em URL, título, armazenamento ou console; o teste falha se acontecer.
- O front não calcula prazo, vencimento nem escopo: usa o que a API envia (princípio III).
- Commits em português, Conventional Commits, um por fase ou história.
