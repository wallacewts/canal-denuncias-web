---
description: 'Tarefas da feature 008: tratativa do caso no backoffice'
---

# Tasks: Tratativa do caso no backoffice

**Input**: Design documents from `specs/008-backoffice-case-handling/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`case-screens.md`, `mock-case-api.md`),
quickstart.md

**Tests**: obrigatórios para cada regra de privacidade, segurança e permissão (constituição, princípio VI), escritos
antes da implementação e vistos falhando. Os demais seguem a spec (unitários de serviço, rótulos, mensagens, diálogos,
painéis e páginas; e2e dos fluxos no simulador e na API real, FR-024).

**Organization**: tarefas agrupadas por user story, para cada uma ser implementada e testada sozinha.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US7)
- Caminhos a partir da raiz do repositório; `REPORTS/` = `projects/backoffice/src/app/features/reports/`;
  `CASE/` = `REPORTS/case/`

> O contrato da API já foi sincronizado e o cliente regerado no setup (commit `5a2bdab`: `npm run api:sync`,
> `npm run api:generate`, detalhe simulado e dado de teste com os três campos novos em valores neutros).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: entrada do cliente gerado da tratativa.

- [x] T001 Entrada `@canal/shared/api/admin/case` em `projects/shared/src/api/admin-case.ts` (as 12 funções
      `case-admin-controller-*` e `case-notes-controller-*`, importadas do arquivo de cada rota) e caminho em
      `tsconfig.json`; conferir `npm run api:check` e o `check:build` (nenhuma função nova no bundle inicial) (R1)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos, serviço, estado do caso, rótulos, mensagens, simulador e a nova estrutura do detalhe (bloco da
tratativa e abas) que todas as histórias usam.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever antes e ver falhar)

- [x] T002 [P] Testes do simulador em `tools/mock-api/case.test.mjs` (contracts/mock-case-api.md): habilidade por rota
      (403 para Analista nas rotas da Gestora e para o DPO nas escritas); `allowedTransitions` por perfil e status (DPO
      vazio; `unmet: ['ASSIGNEE']` sem responsável); 400 com os quatro códigos e validação sem eco; 409
      `INVALID_TRANSITION` e `REPORT_CHANGED` (com `from` diferente); prazos, encerramento, expurgo e desfecho gravados;
      atribuição (elegíveis, troca, `REPORT_CLOSED`, `ASSIGNEE_NOT_ELIGIBLE`, `ASSIGNEE_BLOCKED`); bloqueio (desfaz a
      atribuição, 204 em si mesma, 404 em tudo e fora da caixa para a bloqueada, `ALREADY_BLOCKED`, `NOT_BLOCKED`,
      `BLOCK_TARGET_INVALID`); autodeclaração 204; notas (DPO lê e não escreve, cursor, 400); linha do tempo coerente
      com as escritas; 410 nas rotas que cifram; cenários `caseWrite`, `notes` e `unmet`; nenhum texto livre em log
- [x] T003 [P] Teste de contrato em `tools/mock-api/case-contract.test.mjs`: respostas 200/201 e erros 400, 403, 404,
      409 e 410 das 12 rotas cabem nos schemas de `openapi/admin.json` (reaproveitando `schema.mjs`), e o detalhe com
      `allowedTransitions` reais continua cabendo no schema (`reports-contract.test.mjs`)
- [x] T004 [P] Testes de `REPORTS/case.api.spec.ts`: cada método chama a rota e o corpo certos (transição sempre com
      `from`; `DELETE /assignee` sem corpo; notas com `limit=50` e `after`); `API_CALLER_HANDLES` com 400, 404, 409 e 410
      nas escritas e 400, 404 e 410 nas leituras; `block` devolve `null` no 204 e o estado no 201
- [x] T005 [P] Testes de `REPORTS/case-state.spec.ts`: `applyCaseState` copia os 10 campos, mantém relato, protocolo,
      categoria e identidade, recusa id diferente; teste de tipo de que os campos de `ReportCaseState` existem em
      `ReportDetail` com o mesmo tipo
- [x] T006 [P] Testes de `REPORTS/case-labels.spec.ts` e `REPORTS/case-messages.spec.ts`: rótulo de ação para cada
      `ReportStatus` ("Encaminhar para apuração", e "Retomar apuração" quando a origem é `AWAITING_REPORTER`);
      `unmetLabel` para `ASSIGNEE` e `REPORTER_MESSAGE` ("Envie uma mensagem ao denunciante antes.") e
      texto genérico para código desconhecido; texto de cada tipo de evento e de autor, com fallback "Evento
      registrado"; mensagem de cada código de erro do contrato e da validação sem código (R5)

### Implementação

- [x] T007 Tipos derivados em `REPORTS/case.types.ts` (`ReportCaseState`, `CaseTransition`, `TransitionRequirement`,
      `UnmetCondition`, `TransitionBody`, `AssignableUser`, `AccessBlock`, `InternalNote`, `NotesPage`, `HistoryEvent`,
      `HistoryActor`) com `ApiBody<F>` e `$Params` (data-model.md)
- [x] T008 [P] `REPORTS/case.api.ts` (`CaseApi`, pelo cliente gerado, R5 e R10) e `REPORTS/case-state.ts`
      (`applyCaseState`, R2); T004 e T005 verdes
- [x] T009 [P] `REPORTS/case-labels.ts` (`transitionLabel`, `UNMET_LABELS` parcial com `unmetLabel`, `historyLabel`,
      `actorLabel`) e `REPORTS/case-messages.ts` (códigos → mensagens, `caseErrorMessage(error)` com `errorCodes`); T006
      verde
- [x] T010 Simulador em `tools/mock-api/case.mjs` (12 rotas, tabela de transições própria, estado por sessão, linha do
      tempo, bloqueios, notas, cenários), detalhe com `replyDueAt`, `retentionUntil` e `allowedTransitions` reais e
      bloqueio aplicado à caixa e ao detalhe em `tools/mock-api/reports.mjs`, segunda Analista em
      `tools/mock-api/auth.mjs`, ligação em `tools/mock-api/server.mjs`; T002 e T003 verdes
- [x] T011 [P] `e2e/support/mock-api.ts`: segunda Analista em `STAFF`; cenários `caseWrite`, `notes` e `unmet` no
      `MockScenario`
- [x] T012a Testes da nova estrutura do detalhe (escrever antes e ver falhar) em `REPORTS/report-detail-page.spec.ts` e
      `CASE/case-actions.spec.ts`: `dl` da tratativa (status, desfecho, responsável, prioridade, prazo, prazo de resposta,
      encerramento, expurgo, cada um só quando existe); abas "Relato", "Notas internas", "Linha do tempo" e "Conflitos de
      interesse" só com `reports.triage`; aplicar um `ReportCaseState` atualiza a tela sem nova chamada a `detail`;
      `changed` anuncia e recarrega; `gone` (404/410) leva aos estados da 007 e limpa o `ReportDetailState`; os testes da
      007 continuam valendo
- [x] T012b Nova estrutura do detalhe em `REPORTS/report-detail-page.ts` e `CASE/case-actions.ts` (só o `dl`), abas
      (`mat-tab-group` "Seções da denúncia", conteúdo sob demanda, "Notas internas" e "Linha do tempo" vazias por
      enquanto), sinal `caseVersion` e os métodos de aplicar estado, `changed` e `gone`; T012a verde (R6,
      contracts/case-screens.md)

**Checkpoint**: tipos, serviço, rótulos, mensagens e simulador prontos; o detalhe mostra o bloco da tratativa e as abas;
`npm run test:scripts` e os unitários verdes.

---

## Phase 3: User Story 1 - Mudar o status da denúncia (Priority: P1) 🎯 MVP

**Goal**: botões de status pela lista da API, diálogo com os campos exigidos, condição pendente em texto, concorrência
explicada.

**Independent Test**: no simulador, abrir denúncias em cada status como Gestora, Analista e DPO; conferir botões,
diálogos, atualização da tela e recusas (spec, US1).

### Testes (escrever antes e ver falhar)

- [x] T013 [P] [US1] `CASE/transition-dialog.spec.ts`: campos só os de `requires`; desfecho obrigatório com o aviso
      D22; justificativa obrigatória, só espaços como vazia, contador e erro de 2.000 sem `maxlength`; corpo com `from` e
      só os campos exigidos; envio único; 200 fecha com o estado; 400 com código mantém aberto com o texto e a mensagem
      em `role="alert"`; 409 fecha com `changed`; 404/410 fecham com `gone`; 503 mantém aberto
- [x] T014 [P] [US1] Em `CASE/case-actions.spec.ts` e `REPORTS/report-detail-page.spec.ts`: um botão por item de
      `allowedTransitions`, na ordem, e nenhum com a lista vazia (DPO); `unmet` deixa o botão `disabled` com o texto
      ligado por `aria-describedby` (genérico para código desconhecido); resultado aplicado sem nova busca do detalhe
      (uma única chamada a `detail`); anúncio "Status alterado para {status}."; `changed` recarrega e anuncia; prazo de
      resposta e prazo suspenso em `AWAITING_REPORTER`; encerramento e expurgo; foco no título quando o botão some
- [x] T015 [P] [US1] `e2e/backoffice/case.spec.ts` (status): Gestora percorre triagem → apuração (com
      responsável já definido no simulador) → aguardar → retomar → concluir com desfecho e justificativa → arquivar;
      "Encaminhar para apuração" indisponível sem responsável, com o texto; texto genérico com `unmet: unknown`;
      Analista atribuída só com as ações de tratamento; DPO sem botões de status; `caseWrite: changed` explica e mostra
      o estado novo; `caseWrite: unavailable` mantém o diálogo com o texto; justificativa rastreada pelos guardas de
      privacidade (URL, título, armazenamento, console); axe com o diálogo aberto, claro e escuro

### Implementação

- [x] T016 [US1] `CASE/transition-dialog.ts` (R4) e o grupo "Mudar status" em `CASE/case-actions.ts` (R3), ligados à
      página; T013 e T014 verdes
- [x] T017 [US1] Padrão `CaseActions` em `docs/design-system/components/CaseActions/` (README e preview: `dl` da
      tratativa, grupos de botões, ação indisponível com motivo em texto, diálogo de transição com contador e aviso),
      citado em `docs/design-system/README.md`

**Checkpoint**: a mudança de status funciona sozinha no simulador (US1 entregue).

---

## Phase 4: User Story 2 - Fila de triagem (Priority: P1)

**Goal**: `/triagem` com recebidas e em triagem, "Iniciar triagem" na linha.

**Independent Test**: no simulador, abrir a fila como Gestora, iniciar a triagem de uma recebida; Analista e DPO sem
acesso (spec, US2).

### Testes (escrever antes e ver falhar)

- [x] T018 [P] [US2] `REPORTS/report-table.spec.ts`: colunas, rótulos, `ReportDue`, link do protocolo e coluna de ação
      opcional; e `REPORTS/report-inbox-page.spec.ts` continua verde com a tabela extraída (mesmo DOM)
- [x] T019 [P] [US2] `projects/backoffice/src/app/features/triage/triage-page.spec.ts`: duas listas com
      `status=RECEIVED` e `status=IN_TRIAGE`, ordem da API, "Carregar mais" independente sem dupla busca; "Iniciar
      triagem" envia `{ to: 'IN_TRIAGE', from: 'RECEIVED' }`, tira a linha, recarrega "Em triagem", anuncia e move o
      foco; 409 e 404 anunciam e recarregam as duas; envio único por linha; vazias e erro com "Tentar de novo"
- [x] T020 [P] [US2] `e2e/backoffice/triage.spec.ts`: Gestora vê as duas listas, inicia a triagem e a denúncia aparece
      em "Em triagem"; `caseWrite: changed` explica e recarrega; Analista e DPO sem item no menu e com acesso negado em
      `/triagem`; axe, 320 px e zoom de 200%, claro e escuro

### Implementação

- [x] T021 [US2] `REPORTS/report-table.ts` extraída de `REPORTS/report-inbox-page.ts` (R13); T018 verde
- [x] T022 [US2] `projects/backoffice/src/app/features/triage/triage-page.ts`: substitui o placeholder
      (contracts/case-screens.md); T019 verde
- [x] T023 [US2] `/triagem` deixa de ser placeholder em `e2e/backoffice/routes.ts` (rotas, layout e axe com a fila
      respondida pelo simulador) e nos testes que contavam com o placeholder (`e2e/backoffice/guards.spec.ts`,
      `projects/backoffice/src/app/layout/shell.spec.ts`), conferidos

**Checkpoint**: US1 e US2 funcionam juntas no simulador.

---

## Phase 5: User Story 3 - Atribuir e retirar o responsável (Priority: P1)

**Goal**: escolha entre as elegíveis da API, troca e retirada com confirmação, só para a Gestora e só em aberta.

**Independent Test**: no simulador, atribuir, trocar e retirar como Gestora; recusas; Analista e DPO sem controles
(spec, US3).

### Testes (escrever antes e ver falhar)

- [x] T024 [P] [US3] `CASE/assignee-dialog.spec.ts`: busca as elegíveis ao abrir (carregando, lista por nome com a
      atual marcada, vazia com o texto); "Atribuir" envia `PUT` com o `userId`; envio único; 409
      `ASSIGNEE_NOT_ELIGIBLE`/`ASSIGNEE_BLOCKED` mantém aberto com a mensagem e recarrega a lista; `REPORT_CLOSED` fecha
      com `changed`; 404/410 com `gone`
- [x] T025 [P] [US3] Em `CASE/case-actions.spec.ts`: controles só com `reports.triage` e `closedAt` nulo; "Remover
      responsável" só com responsável, com o `ConfirmDialog` dos textos do contrato e `DELETE` só se confirmado;
      anúncios; a página fecha os diálogos ao ser destruída
- [x] T026 [P] [US3] Em `e2e/backoffice/case.spec.ts` (atribuição): Gestora atribui, troca e retira (com
      confirmação); denúncia encerrada sem controles; Analista e DPO veem o responsável sem controles; a Analista
      retirada recebe "não encontrada ou sem acesso" ao reabrir

### Implementação

- [x] T027 [US3] `CASE/assignee-dialog.ts` e o grupo "Responsável e prioridade" (parte do responsável) em
      `CASE/case-actions.ts` (R8); T024 e T025 verdes

**Checkpoint**: a Gestora tria por completo (fila, responsável, apuração) no simulador.

---

## Phase 6: User Story 4 - Conflito de interesse (Priority: P1)

**Goal**: autodeclaração com volta para a caixa; lista, bloqueio e desbloqueio pela Gestora.

**Independent Test**: no simulador, declarar conflito como Analista e Gestora (DPO sem o botão); bloquear a responsável
e desbloquear como Gestora (spec, US4).

### Testes (escrever antes e ver falhar)

- [x] T028 [P] [US4] `CASE/self-conflict-dialog.spec.ts` e `CASE/block-dialog.spec.ts`: aviso de perda imediata;
      motivo opcional (autodeclaração) e obrigatório (bloqueio), com contador; escolha só entre as analistas
      elegíveis (`/assignable-users`); aviso quando a escolhida é a responsável; 201 fecha com o estado, 204 com `self`; 409
      `ALREADY_BLOCKED`/`BLOCK_TARGET_INVALID` mantém aberto; envio único
- [x] T029 [P] [US4] `CASE/conflicts-panel.spec.ts` e, em `REPORTS/report-detail-page.spec.ts`, a saída por conflito:
      lista com pessoa, autor ou "Autodeclarado", data e hora e motivo ("Sem motivo informado"); só busca ao abrir a
      aba; "Remover bloqueio" com confirmação aplica o estado e recarrega; `NOT_BLOCKED` recarrega; `self` (204) limpa o
      `ReportDetailState`, fecha diálogos, notifica "Conflito declarado. Você não tem mais acesso a essa denúncia." e
      navega para `/denuncias` com os filtros de origem; "Declarar conflito de interesse" só com `reports.triage` ou
      `reports.treat` (o DPO não vê nenhum botão, D20)
- [x] T030 [P] [US4] Em `e2e/backoffice/case.spec.ts` (conflito): Analista declara conflito e volta para a caixa sem a
      denúncia (e reabrir pelo endereço mostra "não encontrada ou sem acesso"); DPO sem o botão; Gestora bloqueia a
      responsável (aviso, "Sem responsável" depois), vê o motivo na lista e remove o bloqueio; Gestora bloqueia a si
      mesma e volta para a caixa; relato e motivo fora do DOM depois da saída e rastreados pelos guardas de privacidade

### Implementação

- [x] T031 [US4] `CASE/self-conflict-dialog.ts`, `CASE/block-dialog.ts` e `CASE/conflicts-panel.ts`; botão "Declarar
      conflito de interesse" em `CASE/case-actions.ts`; saída por conflito em `REPORTS/report-detail-page.ts` (R10);
      T028 e T029 verdes
- [x] T032 [US4] Marcar o critério restante da BREP-06 em `docs/tarefas/06-backoffice-caixa-e-detalhe.md` e os de
      BCASE-06 em `docs/tarefas/07-backoffice-triagem-e-tratativa.md`, com as notas: só Analistas podem ser bloqueadas
      até a API ter a lista da equipe (pendência) e o DPO não declara conflito pela tela (D20; a Gestora registra)

**Checkpoint**: todas as histórias P1 funcionam no simulador.

---

## Phase 7: User Story 5 - Prioridade (Priority: P2)

**Goal**: a Gestora define a prioridade no detalhe.

**Independent Test**: no simulador, definir e trocar a prioridade; Analista, DPO e encerrada sem controle (spec, US5).

### Testes (escrever antes e ver falhar)

- [x] T033 [P] [US5] Em `CASE/case-actions.spec.ts`: `select` com as quatro (mais "Sem prioridade" desabilitada quando
      não há); "Salvar prioridade" só quando muda; envio único; estado aplicado e anunciado; `REPORT_CLOSED` recarrega
- [x] T034 [P] [US5] Em `e2e/backoffice/case.spec.ts` (prioridade): Gestora define e troca; Analista e DPO sem o
      controle

### Implementação

- [x] T035 [US5] Prioridade no grupo "Responsável e prioridade" de `CASE/case-actions.ts` (R9); T033 verde

---

## Phase 8: User Story 6 - Notas internas (Priority: P2)

**Goal**: aba de notas com aviso fixo, lista com cursor e escrita para quem trata.

**Independent Test**: no simulador, registrar como Gestora e Analista, ler como DPO, "Carregar mais" (spec, US6).

### Testes (escrever antes e ver falhar)

- [x] T036 [P] [US6] `CASE/notes-panel.spec.ts`: aviso fixo; busca só ao abrir a aba; lista com autor, data e hora;
      "Carregar mais" sem repetir nem dupla busca, com foco e anúncio; 400 de cursor recomeça; campo só com
      `reports.treat`; vazio, só espaços e acima de 5.000 com erro e sem envio; 201 acrescenta ao fim, limpa e anuncia;
      503 mantém o texto; erro de carga com "Tentar de novo"
- [x] T037 [P] [US6] Em `e2e/backoffice/case.spec.ts` (notas): Gestora registra; DPO lê sem o campo; `notes: many` com
      "Carregar mais" até o fim; nota de 5.000 caracteres legível em 320 px; nota rastreada pelos guardas de privacidade

### Implementação

- [x] T038 [US6] `CASE/notes-panel.ts` na aba "Notas internas" (R11); T036 verde
- [x] T039 [US6] Padrão `InternalNotes` em `docs/design-system/components/InternalNotes/` (README e preview), citado em
      `docs/design-system/README.md`

---

## Phase 9: User Story 7 - Linha do tempo (Priority: P2)

**Goal**: aba com os eventos do caso em ordem, autor e data e hora.

**Independent Test**: no simulador, abrir a linha do tempo de um caso com todos os tipos de evento (spec, US7).

### Testes (escrever antes e ver falhar)

- [x] T040 [P] [US7] `CASE/history-panel.spec.ts`: busca só ao abrir; texto de cada tipo, autor `STAFF`/`REPORTER`/
      `SYSTEM`, data e hora; justificativa e desfecho quando houver; tipo desconhecido com "Evento registrado"; vazia;
      recarrega quando `caseVersion` muda só com a aba visível (aba oculta recarrega ao voltar a ficar visível, L3); erro com "Tentar de novo"
- [x] T041 [P] [US7] Em `e2e/backoffice/case.spec.ts` (linha do tempo): depois de uma transição com justificativa, uma
      atribuição e um bloqueio, a aba mostra os eventos em ordem, com "Denunciante" no recebimento e sem o motivo do
      bloqueio

### Implementação

- [x] T042 [US7] `CASE/history-panel.ts` na aba "Linha do tempo" (R12); T040 verde
- [x] T043 [US7] Padrão `CaseTimeline` em `docs/design-system/components/CaseTimeline/` (README e preview), citado em
      `docs/design-system/README.md`

**Checkpoint**: todas as histórias funcionam no simulador.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [x] T044 `e2e/backoffice/routes.ts`: detalhe com as abas abertas uma a uma (axe, 320 px e zoom de 200%, claro e
      escuro) e `e2e/backoffice/design-tokens.spec.ts` medindo a borda do aviso das notas e do bloco da tratativa
- [ ] T045 e2e contra a API real no teste da equipe, `e2e/backoffice-api/users.spec.ts` (R16): perfil de Analista
      acrescentado no passo "nome e perfis"; no passo da caixa, com a Gestora já logada, fila conferida (as duas listas) e
      "Iniciar triagem" pelo detalhe (M2), prioridade, atribuir a si mesma, encaminhar, nota, aguardar e retomar, concluir, linha do tempo e arquivar; segunda
      denúncia pela rota pública com autodeclaração de conflito e volta para a caixa; `finally` que retira a atribuição
      pela sessão da Gestora com `page.evaluate(fetch)` (mesma origem, M1) antes da desativação se o teste falhar no meio; nenhuma entrada nova (contar). Rodar
      `source ~/.e2e-canal && npm run e2e:api` uma vez, só no fim, e registrar resultado e contagem em
      `docs/validacoes/tratativa.md`
- [x] T046 [P] Medir o bundle (inicial do backoffice sem crescimento; chunks da fila e do detalhe) e registrar em
      `docs/validacoes/bundle.md`
- [x] T047 [P] Atualizar `AGENTS.md` (entrada `@canal/shared/api/admin/case`, `applyCaseState`, regras da tratativa:
      ações só de `allowedTransitions`, `from` sempre, `unmet` genérico, `closedAt` para encerrada, texto livre só na
      rota, simulador `case.mjs` e cenários) e `README.md` (telas implementadas)
- [x] T048 [P] Marcar os critérios de BCASE-01 a BCASE-05 e BREP-03 em `docs/tarefas/07-backoffice-triagem-e-tratativa.md`
      e `docs/tarefas/06-backoffice-caixa-e-detalhe.md` (BCASE-04: "aguardar denunciante" sem mensagem até a MSG-03;
      BCASE-01: ordem da API), e os pontos em aberto 4 e 5 como resolvidos em `docs/tarefas/README.md`
- [ ] T049 Verificação final do `quickstart.md`, cada checagem em separado: `lint`, `lint:rules`, `format:check`,
      `test`, `test:scripts`, `build`, `check:build`, `check:styles`, `api:check` e `e2e` (Chromium)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependência.
- **Foundational (Phase 2)**: depende do Setup. Bloqueia as histórias.
- **US1 (Phase 3)**: depende da Foundational.
- **US2 (Phase 4)**: depende da Foundational (usa `CaseApi.transition`); independe da US1.
- **US3 (Phase 5)**: depende da Foundational; o e2e de atribuição usa a transição da US1.
- **US4 (Phase 6)**: depende da Foundational e, para bloquear a responsável no e2e, da US3.
- **US5, US6, US7 (Phases 7 a 9)**: dependem da Foundational; a recarga da linha do tempo (T040) testa escritas da US1.
- **Polish (Phase 10)**: depende das histórias; T045 por último entre os e2e (API real só no fim).

### Within Each User Story

- Testes escritos antes e vistos falhando; implementação depois; checkpoint verde antes da próxima fase.
- `CASE/case-actions.ts` e `.spec.ts` (T012a, T012b, T014, T016, T025, T027, T031, T033, T035) e
  `REPORTS/report-detail-page.ts` e `.spec.ts` (T012a, T012b, T014, T029, T031): em sequência.
- `e2e/backoffice/case.spec.ts` (T015, T026, T030, T034, T037, T041): em sequência.
- `docs/design-system/README.md` (T017, T039, T043): em sequência.

### Parallel Opportunities

- T002 a T006; T008, T009 e T011.
- Depois da Foundational, US2 (fila) anda em paralelo com US1 (arquivos diferentes, exceto `routes.ts`).
- Os diálogos e painéis (T013, T024, T028, T036, T040) podem ser escritos em paralelo; a ligação na página não.
- T046, T047 e T048.

---

## Parallel Example: Foundational

```text
Task: "T002 Testes do simulador em tools/mock-api/case.test.mjs"
Task: "T003 Teste de contrato em tools/mock-api/case-contract.test.mjs"
Task: "T004 Testes de REPORTS/case.api.spec.ts"
Task: "T005 Testes de REPORTS/case-state.spec.ts"
Task: "T006 Testes de REPORTS/case-labels.spec.ts e REPORTS/case-messages.spec.ts"
```

## Parallel Example: User Story 1 e 2

```text
Task: "T013 CASE/transition-dialog.spec.ts"
Task: "T019 features/triage/triage-page.spec.ts"
```

---

## Implementation Strategy

### MVP First

1. Setup e Foundational.
2. US1 (status) e checkpoint: a equipe já trata a denúncia pelo detalhe.
3. US2 (fila) e US3 (responsável): a Gestora tria do recebimento à apuração.
4. US4 (conflito): fecha o MVP (garantia de quem está envolvido não ver a denúncia).

### Incremental Delivery

1. US1 → US2 → US3 → US4 → US5 → US6 → US7, cada uma com o próprio commit e checkpoint verde.
2. Polish: rotas e tokens, API real (só no fim), bundle, documentação e verificação final.

---

## Notes

- Nenhuma justificativa, nota ou motivo em URL, título, armazenamento, console ou notificação; o teste falha se
  acontecer.
- O front não guarda tabela de transições, escopo, prazo nem elegibilidade: usa `allowedTransitions`, `closedAt`, as
  elegíveis e as habilidades do `/me` (princípio III). A tabela do simulador fica só em `tools/`.
- Commits em português, Conventional Commits, um por fase ou história.
