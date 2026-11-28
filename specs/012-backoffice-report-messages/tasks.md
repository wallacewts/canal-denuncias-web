---
description: 'Tarefas da feature 012: mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe'
---

# Tasks: Mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe

**Input**: Design documents from `specs/012-backoffice-report-messages/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`message-screens.md`,
`mock-messages-api.md`), quickstart.md

**Tests**: obrigatórios para as regras de privacidade e permissão (constituição, princípio VI), escritos antes da
implementação e vistos falhando; unitários de serviço, filtros, painel, diálogo e páginas; e2e no simulador e na API
real (FR-015).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes)
- `REPORTS/` = `projects/backoffice/src/app/features/reports/`; `CASE/` = `REPORTS/case/`

> Nenhum `api:sync` nesta feature: o contrato atual já tem as rotas; o da API está com trabalho não commitado das
> features 013 a 015 (research, abertura).

---

## Phase 1: Setup

- [ ] T001 Entradas do cliente gerado: `staff-messages-controller-list`/`send` e `case-admin-controller-blockable` em
      `projects/shared/src/api/admin-case.ts`; `report-categories-controller-list` em
      `projects/shared/src/api/admin-reports.ts` (R1)

## Phase 2: Foundational

### Testes (antes, vendo falhar)

- [ ] T002 [P] Testes do simulador em `tools/mock-api/staff-messages.test.mjs` (contracts/mock-messages-api.md):
      habilidade e escopo por rota (DPO lê e não envia, Analista não atribuída 404, Analista sem `reports.triage` 403 em
      bloqueáveis), ordem e cursor, marcação de lidas só para quem trata, envio 201/400 sem eco/409/410, 503 com
      `caseWrite: unavailable`, bloqueáveis (perfis, sem bloqueados, a própria Gestora), categorias (desativada
      incluída, 403 sem `reports.list`), cenários `staffMessages` e `reportCategories`, e `REPORTER_MESSAGE` (unmet,
      400 `REPORTER_MESSAGE_REQUIRED`, some depois do envio); ajustar `tools/mock-api/case.test.mjs` à mensagem exigida
- [ ] T003 [P] Contrato em `tools/mock-api/staff-messages-contract.test.mjs`: respostas e erros das quatro rotas contra
      `openapi/admin.json` (`schema.mjs`), e o detalhe com `REPORTER_MESSAGE` no schema
- [ ] T004 [P] Testes em `REPORTS/case.api.spec.ts` (`messages` com `limit=100` e `after`, `sendMessage`, `blockable`,
      contextos 400/404/410 e 400/404/409/410), `REPORTS/reports.api.spec.ts` (`categories`, `categoryId` na lista),
      `REPORTS/case-messages.spec.ts` (`classifyMessageError`) e `REPORTS/report-filters.spec.ts` (`categoryId` só UUID)

### Implementação

- [ ] T005 Simulador: `tools/mock-api/staff-messages.mjs`, rotas em `tools/mock-api/case.mjs`, `REPORTER_MESSAGE` em
      `tools/mock-api/case-rules.mjs`, categorias e conversa semeada em `tools/mock-api/reports.mjs` (R9); T002 e T003
- [ ] T006 Tipos em `REPORTS/case.types.ts` e `REPORTS/reports.types.ts`; `CaseApi` e `ReportsApi`; `classifyMessageError`;
      filtros com `categoryId` (R2, R3, R6, R7); T004
- [ ] T007 `e2e/support/mock-api.ts`: tipos dos cenários `staffMessages` e `reportCategories` (edição pontual)

## Phase 3: User Story 1 - Mensagens (P1) 🎯 MVP

- [ ] T008 [P] [US1] Testes de `CASE/messages-panel.spec.ts`: carga só com a aba ativa, ordem, autor, leitura só nas da
      equipe, vazia, erro, "Atualizar" com contagem de novas, "Carregar mais", cursor recusado, campo só com `canWrite`
      e não encerrada, aviso de anonimato, validação, envio (emite `refresh`), recusas 400/409 (rascunho mantido, botão
      desligado)/404/410/503, clique duplo
- [ ] T009 [P] [US1] Testes em `REPORTS/report-detail-page.spec.ts`: aba "Mensagens" na segunda posição, `canWrite`
      por `reports.treat`, resultado `refresh` (relê, aplica o estado sem "carregando", anuncia, 404 → `gone`)
- [ ] T010 [US1] `CASE/case-result.ts` (`refresh`), `CASE/messages-panel.ts` e a aba em `REPORTS/report-detail-page.ts`
      (R4, R5); T008 e T009
- [ ] T011 [US1] e2e `e2e/backoffice/messages.spec.ts` (Gestora envia e libera "Aguardar o denunciante"; DPO sem campo;
      encerrada; atualizar; carregar mais; 503 com o texto mantido; privacidade com `trackSensitive`; axe claro/escuro e
      320 px) e `e2e/backoffice/case.spec.ts` (mensagem antes de aguardar, pela aba)

## Phase 4: User Story 2 - Filtro por categoria (P2)

- [ ] T012 [P] [US2] Testes em `REPORTS/report-inbox-page.spec.ts`: opções (desativada marcada), troca grava
      `categoryId`, desconhecida, falha das categorias com a lista funcionando
- [ ] T013 [US2] Filtro em `REPORTS/report-inbox-page.ts` (R7); T012
- [ ] T014 [US2] e2e em `e2e/backoffice/reports.spec.ts`: filtrar, endereço, volta do detalhe, limpar, falha

## Phase 5: User Story 3 - Bloqueio de toda a equipe (P2)

- [ ] T015 [P] [US3] Testes em `CASE/conflict-dialogs.spec.ts`: lista de `blockable` com perfis, aviso da responsável e
      de si mesma, lista vazia
- [ ] T016 [US3] `CASE/block-dialog.ts` com `blockable`, perfis e aviso (R8); T015
- [ ] T017 [US3] e2e em `e2e/backoffice/case.spec.ts`: bloquear o DPO; aviso ao escolher a si mesma

## Phase 6: Polish

- [ ] T018 [P] Design system: `docs/design-system/components/CaseMessages/` (README e preview) e a lista do README do
      design system (edição pontual) (R11)
- [ ] T019 [P] Documentação: `AGENTS.md`, `README.md`, `docs/tarefas/06-backoffice-caixa-e-detalhe.md`,
      `docs/tarefas/README.md` (pontos 6 e 10), `docs/tarefas/07-*.md` se citar a mensagem; edições pontuais
- [ ] T020 Checagens em separado: lint, lint:rules, unitários, test:scripts, build, check:build (bundle em
      `docs/validacoes/bundle.md`), check:styles, api:check e e2e no simulador (com a trava)
- [ ] T021 e2e real em `e2e/backoffice-api/users.spec.ts`: mensagem pela aba no passo da Gestora (no lugar do
      `fetch`), filtro por categoria no passo da caixa, a própria Gestora na lista de bloqueio; rodar uma vez no fim com o
      comando da trava e registrar em `docs/validacoes/` (R10)

## Dependencies

Setup → Foundational → US1, US2, US3 (independentes entre si) → Polish. T011 e T017 mexem no mesmo
`e2e/backoffice/case.spec.ts` (em sequência).
