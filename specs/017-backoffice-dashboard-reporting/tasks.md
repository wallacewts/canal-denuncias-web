---
description: 'Tarefas da feature 017: painel por perfil e relatórios agregados no backoffice'
---

# Tasks: Painel por perfil e relatórios agregados no backoffice

**Input**: Design documents from `specs/017-backoffice-dashboard-reporting/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`dashboard-screen.md`,
`reporting-screens.md`, `mock-reporting-api.md`), quickstart.md

**Tests**: obrigatórios para cada regra de privacidade, segurança e permissão (constituição, princípio VI), escritos
antes da implementação e vistos falhando. Os demais seguem a spec (unitários de regras, serviços, componentes e
páginas; e2e de cada história no simulador; e2e real no fim).

**Organization**: tarefas agrupadas por user story, para cada uma ser implementada e testada sozinha.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US4)
- Caminhos a partir da raiz do repositório; `DASH/` = `projects/backoffice/src/app/features/dashboard/`,
  `REPT/` = `projects/backoffice/src/app/features/reporting/`

> A US1 usa só a caixa (REP-03, já no cliente gerado) e pode ser implementada antes da API publicar os relatórios. As
> US2 a US4 só começam depois de T009 (rotas no `openapi/admin.json` commitado da API, `api-sync`, `api:generate`,
> commit separado). Todo comando npm roda no container (`docker compose -f docker-compose.dev.yml run --rm workspace
npm ...`). Arquivos compartilhados (`tsconfig.json`, `tools/mock-api/server.mjs`, `e2e/support/mock-api.ts`,
> `e2e/backoffice-api/users.spec.ts`, `AGENTS.md`, `README.md`, `docs/tarefas/*`, `docs/validacoes/bundle.md`): reler
> logo antes de editar e fazer só edições pontuais. Rotas, menu, guard e `staff-session` não mudam.

---

## Phase 1: Setup (US1)

- [x] T001 Conferir que nada muda em `app.routes.ts` (`/painel` sem permissão, `/relatorios` com `dashboard.read`,
      ambos `loadComponent`) e que a caixa já entende `status`, `assignedTo=me` e `overdue` na query string
      (`report-filters.ts`); anotar em research.md se algo divergir

---

## Phase 2: User Story 1 - Painel inicial com a própria caixa (Priority: P1) 🎯 MVP

**Goal**: cartões por permissão com contagem de uma página da caixa e atalhos para a caixa filtrada.

**Independent Test**: simulador com Analista, Gestora, DPO e Administradora; cartões, números, "100 ou mais",
atalhos, falha de um cartão e axe.

### Tests for User Story 1 ⚠️

- [x] T002 [P] [US1] `DASH/dashboard-cards.spec.ts`: `cardsFor` por permissão (treat → atribuídas; triage →
      aguardando triagem e vencidas; os dois → três cartões na ordem; nenhum → lista vazia; `dashboard.read` só liga o
      atalho de relatórios); filtros de cada cartão; `countOf`/`overdueOf` com e sem próxima página (100 + cursor →
      "100 ou mais"; todos vencidos com cursor → "100 ou mais"); `countText` pt-BR; nenhuma função devolve dado do item
      além de contagem
- [x] T003 [P] [US1] `DASH/dashboard.api.spec.ts`: `page(filters)` chama `GET api:/admin/v1/reports` com `limit=100` e
      só os filtros do cartão (`HttpTestingController`), sem `API_CALLER_HANDLES` de status
- [x] T004 [P] [US1] `DASH/dashboard-card.spec.ts`: carregando com `role="status"`; pronto com número, frase e link
      com `queryParams`; zero com "Nada pendente aqui."; complemento das vencidas com o link próprio; falha com a frase
      e "Tentar de novo" emitindo `retry`
- [x] T005 [US1] `DASH/dashboard-page.spec.ts`: cartões pelas permissões do `StaffSession` (falso); uma consulta por
      cartão, em paralelo; falha de um cartão não afeta os outros e "Tentar de novo" refaz só ele; sem permissões, a
      orientação e nenhuma requisição; atalho "Ver relatórios" só com `dashboard.read`; nenhum
      protocolo do simulado no DOM

### Implementation for User Story 1

- [x] T006 [P] [US1] `DASH/dashboard-cards.ts` (`cardsFor`, `countOf`, `overdueOf`, `countText`) e
      `DASH/dashboard.api.ts` (`reportsAdminControllerList` com `limit: 100`) (R1, R2)
- [x] T007 [US1] `DASH/dashboard-card.ts` e `DASH/dashboard-page.ts` (substitui o placeholder; `PageHeader`,
      `LoadingState`, `EmptyState`, `RouterLink`, tokens), conforme contracts/dashboard-screen.md
- [x] T008 [US1] e2e `e2e/backoffice/dashboard.spec.ts` no simulador: Analista com denúncias (número e vencidas,
      atalho leva a `/denuncias?assignedTo=me` com a lista filtrada), Gestora (três cartões, atalhos `status=RECEIVED`
      e `overdue=true`), DPO (só "Ver relatórios"), Administradora (orientação), cartão com falha (cenário `reports:
error`, se não derrubar a tela) e axe em claro e escuro; conferir que os e2e que abrem `/painel` (a11y, layout,
      design-tokens, session-expiry, guards) continuam verdes

**Checkpoint**: US1 completa; checagens parciais; relatório curto da P1 (sem esperar resposta).

---

## Phase 3: Foundational dos relatórios (bloqueia US2 a US4)

- [x] T009 Esperar as rotas: `git -C ../canal-denuncias-api log --oneline -- openapi/admin.json` e os caminhos
      `/api/admin/v1/reporting/*` no arquivo (laço de 3 a 5 minutos, até 2 horas; depois disso, reportar). Com elas:
      `docker compose -f docker-compose.dev.yml run --rm api-sync`, `npm run api:generate`, conferir os nomes das
      funções e o tipo do corpo do CSV; commit separado só com `openapi/` e `projects/shared/src/lib/api/generated/`
- [x] T010 Entrada `@canal/shared/api/admin/reporting` em `projects/shared/src/api/admin-reporting.ts` (as 3 funções
      `reporting-*`, do arquivo de cada uma) e caminho em `tsconfig.json` (pontual); ajustar data-model.md e
      contracts/ aos nomes gerados (R3)
- [x] T011 [P] `REPT/reporting.types.ts` (tipos derivados: resumo, série, célula, mediana, parâmetros) e
      `REPT/reporting.testing.ts` (fábricas com `"<3"`, `0` e mediana nula)
- [x] T012 [P] Testes primeiro: `REPT/reporting-values.spec.ts` (`countText` com número, `"<3"`, outro;
      `durationText` com nulo, minutos, horas, dias; `groupLabel` exaustivo sobre status, tipo e desfecho do contrato e
      fallback; `monthLabel`) e `REPT/reporting-period.spec.ts` (padrão de 30 dias no fuso de São Paulo, inclusive na
      virada do dia em UTC; URL válida e inválida; invertido; 366 e 367 dias; `toApiParams`)
- [x] T013 Implementar `REPT/reporting-values.ts` e `REPT/reporting-period.ts` (R4, R5)
- [x] T014 [P] Testes primeiro: `REPT/reporting.api.spec.ts` (`summary(period)` com `from`/`to` e `handles(400)`;
      `monthly()` com `months=12`; `exportCsv(period)` devolve `Blob` com `text/csv`, seja o corpo gerado `Blob` ou
      texto)
- [x] T015 Implementar `REPT/reporting.api.ts` (R3, R7)
- [x] T016 [P] Simulador, testes primeiro: `tools/mock-api/reporting.test.mjs` (401, 403 sem `dashboard.read`,
      validação de período e `months`, parâmetro desconhecido, cenários, `no-store`, CSV com BOM e cabeçalho,
      estatísticas) e `tools/mock-api/reporting-contract.test.mjs` (respostas de cada cenário contra
      `openapi/admin.json` com `loadContract`)
- [x] T017 Implementar `tools/mock-api/reporting.mjs` e ligar no `tools/mock-api/server.mjs` (cenários `reporting`,
      `monthly`, `reportingExport`; edição pontual), conforme contracts/mock-reporting-api.md; tipos dos cenários em
      `e2e/support/mock-api.ts` (pontual) (R8)

---

## Phase 4: User Story 2 - Indicadores do período (Priority: P2)

**Goal**: período na URL e indicadores agregados com supressão.

**Independent Test**: simulador com Gestora, DPO e Auditora; período padrão, tabelas, "Menos de 3", troca e validação
de período, vazio e falha; Analista e Administradora sem acesso.

### Tests for User Story 2 ⚠️

- [x] T018 [P] [US2] `REPT/reporting-period-form.spec.ts`: valores iniciais do período aplicado; erros de data
      inválida, invertida e mais de 366 dias anunciados e sem emitir; emite o período válido
- [x] T019 [P] [US2] `REPT/reporting-summary.spec.ts`: destaques (total, vencidas, medianas com amostra e nula);
      quatro tabelas com `caption` e rótulos; categoria desativada marcada; "Menos de 3" em toda célula suprimida;
      **nenhum número no DOM que não esteja na resposta** (varre o texto e compara com os valores da fábrica)
- [x] T020 [US2] `REPT/reporting-page.spec.ts` (parte dos indicadores): sem período na URL usa o padrão; período da
      URL vai para a API; aplicar navega com `from`/`to`; resposta antiga descartada; vazio; 400 com a mensagem do
      período; falha com "Tentar de novo"

### Implementation for User Story 2

- [x] T021 [P] [US2] `REPT/reporting-period-form.ts` (Reactive Form tipado, `input type="date"` com `matInput`,
      `FormFieldError`)
- [x] T022 [P] [US2] `REPT/reporting-summary.ts` (destaques em `dl` e tabelas no padrão Tabela de dados)
- [x] T023 [US2] `REPT/reporting-page.ts` (substitui o placeholder; `queryParamMap` → `switchMap` dos indicadores),
      conforme contracts/reporting-screens.md
- [x] T024 [US2] e2e `e2e/backoffice/reporting.spec.ts` (indicadores): Gestora com o padrão, tabela e "Menos de 3"
      (cenário `suppressed`), troca de período na URL e recarregar, validação, vazio, falha; DPO e Auditora entram;
      Analista sem item no menu e com acesso negado pelo endereço; axe em claro e escuro

---

## Phase 5: User Story 3 - Série mensal em gráfico e tabela (Priority: P3)

**Independent Test**: gráfico e tabela com os mesmos números, mês suprimido sem barra, falha isolada, CSP sem
violação.

- [x] T025 [P] [US3] `REPT/monthly-chart.spec.ts` (testes primeiro): 12 meses × 2 barras; altura proporcional ao
      maior valor numérico; mês `"<3"` sem `rect` e com "Menos de 3"; `svg` com `role="img"`, `title` e `desc`; tabela
      com os mesmos textos do gráfico mês a mês; nenhum atributo `style` no componente renderizado
- [x] T026 [US3] `REPT/monthly-chart.ts` (SVG próprio, R6) e o bloco da série no `REPT/reporting-page.ts` (uma consulta
      ao abrir, "Tentar de novo", falha isolada); casos na `reporting-page.spec.ts`
- [x] T027 [US3] e2e em `e2e/backoffice/reporting.spec.ts`: gráfico e tabela com os mesmos números, cenário
      `monthly: suppressed`, `monthly: error` com indicadores visíveis, troca de período sem nova consulta da série
      (estatísticas), 320 px sem rolagem da página

---

## Phase 6: User Story 4 - Exportar o período em CSV (Priority: P4)

- [x] T028 [US4] Testes primeiro em `REPT/reporting-page.spec.ts`: exporta o período aplicado (não o rascunho), nome
      `indicadores-FROM-a-TO.csv` via `downloadFile` (espiado), botão `disabled` e "Exportando…", anúncio "Arquivo
      exportado.", 400 e falha com as mensagens, destruição cancela
- [x] T029 [US4] Exportação no `REPT/reporting-page.ts` (R7)
- [x] T030 [US4] e2e em `e2e/backoffice/reporting.spec.ts`: `page.waitForEvent('download')` com nome e conteúdo (BOM e
      cabeçalho), período aplicado nas estatísticas do simulador, `reportingExport: error`

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T031 [P] Design system: `docs/design-system/components/Dashboard/` e `ReportingCharts/` (README e preview) e a
      lista de componentes no `docs/design-system/README.md` (R10)
- [x] T032 [P] `docs/validacoes/relatorios.md` (contagem do painel, supressão sem contas, gráfico em SVG próprio e a
      divergência do backlog: biblioteca e percentual dentro do prazo)
- [x] T033 [P] Documentação: `docs/tarefas/11-backoffice-dashboard-e-relatorios.md` (critérios marcados, com a
      divergência do percentual), `AGENTS.md` (regra da feature) e `README.md` (telas e simulador) — pontuais, relendo
- [x] T034 Bundle: `npm run build`, `npm run check:build`; registrar em `docs/validacoes/bundle.md` que o inicial do
      backoffice não cresceu e os chunks do painel e dos relatórios
- [ ] T035 Checagens, cada uma em separado: `lint`, `format:check`, `lint:rules`, `npm test`, `test:scripts`, `build`,
      `check:build`, `check:styles`, `api:check` e o e2e no simulador (só Chromium, pela trava `web-e2e.lock`)
- [ ] T036 e2e real: passo em `e2e/backoffice-api/users.spec.ts` com a pessoa criada (Gestora + Analista + Auditora,
      com `dashboard.read`), no contexto dela e antes de qualquer mudança que lhe tire o perfil: painel com os cartões,
      relatórios com indicadores e série, exportação baixada; sem nova entrada da Administradora; rodar uma vez, na
      trava, respeitando os 15 minutos do `e2e-api.last` e com `touch` no fim
      — rodado uma vez em 2026-11-29: o teste da equipe parou antes do passo novo, no passo dos anexos da feature 015
      (envio de anexo da API de dev recusado; portal com 503 no envio de anexo e de mensagem com anexo), fora desta
      feature. O passo do painel e dos relatórios não chegou a rodar; repetir quando a API de dev estiver saudável

---

## Dependencies & Execution Order

- **US1 (T001–T008)**: não depende da API nova.
- **Foundational (T009–T017)**: T009 espera a API; T010 depende de T009; T011 depende de T010; T012–T017 dependem de
  T011 (T016/T017 dependem só de T009, pelo `admin.json`).
- **US2 (T018–T024)**: depende da Foundational. **US3 (T025–T027)** e **US4 (T028–T030)**: dependem de T023.
- **Polish (T031–T036)**: depois das histórias; T036 é a última rodada e só uma vez.

### Parallel Opportunities

- T002, T003, T004 juntos; T012, T014, T016 juntos; T018, T019 juntos; T021, T022 juntos; T031, T032, T033 juntos.

## Implementation Strategy

1. US1 completa → checagens parciais → relatório curto (MVP).
2. Esperar a API (T009) → Foundational → US2 → US3 → US4.
3. Polish, checagens completas, e2e real uma vez, relatório final.
