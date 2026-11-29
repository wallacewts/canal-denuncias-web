# Tasks: Ajustes pendentes (feature 013)

**Input**: `specs/013-pending-adjustments/` (spec, plan, research, data-model, contracts, quickstart)

**Tests**: testes primeiro em cada história (regra do repositório).

## Phase 1: Setup

- [x] T001 Sincronizar contratos e regerar o cliente (`npm run api:sync`, `npm run api:generate`), ajustar o simulador
      ao campo `identity` do envio (`tools/mock-api/server.mjs` e testes) e commitar à parte (feito antes do specify,
      commit `f4713ee`)
- [x] T002 Medir o bundle inicial de referência (`main-*.js`: portal 394.109 bytes, backoffice 369.224 bytes)

## Phase 2: Foundational

Nenhuma tarefa bloqueante: as três histórias são independentes.

## Phase 3: User Story 1 - Aviso de privacidade preenchido (P1)

**Goal**: aviso sem espaço reservado, com dados de exemplo e prazos da API.

**Independent Test**: `/privacidade` sem "[a preencher"; prazos 180, 365 e 1.825 dias.

- [x] T003 [P] [US1] Teste: `pendingFields(PRIVACY_NOTICE)` vazio e espaço reservado ainda testado com dado nulo
      explícito em `projects/portal/src/app/features/privacy/privacy-notice.content.spec.ts`
- [x] T004 [P] [US1] Teste: espaço reservado com dado nulo explícito e valores de exemplo na tela em
      `projects/portal/src/app/features/privacy/privacy-notice-content.spec.ts`
- [x] T005 [P] [US1] E2E: aviso sem espaço reservado, com "1.825 dias" e "Empresa Exemplo Ltda." em
      `e2e/portal/institutional.spec.ts`
- [x] T006 [US1] Preencher os 8 dados em `projects/portal/src/app/features/privacy/privacy-notice.content.ts` (valores de
      `data-model.md`) e atualizar o comentário do arquivo
- [x] T007 [US1] Registrar dados de demonstração e origem dos prazos em `docs/validacoes/aviso-de-privacidade.md`;
      atualizar a pendência em `docs/tarefas/04-portal-paginas-institucionais.md`, `README.md` e a regra do aviso em
      `AGENTS.md`

## Phase 4: User Story 2 - Regra única do 429 (P2)

**Goal**: uma só implementação, na lib, por `@canal/shared/rate-limit`, sem mudar textos nem o bundle inicial.

**Independent Test**: testes da lib e das telas verdes; `check:build` verde; bundle inicial ≤ referência.

- [x] T008 [US2] Teste da regra única (casos do portal e do backoffice, com `waitMs` e a abertura das mensagens) em
      `projects/shared/src/lib/http/too-many-attempts.spec.ts`
- [x] T009 [US2] Implementar `tooManyAttempts` e `TOO_MANY_MESSAGES_LEAD` em
      `projects/shared/src/lib/http/too-many-attempts.ts` e exportar pela entrada nova `projects/shared/src/rate-limit.ts`
      (`@canal/shared/rate-limit` no `tsconfig.json`)
- [x] T010 [US2] Portal: importar de `@canal/shared/rate-limit` em
      `projects/portal/src/app/features/tracking/tracking-access-page.ts` e `tracking-messages.ts`; remover
      `features/tracking/too-many-attempts.ts` e o spec
- [x] T011 [US2] Backoffice: `AttemptsWait` usa a regra da lib em
      `projects/backoffice/src/app/features/auth/too-many-attempts.ts`; o spec fica só com a `AttemptsWait`
- [x] T012 [US2] Build com estatísticas, `check:build` e comparação do bundle inicial com T002; atualizar as menções em
      `AGENTS.md`

## Phase 5: User Story 3 - E2E do rascunho estável (P3)

**Goal**: causa da falha encontrada e corrigida, ou intermitência registrada com evidência.

**Independent Test**: `new-report-draft.spec.ts` com `--repeat-each=10` 100% verde.

- [x] T013 [US3] Rodar `e2e/portal/new-report-draft.spec.ts` com `--repeat-each=10` (portal, Chromium, simulador, pela
      trava) e analisar falhas (trace, log)
- [x] T014 [US3] Corrigir a causa no teste ou no app, se reproduzida, e repetir até 10 de 10 verdes (não reproduzida em
      247 execuções; nada a corrigir, ver T015)
- [x] T015 [US3] Registrar a investigação em `docs/validacoes/e2e-intermitencia.md` (rodadas, resultado, causa ou o que
      observar)

## Phase 6: Polish

- [x] T016 Checagens em separado: lint, lint:rules, test, test:scripts, build, check:build, check:styles, api:check
- [x] T017 `npm run e2e` completo (Chromium, pela trava)
- [x] T018 Marcar as tarefas e commitar por história, com pathspec explícito

## Dependencies

- US1, US2 e US3 são independentes; T012 depende de T009–T011; T014 depende de T013; Polish depois das três.

## Parallel Example

- T003, T004 e T005 em paralelo (arquivos diferentes); T013 (e2e em segundo plano) em paralelo com US1 e US2.

## Implementation Strategy

MVP: US1 (decisão do usuário). Depois US2 e US3, um commit por história.
