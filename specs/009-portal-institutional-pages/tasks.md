---
description: 'Tarefas da feature 009: páginas institucionais do portal'
---

# Tasks: Páginas institucionais do portal

**Input**: Design documents from `specs/009-portal-institutional-pages/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`privacy-notice-text.md`,
`help-faq-text.md`, `ui-contracts.md`), quickstart.md

**Tests**: obrigatórios para cada regra de privacidade (constituição, princípio VI), escritos antes da implementação e
vistos falhando: página não encontrada sem o endereço, campos pendentes do aviso listados, rascunho intacto na
indisponibilidade. Os demais seguem a spec (unitários de conteúdo e páginas; e2e com axe e layout).

**Organization**: tarefas agrupadas por user story, em ordem de prioridade (P1: US1 e US4; P2: US2 e US3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US4)
- `PORTAL/` = `projects/portal/src/app/`; `NEW/` = `PORTAL/features/new-report/`

> Coordenação: `PORTAL/app.routes.ts`, `tools/mock-api/server.mjs`, `e2e/support/mock-api.ts`, `e2e/portal/routes.ts`,
> `README.md`, `AGENTS.md`, `docs/tarefas/*` e `docs/design-system/README.md` são compartilhados: reler logo antes de
> editar, edição pontual. Nada em `PORTAL/features/tracking/`. e2e pela trava `web-e2e.lock`; commits pela trava
> `web-git.lock`, `git add` só com caminhos explícitos.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: linha de base do bundle.

- [x] T001 Medir o bundle inicial do portal antes da feature (`npm run build`, total inicial do portal) e anotar em
      `docs/validacoes/bundle.md` (seção da feature 009, "antes") (R11, SC-006)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: nenhum pré-requisito comum bloqueia as histórias: cada uma toca arquivos próprios. Só a lista de rotas do e2e
é compartilhada e entra na US3. As histórias podem começar logo depois da T001.

---

## Phase 3: User Story 1 - Ler o aviso de privacidade antes de denunciar (Priority: P1) 🎯 MVP

**Goal**: aviso completo e validado (sem a faixa), com versão, data, índice com foco na seção, espaços reservados e as
seções de FR-001, na página e no diálogo da revisão.

**Independent Test**: `/privacidade` e o diálogo da revisão mostram versão, data e todas as seções, sem a faixa; espaços
reservados visíveis; axe em claro e escuro, 320 px e zoom de 200%.

### Testes (escrever antes e ver falhar)

- [x] T002 [P] [US1] Testes do conteúdo em `PORTAL/features/privacy/privacy-notice.content.spec.ts` (data-model): versão e
      data não vazias e data válida; prazos preenchidos inteiros de 30 a 3.650 (fora disso falha); `validated` com campos
      `null` é aceito; `pendingFields` devolve os rótulos dos campos `null` e o teste fixa a lista atual (os 5 dados da
      empresa e os 3 prazos); o conteúdo entregue é `validated`; as 13 seções de FR-001 existem na ordem, com
      ids estáveis; `resolvePart` devolve o texto do campo ("180 dias" para prazo) ou `[a preencher: <rótulo>]`
- [x] T003 [P] [US1] Testes do componente em `PORTAL/features/privacy/privacy-notice-content.spec.ts`: linha "Versão … ·
      atualizada em dd/MM/yyyy"; faixa `role="note"` só com `for-dpo-review` (e ausente com `validated`); índice com
      um botão por seção quando `showToc` e sem índice quando não; o clique põe o foco no `h2` da seção (`tabindex="-1"`); um `h2` por seção; espaço reservado em `span.placeholder`; nenhum uso de
      `innerHTML` (texto com `<b>` aparece literal)

### Implementação

- [x] T004 [US1] Criar `PORTAL/features/privacy/privacy-notice.content.ts`: tipos (`PrivacyNoticeData`, `NoticeSection`,
      `NoticeBlock`, `TextPart`), `resolvePart`, `validatePrivacyNotice`, `pendingFields` e os dados com
      `status: 'validated'`, `version: '1.0'`, `date: '2026-11-28'`, `organization` e `retentionDays` em `null`, e as seções transcritas de
      `contracts/privacy-notice-text.md` (R1, R2, R3, R9)
- [x] T005 [US1] Reescrever `PORTAL/features/privacy/privacy-notice-content.ts`: entrada `showToc`, linha de versão com
      `PortalDatePipe`, faixa de validação (`--canal-warning-container`/`--canal-on-warning-container`, borda
      `var(--canal-border)`, raio `--mat-sys-corner-small`), `nav aria-label="Seções do aviso"` com botões que rolam até o `h2` e põem o
      foco nele (sem `anchorScrolling` e sem mudar a URL), seções e listas por `@for`, espaço reservado destacado; estilos só com tokens; largura de leitura 65ch (depende de T004)
- [x] T006 [US1] `PORTAL/features/privacy/privacy-notice-page.ts` com `showToc` ligado e
      `PORTAL/features/privacy/privacy-notice-dialog.ts` sem índice (conteúdo rola no diálogo, "Fechar" visível) (depende
      de T005)
- [x] T007 [P] [US1] e2e em `e2e/portal/institutional.spec.ts` (fixture `privacyGuards`): link do rodapé abre o aviso;
      versão e data visíveis e faixa ausente; as seções de SC-001 presentes pelo título; botão do índice leva o foco ao
      `h2` da seção (`toBeFocused`) e a URL não muda; diálogo da
      revisão mostra a mesma versão e, ao fechar, o rascunho continua (reaproveitar `new-report-helpers.ts`); num `test.describe('aviso de privacidade')` próprio; axe no
      diálogo aberto já coberto em `e2e/portal/a11y.spec.ts` (conferir que continua passando com o texto novo)
- [x] T008 [P] [US1] `docs/validacoes/aviso-de-privacidade.md`: validação do texto informada pelo usuário em 28/11/2026
      (inclusive base legal, compartilhamento, backups, trilha de 5 anos, direitos dos citados e "quando disponível"
      para identificação e anexos); pendência dos 8 campos (dados da empresa e prazos); como preencher (resumo do
      `quickstart.md`); risco da sincronização manual dos prazos com o backoffice; checklist de fidelidade às decisões
      (tabela R10 de `research.md`: conferir a cada mudança do texto) (M4)

**Checkpoint**: aviso completo e testável sozinho.

---

## Phase 4: User Story 4 - Canal fora do ar sem perder o rascunho (Priority: P1)

**Goal**: 502/503/504 na etapa de categoria e no envio mostram a mensagem de indisponibilidade, sem a mensagem padrão
sobreposta, com o rascunho intacto e "Tentar de novo".

**Independent Test**: simulador com `categories`/`submit: 'unavailable'`; mensagem certa uma vez; rascunho intacto; envio
concluído depois que o simulador volta.

### Testes (escrever antes e ver falhar)

- [x] T009 [P] [US4] Testes do simulador em `tools/mock-api/server.test.mjs`: `categories: 'unavailable'` e
      `submit: 'unavailable'` respondem 503 sem `code`, com `no-store`; os outros valores não mudam
- [x] T010 [P] [US4] Testes em `NEW/service-unavailable.spec.ts`: 502, 503 e 504 são indisponibilidade; 0, 500, 409 e erro
      que não é HTTP não são
- [x] T011 [P] [US4] Testes em `NEW/review-page.spec.ts`: envio com 503 (e 502, 504) mostra a mensagem `unavailable` em
      `role="alert"`, mantém o rascunho e "Tentar de novo" reenvia o mesmo; 500 continua com `generic`; a chamada de envio
      leva `API_CALLER_HANDLES` com 409, 413, 502, 503 e 504
- [x] T012 [P] [US4] Testes em `NEW/steps/category-step.spec.ts`: 503 nas categorias mostra a mensagem de
      indisponibilidade com "Voltar" e "Tentar de novo", e o rascunho continua; 500 continua com a mensagem atual; a
      leitura leva `API_CALLER_HANDLES` com 502, 503 e 504
- [x] T013 [P] [US4] e2e em `e2e/portal/new-report-draft.spec.ts` (edição pontual): `submit: 'unavailable'` → mensagem de
      indisponibilidade, sem "Algo deu errado do nosso lado", rascunho visível, volta a `ok` e "Tentar de novo" leva ao
      protocolo; `categories: 'unavailable'` → mensagem na etapa, "Tentar de novo" carrega depois de voltar a `ok` e a
      escolha da etapa anterior continua; `expectNoBlocking` (axe) nos dois estados de indisponibilidade, em claro e
      escuro (M1)

### Implementação

- [x] T014 [US4] Simulador (edição pontual): `unavailable` em `categories` e `submit` em `tools/mock-api/server.mjs`
      (reusar `unavailable()`) e os tipos em `e2e/support/mock-api.ts` (R8)
- [x] T015 [US4] Criar `NEW/service-unavailable.ts` (`SERVICE_UNAVAILABLE_STATUSES`, `isServiceUnavailable`) (R7)
- [x] T016 [US4] `NEW/report-submission.api.ts`: `SUBMIT_HANDLED_STATUSES` com 502, 503 e 504; categorias com
      `HttpContext` de `API_CALLER_HANDLES` (de `@canal/shared/http`) com `SERVICE_UNAVAILABLE_STATUSES` (depende de T015)
- [x] T017 [US4] `NEW/review-page.ts`: falha `unavailable` e a mensagem de `contracts/ui-contracts.md` (depende de T015,
      T016)
- [x] T018 [US4] `NEW/steps/category-step.ts`: estado `unavailable` com a mensagem em `role="alert"`, "Voltar" e "Tentar de
      novo" (depende de T015, T016)

**Checkpoint**: indisponibilidade no envio coberta, rascunho preservado.

---

## Phase 5: User Story 2 - Tirar dúvidas na ajuda (Priority: P2)

**Goal**: ajuda com as sete perguntas em acordeão acessível por teclado.

**Independent Test**: `/ajuda` com as perguntas fechadas, abrir e fechar por teclado com `aria-expanded`; axe.

### Testes (escrever antes e ver falhar)

- [x] T019 [P] [US2] Testes em `PORTAL/features/help/help.content.spec.ts`: as cinco perguntas obrigatórias da PINF-03
      existem (ids); toda pergunta termina com "?"; todo link aponta para `/`, `/nova-denuncia`, `/consultar` ou
      `/privacidade`
- [x] T020 [P] [US2] Testes em `PORTAL/features/help/help-page.spec.ts`: h1 "Ajuda"; um painel por pergunta, todos fechados;
      cabeçalho com `aria-expanded="false"`, que muda para `true` ao abrir; vários abertos ao mesmo tempo; links com
      `routerLink`

### Implementação

- [x] T021 [US2] Criar `PORTAL/features/help/help.content.ts` com o texto de `contracts/help-faq-text.md` (data-model
      `FaqItem`)
- [x] T022 [US2] Reescrever `PORTAL/features/help/help-page.ts`: `PageHeader` com subtítulo, `cdkAccordion multi`, `h2` com botão e
      região por pergunta (R4: o `MatExpansionModule` levava o `FocusKeyManager` ao bundle inicial), parágrafos e links por `@for`; estilos só com tokens (depende de T021) (R4)
- [x] T023 [P] [US2] e2e em `e2e/portal/institutional.spec.ts`: Tab até a primeira pergunta, Enter abre (`aria-expanded`
      true e resposta visível), Espaço fecha; link "Consultar uma denúncia" de uma resposta abre a consulta; axe com todos
      os painéis abertos, em claro e escuro, e sem rolagem horizontal a 320 px; num `test.describe('ajuda')` próprio

**Checkpoint**: ajuda completa.

---

## Phase 6: User Story 3 - Endereço inexistente mostra uma página clara (Priority: P2)

**Goal**: curinga leva à página não encontrada, sem repetir o endereço.

**Independent Test**: `/qualquer-coisa` e `/nova-denuncia/inexistente` mostram a página com os links; o endereço não
aparece na página nem no título; axe.

### Testes (escrever antes e ver falhar)

- [x] T024 [P] [US3] Testes em `PORTAL/features/not-found/not-found-page.spec.ts` com `RouterTestingHarness` e as rotas
      reais (`routes` de `PORTAL/app.routes.ts`): `/sentinela-DV-404` mostra "Página não encontrada" e o texto
      `sentinela-DV-404` não aparece no DOM nem no título; `/nova-denuncia/xyz` também cai na página (sem montar o fluxo);
      título "Página não encontrada | Canal de Denúncias"; links para `/`, `/nova-denuncia` e `/consultar`
- [x] T025 [P] [US3] e2e em `e2e/portal/institutional.spec.ts`: endereço com texto sentinela mostra a página, o texto não
      aparece em `page.content()` nem em `page.title()`; "Ir para o início" abre a página inicial; recarregar mantém a
      página; acrescentar um caminho desconhecido a `PORTAL_ROUTES` em `e2e/portal/routes.ts` (rotas sem rastros, axe e
      layout passam a cobrir a página) e conferir o comentário do arquivo; num `test.describe('página não encontrada')`
      próprio

### Implementação

- [x] T026 [US3] Criar `PORTAL/features/not-found/not-found-page.ts` (texto e ações de `contracts/ui-contracts.md`; não
      injeta `Router`, `Location` nem `ActivatedRoute`) (R5)
- [x] T027 [US3] `PORTAL/app.routes.ts` (reler antes; edição pontual): curinga com `title` e `loadComponent` da página nova
      no lugar de `redirectTo: ''`; atualizar o comentário do arquivo (R5, R6) (depende de T026)

**Checkpoint**: as quatro histórias funcionam sozinhas.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T028 [P] Design system: em `docs/design-system/README.md` (reler antes; edição pontual), linha "Canal indisponível"
      na tabela de voz e os padrões `PrivacyNotice`, `FaqAccordion` e `NotFound` na lista de componentes; criar
      `docs/design-system/components/PrivacyNotice/`, `FaqAccordion/` e `NotFound/` (README e `preview.html` só com
      tokens, como os existentes) (FR-019)
- [x] T029 [P] `docs/tarefas/04-portal-paginas-institucionais.md` (reler antes; edição pontual): marcar os critérios
      entregues de PINF-02 (texto validado, informado pelo usuário em 28/11/2026), PINF-03 e PINF-04, com a nota da
      pendência dos dados da empresa e dos prazos e o caminho de `docs/validacoes/aviso-de-privacidade.md`
- [x] T030 [P] `README.md` (seção Telas: ajuda, aviso e página não encontrada, com a pendência dos dados da
      empresa e dos prazos no aviso) e `AGENTS.md` (uma linha: conteúdo
      institucional em arquivos `*.content.ts`, só interpolado; campos pendentes do aviso listados por `pendingFields`; indisponibilidade 502/503/504
      tratada na tela do envio; página não encontrada não mostra o endereço) — reler antes; edições pontuais
- [x] T031 Medir o bundle depois (`npm run build && npm run check:build`), anotar em `docs/validacoes/bundle.md` e conferir
      crescimento inicial ≤ 2 kB (SC-006)
- [x] T032 Rodar `npm run lint`, `npm run format:check`, `npm run check:styles`, `npm test`, `npm run test:scripts`,
      `npm run lint:rules` e, pela trava, `npm run e2e`; corrigir o que falhar
- [ ] T033 Validar o `quickstart.md` à mão no `dev:up:mock` (aviso, diálogo, ajuda por teclado, 404, indisponibilidade)
      — não feito nesta rodada (os mesmos fluxos estão nos e2e); fica para a validação do usuário

---

## Dependencies & Execution Order

- **Setup (T001)** antes de tudo (medição "antes").
- **US1, US4, US2, US3** independentes entre si (arquivos diferentes). Única ligação: os e2e de US1, US2 e US3 dividem
  `e2e/portal/institutional.spec.ts`, cada uma no próprio `test.describe` (B2), escritas em sequência.
- Dentro de cada história: testes → conteúdo/utilitário → componente → rota/e2e.
- **Polish** depois das histórias; T031 e T032 por último.

## Parallel Example: User Story 1

```text
T002 privacy-notice.content.spec.ts   |  T003 privacy-notice-content.spec.ts  |  T008 docs/validacoes/aviso-de-privacidade.md
```

## Parallel Example: User Story 4

```text
T009 server.test.mjs  |  T010 service-unavailable.spec.ts  |  T011 review-page.spec.ts  |  T012 category-step.spec.ts
```

## Implementation Strategy

1. **MVP**: T001, US1 (aviso) e US4 (indisponibilidade), as duas P1; validar e commitar cada uma.
2. **Incremento**: US2 (ajuda) e US3 (página não encontrada).
3. **Fechamento**: Polish (design system, backlog, README/AGENTS, bundle, verificação completa).
4. Um commit por história (`feat: … (USn do 009-portal-institutional-pages)`), pela trava de commits.
