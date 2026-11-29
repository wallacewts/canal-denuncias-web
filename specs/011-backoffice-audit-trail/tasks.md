---
description: 'Tarefas da feature 011: trilha de auditoria no backoffice'
---

# Tasks: Trilha de auditoria no backoffice

**Input**: Design documents from `specs/011-backoffice-audit-trail/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`audit-screens.md`,
`mock-audit-api.md`), quickstart.md

**Tests**: obrigatórios para cada regra de privacidade, segurança e permissão (constituição, princípio VI), escritos
antes da implementação e vistos falhando. Os demais seguem a spec (unitários de serviço, rótulos, filtros, metadata,
componentes e página; e2e de cada história no simulador; e2e real no fim).

**Organization**: tarefas agrupadas por user story, para cada uma ser implementada e testada sozinha.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1, US2)
- Caminhos a partir da raiz do repositório; `AUDIT/` = `projects/backoffice/src/app/features/audit/`

> O implement só começa depois do aviso de que a API declarou os schemas das respostas (Q1). Arquivos compartilhados
> com outras features em andamento (`tsconfig.json`, `tools/mock-api/server.mjs` e `auth.mjs`,
> `e2e/support/mock-api.ts`, `e2e/backoffice-api/users.spec.ts`, `AGENTS.md`, `README.md`, `docs/tarefas/*`,
> `docs/validacoes/bundle.md`): reler logo antes de editar e fazer só edições pontuais. Rotas, menu, guard e
> `staff-session` não mudam.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: contrato sincronizado, cliente regerado e entrada própria.

- [x] T001 Rodar `npm run api:sync` e `npm run api:generate`; conferir que `audit-controller-list.ts` e
      `audit-controller-verify.ts` passam a devolver o corpo tipado (`Page` de registros e resultado da verificação)
      e anotar em research.md (R1) como a API declarou `actorType`, `result`, `action`, `resourceType` e `metadata`;
      commit separado só com `openapi/` e `projects/shared/src/lib/api/generated/`
- [x] T002 Entrada `@canal/shared/api/admin/audit` em `projects/shared/src/api/admin-audit.ts` (as 2 funções
      `audit-controller-*`, importadas do arquivo de cada uma) e o caminho em `tsconfig.json` (edição pontual);
      `npm run api:check` (R1)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tipos, rótulos, serviço e simulador usados pelas duas histórias.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever antes e ver falhar)

- [x] T003 [P] Testes do simulador em `tools/mock-api/audit.test.mjs` (contracts/mock-audit-api.md): 401 sem sessão,
      403 com `ACCESS_DENIED` para a Gestora, 120 registros em ordem decrescente, `limit` padrão 50 e máximo 100,
      cursor sem repetir nem pular, cada filtro (ator, ação, tipo, id do recurso, período), 400 para UUID inválido,
      ação fora do catálogo, parâmetro desconhecido, cursor inválido e `from > to`; registros de denunciante com
      `actorUserId` `null` e o id 7 com IP; cenários `audit: empty | error` e `verification: ok | broken |
anchored | error | slow`
- [x] T004 [P] Teste de contrato em `tools/mock-api/audit-contract.test.mjs`: respostas 200 da lista (com e sem
      filtros, página com cursor) e da verificação (cada cenário) contra os schemas de `openapi/admin.json`
      (`loadContract`, como `settings-contract.test.mjs`)
- [x] T005 [P] Testes de `AUDIT/audit-labels.spec.ts`: todo valor do catálogo gerado (ação, tipo de recurso, ator,
      resultado) tem rótulo não vazio e distinto; `actionLabel` e `resourceTypeLabel` com código desconhecido
      devolvem o texto genérico com o código; opções em ordem alfabética do rótulo (R6, SC-003)
- [x] T006 [P] Testes de `AUDIT/audit.api.spec.ts` (`HttpTestingController`): `list` envia só os filtros presentes,
      `limit: 50`, `after` quando houver, com `API_CALLER_HANDLES` [400]; `verify` faz `POST` sem corpo e sem
      `API_CALLER_HANDLES`; ambos devolvem o corpo (R4, R7)

### Implementação

- [x] T007 Tipos derivados e `AuditFilters` em `AUDIT/audit.types.ts` (data-model.md; sem tipo de resposta à mão)
- [x] T008 [P] Rótulos em `AUDIT/audit-labels.ts` (`ACTION_LABELS`, `RESOURCE_TYPE_LABELS`, `ACTOR_TYPE_LABELS`,
      `RESULT_LABELS`, `RESULT_TONES`, `actionLabel`, `resourceTypeLabel`, `ACTION_OPTIONS`,
      `RESOURCE_TYPE_OPTIONS`) até T005 passar
- [x] T009 [P] `AuditApi` em `AUDIT/audit.api.ts` (`list(filters, after)`, `verify()`, `PAGE_SIZE = 50`) até T006
      passar
- [x] T010 Simulador em `tools/mock-api/audit.mjs`, ligado em `tools/mock-api/server.mjs` (pontual); conta
      `auditora` em `tools/mock-api/auth.mjs` (pontual); `STAFF.auditora` e os cenários `audit` e `verification` em
      `e2e/support/mock-api.ts` (pontual), até T003 e T004 passarem
- [x] T011 [P] Fábricas de registro e de página para os testes em `AUDIT/audit.testing.ts` (equipe, denunciante com
      IP preenchido, sistema, metadata aninhada)

**Checkpoint**: base pronta; as histórias podem começar.

---

## Phase 3: User Story 1 - Consultar quem fez o quê e quando (Priority: P1) 🎯 MVP

**Goal**: o Auditor lista, filtra e detalha os registros da trilha, com "Carregar mais".

**Independent Test**: no simulador, como Auditora, conferir colunas e rótulos, detalhes de equipe (IP e navegador) e
de denunciante (sem), metadata em lista, cada filtro (inclusive na URL e ao voltar) e "Carregar mais"; como Gestora,
sem menu e acesso negado.

### Testes (escrever antes e ver falhar)

- [x] T012 [P] [US1] Testes de `AUDIT/audit-filters.spec.ts`: `filtersFromParams` ignora valor inválido (UUID, ação
      e tipo fora do catálogo, id fora do formato, data inválida, `to` antes de `from`); `filtersToParams` só com os
      presentes; `toListParams` converte `from`/`to` para início e fim do dia local em ISO; validadores do
      formulário com as mensagens do contrato (R3)
- [x] T013 [P] [US1] Testes de `AUDIT/audit-metadata.spec.ts`: rótulo de chave conhecida e chave desconhecida como
      veio; booleano "Sim"/"Não"; lista unida por vírgula; data ISO no formato exato; objeto aninhado como filhos;
      `null` como "Vazio"; `metadata` `null` ou não objeto → lista vazia; nenhuma saída como HTML (R5)
- [x] T014 [P] [US1] Testes de `AUDIT/audit-record-details.spec.ts` (**privacidade**): equipe mostra pessoa, IP e
      navegador ("Não registrado" se `null`); denunciante e sistema **não** mostram IP nem navegador mesmo com valor
      na resposta (o texto do IP e do user agent não aparece no DOM); metadata em `dl` aninhada; "Sem detalhes
      adicionais" (FR-004, FR-005, FR-006)
- [x] T015 [P] [US1] Testes de `AUDIT/audit-table.spec.ts`: cabeçalhos e `caption`; data com segundos; ator
      "Denunciante", "Sistema", "Equipe" + UUID; recurso com rótulo e id; chip de resultado com texto; botão
      "Detalhes do registro {id}" alterna `aria-expanded` e a linha de detalhes; IP do denunciante nunca no DOM da
      tabela (R5)
- [x] T016 [P] [US1] Testes de `AUDIT/audit-filters-form.spec.ts`: rótulos, opções com "Todas"/"Todos", erros do
      contrato ligados aos campos, "Aplicar" com erro não emite e foca o primeiro campo inválido, "Aplicar" válido
      emite os filtros, "Limpar filtros" só com filtro aplicado (R3)
- [x] T017 [US1] Testes de `AUDIT/audit-trail-page.spec.ts`: lê filtros da URL e pede a primeira página; aplicar
      navega com os filtros na query string; "Carregar mais" acrescenta e anuncia; resposta antiga descartada ao
      trocar filtros; 400 na primeira página → mensagem de filtros e "Limpar filtros"; 400 no cursor → recomeça e
      anuncia; 500 → "Não foi possível carregar a trilha." e "Tentar de novo"; falha em "Carregar mais" mantém a
      lista; vazia com e sem filtro; detalhes abertos fecham ao trocar filtros (R4)

### Implementação

- [x] T018 [P] [US1] `AUDIT/audit-filters.ts` até T012 passar
- [x] T019 [P] [US1] `AUDIT/audit-metadata.ts` (`metadataEntries`, `METADATA_KEY_LABELS`) até T013 passar
- [x] T020 [US1] `AUDIT/audit-record-details.ts` até T014 passar
- [x] T021 [US1] `AUDIT/audit-table.ts` (padrão "Tabela de dados", só tokens) até T015 passar
- [x] T022 [P] [US1] `AUDIT/audit-filters-form.ts` (Reactive Form tipado, `FormFieldError`) até T016 passar
- [x] T023 [US1] `AUDIT/audit-trail-page.ts` (substitui o placeholder; mesmo seletor e nome de classe) até T017 passar
- [x] T024 [US1] e2e no simulador em `e2e/backoffice/audit.spec.ts` (US1): colunas e rótulos; detalhes de equipe e
      de denunciante (id 7: o IP `203.0.113.77` e `SIMULADA-UA` nunca na página); metadata em lista; filtro por ação
      e por período com a URL e o voltar; "Carregar mais"; filtro inválido sem requisição; cenários `empty` e
      `error`; Gestora sem menu e com acesso negado em `/auditoria`; axe da tela com detalhes abertos (claro e escuro)
      — pela trava do e2e

**Checkpoint**: US1 funcional e testada sozinha (MVP). Relatório curto ao coordenador.

---

## Phase 4: User Story 2 - Verificar a integridade da cadeia (Priority: P2)

**Goal**: "Verificar integridade" com progresso e resultado em destaque.

**Independent Test**: no simulador, cenários `ok`, `broken`, `anchored`, `error` e `slow`.

### Testes (escrever antes e ver falhar)

- [x] T025 [P] [US2] Testes de `AUDIT/audit-verification-panel.spec.ts`: botão indisponível e `LoadingState` durante a
      verificação; segundo clique ignorado; íntegra com quantidade (singular e plural, separador de milhar) e
      horário; divergente com o primeiro id em destaque e `role="alert"`; âncora; erro volta ao estado parado;
      destruir o componente durante a verificação descarta a resposta (R7)

### Implementação

- [x] T026 [US2] `AUDIT/audit-verification-panel.ts` e inclusão na `AUDIT/audit-trail-page.ts` até T025 passar
- [x] T027 [US2] e2e no simulador em `e2e/backoffice/audit.spec.ts` (US2): `slow` mostra o progresso; `ok`, `broken`
      e `anchored` com os textos do contrato; `error` com a mensagem global e o botão de volta; axe com resultado
      divergente — pela trava do e2e

**Checkpoint**: US1 e US2 funcionando.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [x] T028 [P] Design system: `docs/design-system/components/AuditTrail/README.md` e `preview.html` (linha de
      detalhes e resultado da verificação); `DataTable/README.md` cita a trilha (R10)
- [x] T029 [P] Documentação: `docs/tarefas/10-backoffice-auditoria.md` (critérios marcados) e `docs/tarefas/README.md`
      se listar o andamento; `AGENTS.md` (regra da trilha: entrada `admin/audit`, IP/navegador só da equipe, simulador
      `audit.mjs`, conta `auditora`) e `README.md` (telas e simulador) — edições pontuais, relendo antes
- [x] T030 Bundle: `npm run build`, `npm run check:build`; registrar em `docs/validacoes/bundle.md` (edição pontual)
      que o bundle inicial do backoffice não cresceu e o tamanho do chunk da trilha
- [x] T031 Checagens, cada uma em separado: `npm run lint`, `npm run lint:rules`, `npm test`,
      `npm run test:scripts`, `npm run build`, `npm run check:build`, `npm run check:styles`, `npm run api:check` e
      `npm run e2e` (só Chromium, pela trava); corrigir o que falhar
- [x] T032 e2e real: passo da trilha em `e2e/backoffice-api/users.spec.ts` com a pessoa Auditora que o teste já cria,
      no contexto dela, antes de qualquer mudança que lhe tire o perfil (abrir a trilha, ver a própria entrada com o
      ator "Equipe", filtrar por ação, verificar a integridade e ver "Cadeia íntegra"), sem nova entrada da
      Administradora (R9); rodar `npm run e2e:api` uma vez, pelo comando com a espera de 15 minutos
- [x] T033 Roteiro manual do quickstart.md contra o simulador (e, se houver uma pessoa Auditora na API de dev, pelo
      `npm run dev:up`); registrar o resultado no relatório
      — coberto pelos e2e da trilha no simulador (US1 e US2) e pelo passo do e2e real; roteiro manual na API de dev
      pendente (não há pessoa Auditora lá fora do e2e)

---

## Dependencies & Execution Order

- **Setup (T001–T002)**: depende do aviso da API (Q1). T002 depende de T001.
- **Foundational (T003–T011)**: depende do Setup. T007 antes de T008/T009/T011. T010 depende de T001 (o contrato
  do teste T004 vem do `admin.json` sincronizado).
- **US1 (T012–T024)**: depende da Foundational. T020 antes de T021; T021 e T022 antes de T023; T024 por último.
- **US2 (T025–T027)**: depende da Foundational e de T023 (o painel entra na página).
- **Polish (T028–T033)**: depois das histórias; T032 é a última rodada e só uma vez.

### Parallel Opportunities

- T003, T004, T005, T006 juntos; T008, T009, T011 juntos.
- Em US1: T012–T016 juntos; T018, T019, T022 juntos.
- T028 e T029 juntos.

## Implementation Strategy

1. Setup e Foundational (com o cliente regerado).
2. US1 completa → checagens parciais → relatório curto (MVP).
3. US2.
4. Polish, checagens completas, e2e real uma vez, relatório final.
