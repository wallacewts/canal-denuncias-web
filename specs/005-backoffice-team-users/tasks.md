---
description: 'Tarefas da feature 005: gestão da equipe no backoffice'
---

# Tasks: Gestão da equipe no backoffice

**Input**: Design documents from `specs/005-backoffice-team-users/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`users-screens.md`, `mock-users-api.md`),
quickstart.md

**Tests**: obrigatórios para cada regra de privacidade, segurança e permissão (constituição, princípio VI), escritos
antes da implementação e vistos falhando. Os demais seguem a spec (unitários de serviço, página e diálogos; e2e dos
fluxos no simulador e na API real).

**Organization**: tarefas agrupadas por user story, para cada uma ser implementada e testada sozinha.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US5)
- Caminhos a partir da raiz do repositório

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: contrato e utilitários comuns que todas as histórias usam.

- [x] T001 Commit do contrato e do cliente gerado atualizados (`openapi/admin.json`, `openapi/public.json` e
      `projects/shared/src/lib/api/generated/admin/fn/admin/users-controller-*.ts`, já sincronizados do commit
      `b6a948a` da API e idênticos ao `8ba817e`, citados os dois na mensagem do commit); conferir `npm run api:check`
      verde depois do commit
- [x] T002 [P] `ApiBody<F>` em `projects/shared/src/api/api-body.ts`, exportado por `projects/shared/src/api/admin.ts`
      e `projects/shared/src/api/public.ts`; `projects/backoffice/src/app/features/auth/auth.types.ts` passa a usá-lo no
      lugar do `BodyOf` local (research R1)
- [x] T003 [P] Teste de `projects/shared/src/lib/http/api-error-codes.spec.ts`: `errorCodes` lê `code` no topo e nos
      itens de `message`; `errorDetail` devolve só inteiros não negativos de `details` (nunca texto nem o `message` da
      API); corpo fora do formato → vazio (research R5)
- [x] T004 `errorCodes` e `errorDetail` em `projects/shared/src/lib/http/api-error-codes.ts`, exportados por
      `projects/shared/src/http.ts`; `auth.types.ts`, `password-change-form.ts` e `api-policy.ts` passam a importar da
      lib (sem mudar o comportamento da feature 004)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: simulador, serviço de API, tipos e sessão que as cinco histórias usam.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever antes e ver falhar)

- [x] T005 [P] Testes do simulador em `tools/mock-api/users.test.mjs` (contracts/mock-users-api.md): 401 sem sessão e
      403 sem `users.manage`; escrita de outra origem 403; lista com filtros, cursor e 400 para cursor inválido; cadastro
      com validação, 409 `EMAIL_ALREADY_REGISTERED` sem diferenciar maiúsculas e senha provisória só na resposta 201
      (nunca em log nem em erro); nome com 404; status (403 para si mesmo, 409 `LAST_ACTIVE_ADMIN`, 409
      `USER_HAS_ASSIGNED_REPORTS` com `details.assignedReports` só para `DISABLED`, mesmo status sem efeito, sessões da
      pessoa encerradas ao sair de `ACTIVE`); perfis (403 para si mesmo, `LAST_ACTIVE_ADMIN`, denúncias atribuídas ao
      tirar `ANALYST`, permissões recalculadas pela cópia do catálogo da API ao mudar os perfis, contas iniciais com as
      permissões de hoje); redefinição do segundo fator (403 para si mesmo, 204,
      segundo fator e códigos apagados, sessões encerradas)
- [x] T006 [P] Teste de `projects/backoffice/src/app/features/users/users.api.spec.ts`: cada chamada no caminho do
      contrato (`api:/api/admin/v1/users...`), parâmetros da lista (`status`, `role`, `after`, `limit=50`) e os status
      declarados em `API_CALLER_HANDLES` (409 em cadastro, status e perfis; 404 nas ações sobre uma pessoa)
- [x] T007 [P] Teste em `projects/backoffice/src/app/features/auth/staff-session.spec.ts`: `refresh()` relê o `/me`,
      atualiza usuário e permissões e é descartado se a sessão terminar no meio (`isCurrent`)

### Implementação

- [x] T008 Simulador: `tools/mock-api/users.mjs` (rotas e regras de contracts/mock-users-api.md), contas novas
      (`admin`, `admin-2`, `analista-com-denuncias`) e cenários `users: many | only-admin` em `tools/mock-api/auth.mjs`,
      sessões encerradas por pessoa, cópia do mapa perfil → permissões do catálogo da API
      (`canal-denuncias-api/src/modules/access-control/abilities.ts`) usada só quando os perfis mudam, rota de controle
      `GET /__mock/users/:email/sessions` e ligação em `tools/mock-api/server.mjs`
- [x] T009 [P] Tipos e textos: `projects/backoffice/src/app/features/users/users.types.ts` (`StaffUser`,
      `StaffUserPage`, `CreatedUser`, `Role`, `UserStatus` derivados com `ApiBody`), `roles.ts` (nomes e descrições,
      research R6) e `user-messages.ts` (recusas e sucessos de contracts/users-screens.md, com singular e plural)
- [x] T010 `projects/backoffice/src/app/features/users/users.api.ts` com as funções geradas e `API_CALLER_HANDLES`
      (research R1 e R5)
- [x] T011 [P] `refresh()` em `projects/backoffice/src/app/features/auth/staff-session.ts`; "Meu perfil"
      (`features/profile/profile-page.ts`) passa a usar os nomes de `features/users/roles.ts`
- [x] T012 [P] `e2e/support/mock-api.ts`: contas da equipe em `STAFF`, cenário `users` em `MockScenario` e helper
      `userSessions(email)`

**Checkpoint**: simulador, serviço e sessão prontos; as histórias podem começar.

---

## Phase 3: User Story 1 - Ver a equipe (Priority: P1) 🎯 MVP

**Goal**: o Administrador vê a equipe com filtros e "Carregar mais"; quem não tem `users.manage` não vê a tela.

**Independent Test**: lista com as colunas, filtros combinados, "Carregar mais" sem repetir (cenário `users: many`),
lista vazia e erro; `sem-permissoes.SIMULADA` sem o item no menu e com acesso negado pelo endereço.

### Testes (escrever antes e ver falhar)

- [x] T013 [P] [US1] Unitário de `projects/backoffice/src/app/features/users/users-page.spec.ts`: campos de cada cartão
      (perfis em português, chips com texto, "Aguardando o primeiro acesso", "Último acesso" ou "Nunca entrou"),
      marcação "Você" na própria linha, filtros que recomeçam a lista, "Carregar mais" que acrescenta e some sem
      próxima página, página atrasada descartada ao trocar o filtro, vazia com "Limpar filtros", erro com "Tentar de
      novo"
- [x] T014 [P] [US1] E2E em `e2e/backoffice/users.spec.ts` (lista): colunas, filtros por status e perfil, "Carregar
      mais" até o fim sem repetição, nenhum filtro na URL, e acesso negado (menu e endereço) para quem não tem a
      permissão (conta `sem-permissoes`; `pronta` tem todas as permissões no simulador e os e2e da 004 dependem disso)

### Implementação

- [x] T015 [US1] `projects/backoffice/src/app/features/users/users-page.ts` substitui o placeholder: cabeçalho, filtros,
      lista em cartões, "Carregar mais", estados de carregamento, vazio e erro, menu "Ações" (vazio de ações nesta
      história) e região `role="status"` para anúncios

**Checkpoint**: US1 funciona e é testável sozinha.

---

## Phase 4: User Story 2 - Cadastrar uma pessoa da equipe (Priority: P1)

**Goal**: cadastro com nome, e-mail e perfis; a senha provisória aparece uma única vez e some ao fechar.

**Independent Test**: cadastrar, copiar a senha, fechar e conferir que ela não reaparece (voltar, recarregar, outra
tela) e nunca vai para URL, armazenamento ou console; e-mail repetido com erro no campo.

### Testes (escrever antes e ver falhar)

- [x] T016 [P] [US2] Unitário de `projects/backoffice/src/app/features/users/create-user-dialog.spec.ts`: mensagens de
      validação (nome, e-mail, tamanhos, ao menos um perfil), descrições dos perfis nas caixas, 409
      `EMAIL_ALREADY_REGISTERED` no campo de e-mail mantendo os outros campos, nenhum envio duplo
- [x] T017 [P] [US2] Unitário de `projects/backoffice/src/app/features/users/temporary-password-dialog.spec.ts`: senha
      exibida uma vez com o aviso de canal seguro, "Copiar" com sucesso e com a orientação de copiar à mão, nenhum botão
      de download, nada devolvido ao fechar, aviso fechado ao navegar (o encerramento da sessão vai para `/login`); e em
      `users-page.spec.ts`: depois do cadastro, a página não guarda a senha (só a pessoa nova entra na lista)
- [x] T018 [P] [US2] E2E em `e2e/backoffice/users.spec.ts` (cadastro): `privacyGuards.trackSensitive` com a senha
      provisória; a senha aparece uma vez, some do DOM ao fechar e não volta com voltar nem recarregar; com o aviso
      aberto, o encerramento da sessão (sessões revogadas no simulador e saída em outra aba) leva ao login e a senha
      some do DOM sem voltar; a pessoa entra na lista com "Aguardando o primeiro acesso"; e-mail repetido com erro no
      campo

### Implementação

- [x] T019 [P] [US2] `projects/backoffice/src/app/features/users/create-user-dialog.ts` (formulário tipado, perfis com
      descrição, 409 no campo)
- [x] T020 [P] [US2] `projects/backoffice/src/app/features/users/temporary-password-dialog.ts` (senha selecionável,
      "Copiar" com orientação de cópia manual, aviso de canal seguro, sem download)
- [x] T021 [US2] Botão "Cadastrar pessoa" em `users-page.ts`: abre o cadastro, passa a senha direto para o diálogo da
      senha e recarrega a lista do início com os filtros atuais

**Checkpoint**: US1 e US2 funcionam sozinhas.

---

## Phase 5: User Story 3 - Corrigir o nome e mudar o status (Priority: P1)

**Goal**: corrigir o nome; bloquear, desativar e reativar com confirmação; recusas com mensagem própria; nada sobre o
próprio status.

**Independent Test**: bloquear (sessões da pessoa encerradas), reativar, desativar a Analista com denúncias (mensagem
com 3), última Administradora (cenário `only-admin`), nome corrigido, própria linha sem ações de status.

### Testes (escrever antes e ver falhar)

- [x] T022 [P] [US3] Unitário de `projects/backoffice/src/app/features/users/edit-name-dialog.spec.ts`: 1 a 120
      caracteres, e-mail só como texto, 404 com mensagem
- [x] T023 [P] [US3] Unitário em `users-page.spec.ts` (status): ações conforme o status, nenhuma ação de status na
      própria linha, textos das confirmações (com o aviso de sessões), nenhuma chamada sem confirmar, 409
      `USER_HAS_ASSIGNED_REPORTS` com a quantidade (singular e plural), 409 `LAST_ACTIVE_ADMIN`, 404 que recarrega,
      ações desabilitadas durante a chamada, 403 que relê o `/me` e vai ao acesso negado sem `users.manage`, nome
      próprio corrigido relê o `/me`, mensagens de sucesso anunciadas no `role="status"` (FR-020), linha trocada pelo
      estado devolvido pela API mesmo quando difere do que a tela tinha (pessoa alterada por outro Administrador)
- [x] T024 [P] [US3] E2E em `e2e/backoffice/users.spec.ts` (status e nome): bloqueio com a confirmação e as sessões da
      pessoa zeradas (`userSessions`) e a página dela de volta ao login; reativação; desativação da Analista com
      denúncias recusada com a quantidade; última Administradora recusada; própria linha sem ações de status; nome
      corrigido (inclusive o próprio, refletido em "Meu perfil")

### Implementação

- [x] T025 [P] [US3] `projects/backoffice/src/app/features/users/edit-name-dialog.ts`
- [x] T026 [US3] Ações de nome e status em `users-page.ts` (menu conforme o status e a própria linha, `ConfirmDialog`
      da lib com os textos do contrato, linha atualizada com o retorno da API, tratamento de 409, 404 e 403)

**Checkpoint**: as três histórias P1 funcionam sozinhas.

---

## Phase 6: User Story 4 - Ajustar os perfis (Priority: P2)

**Goal**: perfis com descrição; própria linha só leitura com a explicação da D21; recusas com mensagem própria.

**Independent Test**: mudar perfis de outra pessoa; própria linha desabilitada com a frase; tirar Administrador da
última (`only-admin`) e Analista de quem tem denúncias, com as mensagens.

### Testes (escrever antes e ver falhar)

- [x] T027 [P] [US4] Unitário de `projects/backoffice/src/app/features/users/edit-roles-dialog.spec.ts`: descrição de
      cada perfil, "Salvar" só com mudança e ao menos um marcado, própria linha com controles desabilitados e a frase
      "Seus perfis só podem ser alterados por outro administrador." ligada por `aria-describedby`, 409
      `LAST_ACTIVE_ADMIN`, 409 `USER_HAS_ASSIGNED_REPORTS` ao tirar Analista com a quantidade
- [x] T028 [P] [US4] E2E em `e2e/backoffice/users.spec.ts` (perfis): mudança aceita e refletida na lista, acúmulo de
      perfis que leem denúncias por um Administrador, própria linha só leitura, as duas recusas

### Implementação

- [x] T029 [US4] `projects/backoffice/src/app/features/users/edit-roles-dialog.ts` e a ação "Perfis" em `users-page.ts`

**Checkpoint**: US4 funciona sozinha.

---

## Phase 7: User Story 5 - Redefinir o segundo fator (Priority: P2)

**Goal**: redefinir o segundo fator de outra pessoa depois da confirmação.

**Independent Test**: redefinir, ver "Sem segundo fator" e as sessões da pessoa encerradas; própria linha sem a ação.

### Testes (escrever antes e ver falhar)

- [x] T030 [P] [US5] Unitário em `users-page.spec.ts` (segundo fator): ação só com segundo fator cadastrado e fora da
      própria linha, texto da confirmação, linha relida pela leitura de uma pessoa depois do 204, 404
- [x] T031 [P] [US5] E2E em `e2e/backoffice/users.spec.ts` (segundo fator): confirmação, chip "Sem segundo fator",
      sessões da pessoa encerradas, própria linha sem a ação

### Implementação

- [x] T032 [US5] Ação "Redefinir segundo fator" em `users-page.ts`

**Checkpoint**: as cinco histórias funcionam sozinhas.

---

## Phase 8: Contra a API real

**Purpose**: provar os fluxos com o contrato e o cookie reais (research R8). Credenciais só por
`source ~/.e2e-canal && npm run e2e:api`; o arquivo nunca é lido, impresso ou copiado.

- [ ] T033 E2E em `e2e/backoffice-api/users.spec.ts`, em série com uma única entrada da conta de teste: lista e filtros;
      cadastro de pessoas com e-mail marcado por execução e a senha provisória marcada como sensível; nome; perfis;
      bloqueio com a pessoa (num segundo contexto, entrando com a senha provisória) recusada na ação seguinte;
      reativação; primeiro acesso da pessoa no segundo contexto e redefinição do segundo fator (chip e sessão
      encerrada); desativação de todas as pessoas criadas no fim (também em caso de falha)
- [ ] T034 Rodar `source ~/.e2e-canal && npm run e2e:api`: os testes desta feature e os da feature 004, inclusive os
      dois de entrada com autenticador que estavam pulados; conferir que `git grep` não encontra credencial nem senha
      provisória. **Pendente (2026-11-28):** T033 está escrita (com `freshTotp` e `workers: 1` contra a API real), mas a rodada
      parou na entrada: a API local mandou a conta de teste para `/primeiro-acesso/autenticador`, ou seja, a conta
      estava sem o autenticador confirmado, embora `E2E_API_TOTP_SECRET` estivesse definido. Os dois testes de entrada
      da 004 e o da equipe falharam no mesmo ponto; nenhuma pessoa foi criada. Falta recadastrar o autenticador da
      conta (ou apontar o arquivo para uma Administradora com autenticador) e rodar de novo.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T035 [P] `e2e/backoffice/a11y.spec.ts`: axe na lista, no cadastro com erros, na senha provisória, nos perfis da
      própria linha, numa confirmação e numa recusa
- [x] T036 [P] `e2e/backoffice/layout.spec.ts`: lista e diálogos da equipe em 320 px e com zoom de 200%, sem rolagem
      horizontal da página
- [x] T037 [P] Percurso só com teclado em `e2e/backoffice/a11y.spec.ts`: cadastrar uma pessoa, copiar e fechar a senha
      e bloquear outra pessoa, com o foco voltando ao botão de origem
- [x] T038 [P] `AGENTS.md` e `README.md`: senha provisória só no diálogo (nunca em estado de página ou serviço),
      `ApiBody` e `errorCodes`/`errorDetail` na lib, contas e cenários de equipe do simulador, tela "Usuários e perfis"
- [x] T039 [P] Marcar os critérios de BADM-01 a BADM-05 em `docs/tarefas/09-backoffice-usuarios-e-configuracoes.md`,
      com a nota de validação contra o simulador e a API real e as diferenças do contrato (Assumptions da spec)
- [x] T040 [P] Medir e registrar no `plan.md` o bundle inicial do backoffice (antes 388,04 kB) e o do portal (antes
      417,20 kB)
- [ ] T041 Seguir `specs/005-backoffice-team-users/quickstart.md` e a verificação final, cada item separado: lint,
      `lint:rules`, testes, `test:scripts`, build dos dois apps, `check:build`, `api:check`, e2e duas vezes (Chromium) e
      `source ~/.e2e-canal && npm run e2e:api`. Feito: lint, `lint:rules`, testes, `test:scripts`, build, `check:build`, `api:check` e o e2e duas vezes, verdes.
      Falta `source ~/.e2e-canal && npm run e2e:api` (bloqueado, ver T034).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências; a T001 vem primeiro (o resto usa o cliente gerado commitado).
- **Foundational (Phase 2)**: depende do Setup; bloqueia todas as histórias.
- **US1 (Phase 3)**: depende da Foundational.
- **US2, US3, US4, US5 (Phases 4 a 7)**: dependem da Foundational e da página da US1 (T015), onde ficam o botão e o
  menu de ações; entre si são independentes.
- **API real (Phase 8)**: depende das histórias que testa (US1 a US5).
- **Polish (Phase 9)**: depois das histórias.

### Within Each User Story

- Testes antes, falhando primeiro.
- Diálogos ([P]) antes da ligação na página.
- `users-page.ts` é comum às US2 a US5: as tarefas que mexem nela (T021, T026, T029, T032) rodam em sequência.

### Parallel Opportunities

- Setup: T002 e T003 em paralelo depois da T001; T004 depois da T003.
- Foundational: testes T005, T006 e T007 juntos; depois T009, T011 e T012 em paralelo (T008 e T010 em seguida aos seus
  testes).
- Em cada história, os testes [P] juntos e os diálogos [P] juntos (T019 e T020; T022 e T025).
- Polish: T035 a T040 em paralelo.

## Parallel Example: Foundational

```text
T005 tools/mock-api/users.test.mjs
T006 features/users/users.api.spec.ts
T007 features/auth/staff-session.spec.ts (refresh)
```

## Parallel Example: User Story 2

```text
T016 create-user-dialog.spec.ts
T017 temporary-password-dialog.spec.ts
T018 e2e/backoffice/users.spec.ts (cadastro)
```

## Implementation Strategy

### MVP First

Setup, Foundational, US1, US2 e US3 (todas P1): sem a lista não há gestão; sem o cadastro ninguém novo entra; sem o
bloqueio e a desativação não há como tirar o acesso de quem saiu. US4 e US5 (P2) vêm depois.

### Incremental Delivery

1. Setup + Foundational → contrato commitado, simulador, serviço e sessão.
2. US1 → lista.
3. US2 → cadastro com a senha provisória uma vez.
4. US3 → nome e status.
5. US4 → perfis.
6. US5 → segundo fator.
7. API real → fluxos com o contrato e o cookie verdadeiros.
8. Polish.

## Notes

- Commits locais por fase ou história, Conventional Commits, com os hooks rodando; o primeiro é o do contrato (T001).
- Credenciais de teste só por variável de ambiente carregada do arquivo local do usuário; nunca lidas, impressas ou
  gravadas.
- Pendências do analyze aplicadas antes do implement: K1 (encerramento da sessão com a senha aberta, T017/T018), I1
  (conta sem permissão é `sem-permissoes`; permissões do simulador pelo catálogo da API ao mudar perfis), U1 e F1
  (T023), A1 (Assumptions da spec), D1 (T001) e F2 (quickstart).
- As recusas `LAST_ACTIVE_ADMIN` e `USER_HAS_ASSIGNED_REPORTS` são provadas no simulador; na API real dependem de estado
  que o teste não monta (research R8).
- e2e só no Chromium (D58).
