---
description: 'Tarefas da feature 010: administração do backoffice'
---

# Tasks: Administração do backoffice

**Input**: Design documents from `specs/010-backoffice-admin-settings/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`admin-screens.md`,
`mock-admin-api.md`), quickstart.md

**Tests**: obrigatórios para cada regra de privacidade, segurança e permissão (constituição, princípio VI), escritos
antes da implementação e vistos falhando. Os demais seguem a spec (unitários de serviço, rótulos, validação, seções,
diálogos e páginas; e2e de cada história no simulador; leitura na API real).

**Organization**: tarefas agrupadas por user story, para cada uma ser implementada e testada sozinha.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US5)
- Caminhos a partir da raiz do repositório; `APP/` = `projects/backoffice/src/app/`; `SETTINGS/` =
  `APP/features/settings/`; `PROFILE/` = `APP/features/profile/`; `AUTH/` = `APP/features/auth/`

> O contrato da API já foi sincronizado e o cliente regerado no setup (commit `03d67ca`: `npm run api:sync`,
> `npm run api:generate`). Arquivos compartilhados com outras features em andamento (`app.routes.ts`, `layout/shell.ts`,
> `AUTH/*`, `tsconfig.json`, `tools/mock-api/server.mjs` e `auth.mjs`, `e2e/support/mock-api.ts`, `AGENTS.md`,
> `README.md`, `docs/tarefas/*`): reler logo antes de editar e fazer só edições pontuais.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: estado do Spec Kit e entradas do cliente gerado.

- [x] T001 Apontar `.specify/feature.json` e o bloco do plano em `CLAUDE.md` para `specs/010-backoffice-admin-settings`
      (por último, só se a feature 008 já tiver terminado; senão fica pendente; edição pontual, R12)
- [x] T002 [P] Entradas `@canal/shared/api/admin/settings` em `projects/shared/src/api/admin-settings.ts` (as 5
      funções `settings-controller-*` e `categories-admin-controller-*`) e `@canal/shared/api/admin/sessions` em
      `projects/shared/src/api/admin-sessions.ts` (`me-security-controller-list-sessions` e `-revoke-session`), cada
      uma importada do arquivo da rota, e os caminhos em `tsconfig.json`; conferir `npm run api:check` e o
      `check:build` (nada novo no bundle inicial) (R1)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: rota e menu por qualquer uma das permissões, e o simulador das rotas novas.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever antes e ver falhar)

- [x] T003 [P] Testes do simulador em `tools/mock-api/settings.test.mjs` (contracts/mock-admin-api.md): `GET /settings`
      com `editable` por habilidade (Administradora: `sla.*`, `reporter.*`, `identityReveal.*`; DPO: `retention.*`) e
      403 para a Gestora; `PUT` com 400 (não inteiro, abaixo, acima), 403 (chave de outro perfil), 404 (chave fora do
      catálogo), 200 com mesmo valor sem mudar `updatedAt`; categorias: lista com inativas, `POST` com validação e 409
      `CATEGORY_CODE_TAKEN`, `PATCH` com 400 para `code` ou corpo vazio, 404, desativar some da lista pública e
      continua na administrativa, ordem por `sortOrder` e código; 403 sem `categories.manage`; cenário
      `settings: 'error'`
- [x] T004 [P] Testes das sessões e do 429 no simulador, em `tools/mock-api/auth.test.mjs`: `GET /me/sessions` só da
      conta, mais recente primeiro, `id` de 32 hex diferente do sid, `current` certo; `DELETE /me/sessions/:id` com 400,
      404 (outra conta ou inexistente) e 204 (a sessão encerrada passa a responder 401); cenário `sessions: 'error'`;
      `Retry-After` no 429 de `sign-in` e `challenge`, com `rateLimitRetryAfter` numérico e `'none'`
- [x] T005 [P] Teste de contrato em `tools/mock-api/settings-contract.test.mjs`: respostas 200/201/204 e erros 400, 403,
      404 e 409 de `/settings`, `/categories` e `/me/sessions` cabem nos schemas de `openapi/admin.json` (reaproveitando
      `schema.mjs`)
- [x] T006 [P] Testes de `AUTH/auth.guards.spec.ts` e `AUTH/staff-session.spec.ts`: `routeAllowed` com `ability`
      ausente, string e lista (qualquer uma; lista vazia nega); `permissionGuard` com lista leva a `/acesso-negado` sem
      nenhuma; `canAny`; `signOut()` chama a saída na API e encerra com `signed-out` também quando a chamada falha
- [x] T007 [P] Teste do menu em `APP/layout/shell.spec.ts`: "Configurações" aparece para quem tem
      só `retention.manage`, só `categories.manage` ou só `settings.sla`, e não aparece sem nenhuma

### Implementação

- [x] T008 Simulador: `tools/mock-api/settings.mjs` (parâmetros e categorias, estado por sessão, cenários), lista
      pública lendo as ativas desse estado e ligação em `tools/mock-api/server.mjs`; sessões próprias e `Retry-After` no
      `tools/mock-api/auth.mjs`; T003, T004 e T005 verdes (R9)
- [x] T009 [P] `e2e/support/mock-api.ts`: cenários `settings`, `sessions` e `rateLimitRetryAfter` no `MockScenario`
- [x] T010 `routeAllowed` e `permissionGuard` com lista em `AUTH/auth.guards.ts`, `canAny` e `signOut()` em
      `AUTH/staff-session.ts`, menu por `routeAllowed` e "Sair" pelo `signOut()` em `APP/layout/shell.ts`, e
      `/configuracoes` com `['settings.sla', 'retention.manage', 'categories.manage']` em `APP/app.routes.ts` (edições
      pontuais, relendo cada arquivo logo antes, num commit curto só com esta tarefa: a feature 008 mexe neles);
      T006 e T007 verdes (R2, R7)

**Checkpoint**: simulador e contrato verdes (`npm run test:scripts`); DPO vê "Configurações" no menu (ainda o
placeholder); os unitários verdes.

---

## Phase 3: User Story 1 - Ajustar prazos de atendimento (Priority: P1) 🎯 MVP

**Goal**: a Administradora vê e muda os prazos de atendimento, com validação pelos limites da API.

**Independent Test**: no simulador, Administradora muda o prazo de triagem; valor fora do limite é recusado sem
requisição; DPO vê os prazos só para leitura (spec, US1).

### Testes (escrever antes e ver falhar)

- [x] T011 [P] [US1] `SETTINGS/settings-labels.spec.ts`: nome e ajuda das 7 chaves; chave desconhecida → a própria
      chave, sem ajuda; unidade por extenso no singular e no plural; limites formatados em pt-BR ("3.650"); grupo por
      prefixo
- [x] T012 [P] [US1] `SETTINGS/settings.api.spec.ts`: `list` e `update` chamam a rota e o corpo certos (`{ value }`, só
      a chave); `API_CALLER_HANDLES` com 400, 403 e 404 no `update`, e sem handles no `list` (FR-016: 500 e 403
      da lista seguem a base de erros)
- [x] T013 [P] [US1] `SETTINGS/setting-row.spec.ts`: editável só com `editable: true`; rótulo com o nome, sufixo com a
      unidade, dica com os limites, "Alterado em" com `staffDateTime`; erros "Informe um valor.", "Use um número
      inteiro.", "Use um valor de {min} a {max} {unidade}." sem requisição; "Salvar" indisponível sem mudança, inválido
      ou em envio; sucesso substitui a linha pela resposta e anuncia "Prazo salvo."; 400 mantém o valor com o erro no
      campo; 403/404 avisam e pedem recarga; sem `maxlength`
- [x] T014 [P] [US1] `SETTINGS/settings-page.spec.ts`: seções por permissão (sem `settings.sla` nem `retention.manage`,
      nenhuma seção de prazos e nenhuma chamada a `/settings`); grupos e ordem da API; carregando, erro com "Tentar de
      novo" e recarga depois de 403/404; lista vazia → nenhuma seção de prazos; chave desconhecida (cast no teste,
      porque o `key` gerado é fechado) aparece pela própria chave, sem quebrar

### Implementação

- [x] T015 [US1] `SETTINGS/settings.types.ts` (`Setting`, `SettingUnit` por `ApiBody<F>`), `SETTINGS/settings-labels.ts`
      e `SETTINGS/settings.api.ts`; T011 e T012 verdes (R4)
- [x] T016 [US1] `SETTINGS/setting-row.ts` e `SETTINGS/settings-page.ts` (substitui o placeholder; seção "Prazos de
      atendimento"; a seção de retenção usa a mesma linha, sem o aviso por enquanto); T013 e T014 verdes
      (contracts/admin-screens.md)
- [x] T017 [US1] e2e em `e2e/backoffice/settings.spec.ts`: Administradora muda o prazo de triagem e vê o valor salvo;
      valor 0 recusado sem requisição; DPO vê os prazos de atendimento só para leitura; Gestora recebe acesso negado em
      `/configuracoes`; atualizar `e2e/backoffice/routes.ts` e `e2e/backoffice/guards.spec.ts`

**Checkpoint**: US1 verde nos unitários e no e2e do simulador.

---

## Phase 4: User Story 2 - Ajustar prazos de retenção (Priority: P1)

**Goal**: o DPO muda os prazos de retenção com o aviso do efeito e dos backups.

**Independent Test**: no simulador, DPO muda a retenção de inválidas e vê o aviso; Administradora vê a retenção só para
leitura (spec, US2).

### Testes (escrever antes e ver falhar)

- [x] T018 [P] [US2] Em `SETTINGS/settings-page.spec.ts`: seção "Retenção" com os três prazos, o aviso fixo de
      contracts/admin-screens.md (encerramentos futuros, datas já calculadas, backups por tempo indeterminado), visível
      editável ou não

### Implementação

- [x] T019 [US2] Seção "Retenção" com o aviso fixo (formato do aviso do `InternalNotes`, R5) em
      `SETTINGS/settings-page.ts`; T018 verde (R5)
- [x] T020 [US2] e2e em `e2e/backoffice/settings.spec.ts`: DPO muda "Retenção de denúncias inválidas" e vê o valor
      salvo e o aviso; Administradora vê a retenção só para leitura

**Checkpoint**: US2 verde.

---

## Phase 5: User Story 3 - Gerenciar categorias (Priority: P2)

**Goal**: a Administradora cria, edita, reordena, ativa e desativa categorias.

**Independent Test**: no simulador, criar, repetir o código, mudar a ordem, desativar e conferir a lista pública; DPO não
vê a seção (spec, US3).

### Testes (escrever antes e ver falhar)

- [x] T021 [P] [US3] `SETTINGS/categories.api.spec.ts`: `list`, `create` (sem `description` quando vazia) e `update`
      (só os campos enviados; `description: null`; `{ active }`); handles 400 e 409 no `create`, 400 e 404 no `update`
- [x] T022 [P] [US3] `SETTINGS/category-dialog.spec.ts`: criar com validação do código (regex, obrigatório), nome
      (obrigatório, até 80, contador), descrição (até 500, contador), ordem (inteiro de 0 a 1.000.000), sem `maxlength`;
      editar com código só leitura e só os campos alterados (botão indisponível sem mudança; descrição apagada → `null`);
      409 `CATEGORY_CODE_TAKEN` no campo com o diálogo aberto; 400 com a mensagem de dados recusados; 404 fecha e pede
      recarga; envio único
- [x] T023 [P] [US3] `SETTINGS/categories-section.spec.ts`: tabela na ordem da API, "Sem descrição", "Ativa"/"Inativa"
      em texto, nomes acessíveis das ações com o nome da categoria; desativar pede confirmação (cancelar não chama a
      API); reativar sem confirmação; recarga depois de cada escrita aceita e de 404; vazia com `EmptyState`; seção só
      com `categories.manage` (em `SETTINGS/settings-page.spec.ts`)

### Implementação

- [x] T024 [US3] `SETTINGS/categories.types.ts` e `SETTINGS/categories.api.ts`; T021 verde
- [x] T025 [US3] `SETTINGS/category-dialog.ts` e `SETTINGS/categories-section.ts`, ligados em
      `SETTINGS/settings-page.ts`; T022 e T023 verdes (R6)
- [x] T026 [US3] e2e em `e2e/backoffice/settings.spec.ts`: criar `SIMULADA_NOVA`, código repetido com erro no campo,
      mudar a ordem, desativar com confirmação e conferir que some de `/api/public/v1/categories` e continua na tabela;
      DPO não vê a seção

**Checkpoint**: US3 verde.

---

## Phase 6: User Story 4 - Ver e encerrar as próprias sessões (Priority: P2)

**Goal**: "Sessões abertas" em "Meu perfil", com encerramento confirmado e a atual pelo "Sair".

**Independent Test**: no simulador, duas sessões da mesma conta; encerrar a outra; sair pela atual (spec, US4).

### Testes (escrever antes e ver falhar)

- [x] T027 [P] [US4] `PROFILE/sessions.api.spec.ts`: `list` e `revoke` (rota com o id; 204 lido do status); handles 400
      e 404 no `revoke`
- [x] T028 [P] [US4] `PROFILE/own-sessions-section.spec.ts`: colunas e "Não informado"; "Esta sessão" em texto; o id
      não aparece no DOM; encerrar outra pede confirmação ("Manter" não chama a API), 204 remove a linha e anuncia, 404
      avisa e recarrega; "Sair desta sessão" confirma e chama `StaffSession.signOut()`, nunca `revoke`; erro ao carregar
      com "Tentar de novo"
- [x] T029 [P] [US4] Em `PROFILE/profile-page.spec.ts`: a seção aparece entre "Seus dados" e "Trocar senha"; depois da
      troca de senha aceita, a lista é recarregada

### Implementação

- [x] T030 [US4] `PROFILE/sessions.types.ts`, `PROFILE/sessions.api.ts` e `PROFILE/own-sessions-section.ts`, ligada em
      `PROFILE/profile-page.ts`; T027 a T029 verdes (R7)
- [x] T031 [US4] e2e em `e2e/backoffice/profile.spec.ts`: dois contextos da mesma conta, com o mesmo
      `x-mock-session` (mesmo estado do simulador); a lista mostra as duas com a
      atual marcada; encerrar a outra com confirmação; o outro contexto vai para o login na próxima ação; "Sair desta
      sessão" leva ao login com "Você saiu do backoffice."

**Checkpoint**: US4 verde.

---

## Phase 7: User Story 5 - Aviso de excesso de tentativas na entrada (Priority: P3)

**Goal**: 429 com a espera do `Retry-After` e botão indisponível até lá, na senha e no código.

**Decisão**: o usuário confirmou que a BAUTH-08 substitui a decisão da feature 004 no 429 (spec, Clarifications).
Registrar a mudança também em `specs/004-backoffice-sign-in/spec.md` e em `docs/tarefas/05-backoffice-auth.md` (T041).

**Independent Test**: no simulador com `signIn: 'rate-limited'` e `challenge: 'rate-limited'` (spec, US5).

### Testes (escrever antes e ver falhar)

- [x] T032 [P] [US5] `AUTH/too-many-attempts.spec.ts`: `Retry-After` 1, 60, 61, 0, " 840 ", 900 → minutos e `waitMs`;
      nulo, vazio, "XQZ", "-5", "1.5" e data HTTP → texto padrão, sem espera e sem repetir o valor
- [x] T033 [P] [US5] `AUTH/login-page.spec.ts` (substitui o caso "401 e 429 iguais"): 429 mostra a mensagem em
      `role="alert"` e desabilita "Entrar" até o fim (`vi.advanceTimersByTime`), depois a mensagem some; sem cabeçalho,
      texto padrão e botão disponível; 401 continua "E-mail ou senha inválidos."; nada da espera na URL; o timer é
      cancelado ao destruir o componente
- [x] T034 [P] [US5] `AUTH/mfa-challenge-page.spec.ts` e `AUTH/auth.api.spec.ts`: o `challenge` põe 429 em
      `API_CALLER_HANDLES`; a tela mostra a espera e desabilita "Verificar"; 423 com o texto "Muitas tentativas em
      pouco tempo. Aguarde alguns minutos e tente de novo." e sem espera; 422 sem mudança

### Implementação

- [x] T035 [US5] `AUTH/too-many-attempts.ts`, `AUTH/auth.api.ts` (429 no `challenge`), `AUTH/login-page.ts` e
      `AUTH/mfa-challenge-page.ts`; T032 a T034 verdes (R8)
- [x] T036 [US5] e2e em `e2e/backoffice/sign-in.spec.ts`: o caso `rateLimited` sai da comparação "mesma mensagem" e
      ganha teste próprio (mensagem com 14 minutos, "Entrar" indisponível, `page.clock` para o fim da espera); o 429 do
      desafio sem snackbar, com a espera; o 423 do desafio com o texto novo; 429 sem `Retry-After` (`rateLimitRetryAfter: 'none'`)

**Checkpoint**: US5 verde.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [x] T037 Acessibilidade e layout: `/configuracoes` (Administradora e DPO, com o diálogo de categoria aberto) e
      `/perfil` com sessões nos e2e de axe, 320 px e zoom de 200%, claro e escuro (`e2e/backoffice/a11y.spec.ts`,
      `layout.spec.ts`, `screens.ts`); só com teclado no diálogo de categoria e na confirmação de sessão
- [x] T038 Design system: conferir `check:styles` e `design-tokens.spec.ts`; se a linha de parâmetro virar padrão,
      registrar em `docs/design-system/components/` (R11)
- [x] T039 e2e real, só leitura, em `e2e/backoffice-api/users.spec.ts` com a Administradora já logada: abrir
      "Configurações", ver os parâmetros e as categorias, abrir "Meu perfil" e ver a sessão atual marcada; sem gravar e
      sem entrada nova (roda pela trava do e2e, por último)
- [x] T040 Bundle: medir o bundle inicial do backoffice e registrar em `docs/validacoes/bundle.md`
- [x] T041 Documentação (edições pontuais): critérios de BADM-06, BADM-07 em `docs/tarefas/09-*.md`, nota da decisão do 429 em
      `specs/004-backoffice-sign-in/spec.md` (Clarifications e Assumptions, apontando para a 010), BPRF-03 em
      `docs/tarefas/12-perfil.md`, BAUTH-08 em `docs/tarefas/05-backoffice-auth.md`; ponto em aberto 9 do
      `docs/tarefas/README.md` (efeito da retenção decidido pela API, FR-016); `AGENTS.md` (rota por qualquer uma das
      permissões, `editable`, sessão atual pelo "Sair", 429 com espera, simulador) e `README.md` (telas, contas e
      cenários do simulador)
- [x] T042 Verificação final: `npm test`, `npm run test:scripts`, `npm run lint`, `npm run format:check`,
      `npm run check:styles`, `npm run build`, `npm run check:build`, `npm run api:check` e `npm run e2e` (pela trava),
      seguindo quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: T001 espera a feature 008 terminar; T002 sem dependência.
- **Foundational (Phase 2)**: depende de T002. Bloqueia as histórias.
- **US1 (Phase 3)**: depende da Foundational.
- **US2 (Phase 4)**: depende da US1 (mesma linha de parâmetro e mesma página).
- **US3 (Phase 5)**: depende da Foundational e da página da US1 (T016).
- **US4 (Phase 6)**: depende da Foundational (`signOut()` de T010); independe das US1 a US3.
- **US5 (Phase 7)**: depende da Foundational (cenário `rateLimitRetryAfter`); independe das outras.
- **Polish (Phase 8)**: depende das histórias; T039 por último entre os e2e.

### Within Each User Story

- Testes escritos antes e vistos falhando; implementação depois; checkpoint verde antes da próxima fase.
- `SETTINGS/settings-page.ts` e `.spec.ts` (T014, T016, T018, T019, T023, T025): em sequência.
- `e2e/backoffice/settings.spec.ts` (T017, T020, T026): em sequência.
- `AUTH/staff-session.ts` e `APP/layout/shell.ts` (T010) antes de T030.

### Parallel Opportunities

- T003 a T007; T009 com T010.
- Depois da Foundational, US4 e US5 andam em paralelo com US1 a US3 (arquivos diferentes).
- T011 a T014; T021 a T023; T027 a T029; T032 a T034.

---

## Parallel Example: Foundational

```text
Task: "T003 Testes do simulador em tools/mock-api/settings.test.mjs"
Task: "T004 Testes das sessões e do 429 em tools/mock-api/auth.test.mjs"
Task: "T005 Teste de contrato em tools/mock-api/settings-contract.test.mjs"
Task: "T006 Testes de AUTH/auth.guards.spec.ts e AUTH/staff-session.spec.ts"
Task: "T007 Teste do menu em APP/layout/shell.spec.ts"
```

## Parallel Example: US1, US4 e US5

```text
Task: "T013 SETTINGS/setting-row.spec.ts"
Task: "T028 PROFILE/own-sessions-section.spec.ts"
Task: "T032 AUTH/too-many-attempts.spec.ts"
```

---

## Implementation Strategy

### MVP First

1. Setup e Foundational.
2. US1 (prazos de atendimento) e checkpoint: a Administradora já ajusta o SLA.
3. US2 (retenção): o DPO ajusta a retenção.

### Incremental Delivery

1. US1 → US2 → US3 → US4 → US5, cada uma com o próprio commit e checkpoint verde.
2. Polish: acessibilidade, API real (só leitura, no fim), bundle, documentação e verificação final.

---

## Notes

- **Implement (2026-11-28):** todas as tarefas feitas. Depois do setup, a API acrescentou `attachments.reporterMaxFiles`
  (unidade `COUNT`, feature 013 dela): o cliente foi regerado e a tela ganhou a seção "Anexos do denunciante" (rótulo
  "arquivos"), com o mesmo `editable`. `canAny` (T006/T010) não foi criado: `routeAllowed(ability, can)` resolve a lista
  sem outro método no `StaffSession`. Os anúncios usam a região `role="status"` da página (padrão do backoffice), não o
  `NotificationService`.

- O front não guarda quem edita cada parâmetro, unidade nem limite: usa `editable`, `unit`, `min` e `max` da API e as
  habilidades do `/me` (princípio III). A matriz do simulador fica só em `tools/`.
- A espera do 429 e as listas vivem só em memória do componente; nada na URL ou no armazenamento.
- A sessão atual nunca é encerrada pelo `DELETE /me/sessions/:id` (a API não apaga o cookie nele): sempre pelo "Sair".
- Commits em português, Conventional Commits, um por fase ou história.
