---
description: 'Tarefas da feature 006: design system aplicado aos dois apps'
---

# Tasks: Design system aplicado aos dois apps

**Input**: Design documents from `specs/006-design-system-alignment/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/design-tokens.md, quickstart.md

**Tests**: obrigatórios. Cada regra de contraste, peso e token tem teste que falha se for quebrada (constituição,
princípio VI; DSYS-02 a DSYS-04 pedem teste automatizado). Escritos antes da implementação e vistos falhando. e2e só no
Chromium; `e2e:api` fora desta feature.

**Organization**: tarefas agrupadas por user story (US1 a US6 da spec), na ordem DSYS-02 a DSYS-07.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem depender de tarefa incompleta)
- **[Story]**: user story da tarefa (US1 a US6)
- Caminhos a partir da raiz do repositório

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: linha de base e utilitários de teste comuns.

- [x] T001 Registrar a linha de base: `npm run build` e anotar o "Initial total" dos dois apps no plano (portal
      417,20 kB e backoffice 392,45 kB no `a1219b2`; conferir que não mudou) em `specs/006-design-system-alignment/plan.md`
- [x] T002 [P] Utilitário de cor dos e2e em `e2e/support/contrast.ts`: `resolveColor(page, cssValue)` (sonda criada no
      `page.evaluate`, `element.style.color` pelo CSSOM, lê `getComputedStyle().color`, remove a sonda), `contrast(a, b)`
      (WCAG), `deltaE(a, b)` (CIE76 em CIELAB D65) e `effectiveBackground(locator)` (sobe até o primeiro fundo não
      transparente) (research R2)
- [x] T003 [P] Utilitário de acessibilidade em `e2e/support/a11y.ts`: `WCAG_TAGS` com `wcag2a`, `wcag2aa`, `wcag21a`,
      `wcag21aa` e `wcag22aa`, `waitForAnimations(page)` e `expectNoBlocking(page, where)` (sério ou crítico), extraídos
      das duas suítes `a11y.spec.ts` (research R7)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: tokens do tema e a checagem de estilos que todas as histórias usam.

**⚠️ CRITICAL**: nenhuma história começa antes desta fase.

### Testes (escrever antes e ver falhar)

- [x] T004 Testes de `scripts/check-styles.test.mjs` (`node --test`, contracts/design-tokens.md): para cada regra, um
      componente de exemplo com `styles:` e um `.scss` que reprovam (hex, `rgb()`, nome de cor; `font-weight: 600`;
      `padding: 1.5rem`; `gap: 0.35rem`; `border-radius: 8px`; `outline-variant` fora das exceções) e os que passam
      (`var(--canal-space-100)`, `calc(-1 * var(--canal-space-075))`, `max(var(--canal-gutter-inline), env(...))`, `0`,
      `auto`, `currentColor`, `700`, e a declaração dos próprios tokens no tema, como `--canal-space-100: 1rem`); saída com
      arquivo e linha; modo `--warn` sai com 0 e lista os problemas (analyze L4)

### Implementação

- [x] T005 Tokens no tema em `projects/shared/src/lib/theme/_theme.scss` (data-model.md): parâmetro `$tertiary`
      (padrão `mat.$green-palette`) passado a `mat.theme` como `color: (primary: $palette, tertiary: $tertiary)`;
      `--canal-border: var(--mat-sys-outline)`; `--canal-warning-container` e `--canal-on-warning-container` com
      `light-dark()` dos tons 90 e 30 lidos de `mat.$yellow-palette` (`map.get`, nenhum hex à mão);
      `--canal-space-0125` a `--canal-space-200` e `--canal-gutter-inline`; `mat.card-overrides((outlined-outline-color:
var(--canal-border)))`. Conferir no CSS do build que as variáveis do Material continuam em `light-dark()` (R4)
- [x] T006 [P] Os dois apps passam a terciária explicitamente em `projects/portal/src/styles.scss` e
      `projects/backoffice/src/styles.scss` (`canal.app-theme(mat.$azure-palette, mat.$green-palette)` e o mesmo com
      `cyan`), com o comentário do motivo (R4)
- [x] T007 `scripts/check-styles.mjs` (research R6, contracts/design-tokens.md), com a lista de exceções comentada;
      script `check:styles` em `package.json` (padrão `--warn` até a T043); passo no job de qualidade de
      `.github/workflows/ci.yml` depois do `lint:rules`; `test:scripts` já roda o teste novo
- [x] T008 Levantamento: rodar `npm run check:styles -- --warn` e buscar `outline-variant` no CSS do build dos dois
      apps (`dist/*/browser/*.css` e chunks); registrar a lista de ocorrências por arquivo e de componentes do Material
      que delimitam conteúdo com `outline-variant` em `specs/006-design-system-alignment/research.md` (seção R1,
      "Levantamento de usos")

**Checkpoint**: tema com os tokens novos (ainda sem uso), checagem em modo de aviso, utilitários de teste prontos.

---

## Phase 3: User Story 1 - Bordas que delimitam conteúdo são visíveis (Priority: P1) 🎯 MVP

**Goal**: toda borda que delimita conteúdo usa `--canal-border` (≥ 3:1) nos quatro temas (DSYS-02).

**Independent Test**: `design-tokens.spec.ts` dos dois apps mede a borda do canal e a borda real dos cartões em claro e
escuro; acompanhamento com mensagens, placeholder e lista da equipe com bordas nítidas.

### Testes (escrever antes e ver falhar)

- [x] T009 [P] [US1] `e2e/portal/design-tokens.spec.ts` (bloco "borda"), em `light` e `dark` (`test.use({ colorScheme
})`): `--canal-border` ≥ 3:1 sobre `surface`, `surface-container` e `surface-container-high`; no acompanhamento com
      mensagens (`openTracking`), `border-top-color` de um cartão da equipe e de um do denunciante ≥ 3:1 sobre o fundo
      efetivo do cartão e sobre a página; `privacyGuards` ativo
- [x] T010 [P] [US1] `e2e/backoffice/design-tokens.spec.ts` (bloco "borda"), em `light` e `dark`: o mesmo para o token;
      borda do `mat-card` de um placeholder (ex.: `/painel`) e de um cartão de `/usuarios` ≥ 3:1

### Implementação

- [x] T011 [P] [US1] Cartões de mensagem com `1px solid var(--canal-border)` em
      `projects/portal/src/app/features/tracking/tracking-messages.ts`, e o quadro de prazo com `2px solid
var(--canal-border)` em `projects/portal/src/app/features/tracking/tracking-status.ts`
- [x] T012 [P] [US1] Cartões da equipe com `var(--canal-border)` em
      `projects/backoffice/src/app/features/users/users-page.ts` (o comentário passa a citar o token)
- [x] T013 [US1] Demais ocorrências do levantamento (T008) que delimitam conteúdo passam a `--canal-border` (inclusive
      overrides de componentes do Material, se houver); os divisores decorativos que ficam com `outline-variant` entram
      na lista de exceções do `scripts/check-styles.mjs` com o motivo. No mesmo commit da história (regra do `AGENTS.md`,
      analyze H1): `docs/design-system/tokens.json` ganha `canal-border` e o `usage` de `mat-sys-outline-variant` passa a
      divisor decorativo; `docs/design-system/components/MessageThread/` e `PagePlaceholder/` (README e preview) com a
      borda nova. `scripts/check-build-output.mjs` (com caso em `check-build-output.test.mjs`) passa a reprovar
      `outline-variant` no CSS e no JS do build, exceto como valor de reserva de um token de componente que o tema
      sobrescreve (hoje só `--mat-card-outlined-outline-color`), para um componente do Material novo não trazer de volta a
      borda fraca (analyze M3)

**Checkpoint**: T009 e T010 verdes; nenhuma borda delimitadora em `outline-variant`.

---

## Phase 4: User Story 2 - Pesos de fonte que existem no bundle (Priority: P2)

**Goal**: só 400, 500 e 700 no código e no build, com checagem automática (DSYS-03).

**Independent Test**: `check:build` e `check:styles` reprovam um `font-weight: 600` de propósito; nenhum 600 no código.

### Testes (escrever antes e ver falhar)

- [x] T014 [US2] Caso novo em `scripts/check-build-output.test.mjs`: build de exemplo com `font-weight:600` num CSS e
      numa string de estilo de um chunk JS reprova com o arquivo; `font-weight:100 700` dentro de `@font-face` e
      `font-weight:var(--x)` passam

### Implementação

- [x] T015 [US2] Checagem de peso de fonte em `scripts/check-build-output.mjs` (research R3): valores permitidos 400,
      500, 700, `normal`, `bold`, `inherit` e `var(...)`; blocos `@font-face` ignorados; mensagem no formato de
      contracts/design-tokens.md
- [x] T016 [P] [US2] `font-weight: 600` → `700` no portal: `projects/portal/src/app/features/new-report/wizard-progress.ts`,
      `review-page.ts`, `protocol-issued-page.ts` (mesmo diretório), `projects/portal/src/app/features/tracking/tracking-status.ts`,
      `tracking-access-page.ts` e `expiry-banner.ts` (mesmo diretório)
- [x] T017 [P] [US2] `font-weight: 600` → `700` no backoffice: `projects/backoffice/src/app/features/auth/login-page.ts`,
      `mfa-challenge-page.ts`, `mfa-enrollment-page.ts` e `recovery-codes-page.ts` (mesmo diretório)
- [x] T018 [US2] `npm run build && npm run check:build` verde; `check:styles -- --warn` sem nenhum aviso de peso. No
      mesmo commit (analyze H1): o README do design system troca a nota de `font-weight: 600` pelo peso 700 dos termos e
      da etapa atual; `docs/design-system/components/WizardProgress/`, `ExpiryBanner/`, `ProtocolReceipt/` e
      `components/bundle.css` com 700

**Checkpoint**: zero 600 no código e no build; as duas checagens reprovam um 600 novo.

---

## Phase 5: User Story 3 - Status distinguíveis pela cor, sem depender dela (Priority: P1)

**Goal**: cinco tons com fundos diferentes (ΔE ≥ 10) e texto ≥ 4,5:1 nos quatro temas; aviso de expiração do
backoffice na cor de atenção (DSYS-04).

**Independent Test**: `design-tokens.spec.ts` (bloco "status") nos quatro temas; axe nas telas com status; bundle
medido.

### Testes (escrever antes e ver falhar)

- [x] T019 [P] [US3] Bloco "status" em `e2e/portal/design-tokens.spec.ts`, em `light` e `dark`: para os cinco pares de
      data-model.md, contraste ≥ 4,5:1; ΔE ≥ 10 entre quaisquer dois fundos; `--mat-sys-tertiary` a ΔE ≥ 10 de
      `--mat-sys-primary`; no acompanhamento (`report: awaiting`), o chip real tem fundo e texto iguais aos do par de
      atenção
- [x] T020 [P] [US3] Bloco "status" em `e2e/backoffice/design-tokens.spec.ts`, em `light` e `dark`: os mesmos pares e
      distâncias; em `/usuarios`, os chips reais "Ativa" (sucesso), "Bloqueada" (atenção) e "Desativada" (neutro) com as
      cores dos pares; o aviso de expiração (relógio do simulador, como em `a11y.spec.ts`) com o par de atenção; `--mat-sys-primary` sobre
      `--canal-warning-container` ≥ 4,5:1 (texto do botão "Sair") e, portanto, ≥ 3:1 para o anel de foco (analyze M1)
- [x] T021 [P] [US3] Teste em `projects/shared/src/lib/ui/status-chip.spec.ts` (criar se não existir): cada tom aplica a
      classe `tone-*` e o texto do `label` aparece sempre (o significado está no texto, WCAG 1.4.1); em
      `projects/portal/src/app/features/tracking/tracking-status.spec.ts`, um status desconhecido vindo da API aparece com
      o tom padrão (`info`) e o texto (edge case da spec, analyze L5)

### Implementação

- [x] T022 [US3] `projects/shared/src/lib/ui/status-chip.ts`: tom `warning` com `var(--canal-warning-container)` e
      `var(--canal-on-warning-container)`; `border-radius: var(--mat-sys-corner-full)`; espaços com `--canal-space-0125`
      e `--canal-space-0625`; comentário do mapeamento atualizado
- [x] T023 [US3] `projects/backoffice/src/app/layout/session-expiry-banner.ts`: fundo e texto no par de atenção; espaços
      com tokens (`--canal-space-050`, `-075`, `-100`, `--canal-gutter-inline`); conferir
      `session-expiry-banner.spec.ts` verde
- [x] T024 [US3] Medir o bundle (`npm run build`) e registrar na tabela "Bundle inicial" de
      `specs/006-design-system-alignment/plan.md` a diferença parcial desta fase (FR-013). No mesmo commit (analyze H1):
      `tokens.json` com os valores novos de `mat-sys-tertiary*` e os tokens `canal-warning-*`; README do design system sem
      a nota de terciário igual ao primário, com o par de cada tom; `components/StatusChip/` e `SessionExpiryBanner/`
      (README e preview) com as cores novas

**Checkpoint**: T019 a T021 verdes; success e info diferentes; aviso de expiração amarelo.

---

## Phase 6: User Story 4 - Telas do portal no padrão (Priority: P2)

**Goal**: portal e lib `shared` só com tokens, axe e layout verdes em claro e escuro (DSYS-05).

**Independent Test**: `check:styles` sem aviso em `projects/portal` e `projects/shared`; `a11y.spec.ts` e
`layout.spec.ts` do portal verdes nos dois esquemas.

### Testes (escrever antes e ver falhar)

- [x] T025 [US4] `e2e/portal/a11y.spec.ts` passa a usar `e2e/support/a11y.ts` e a rodar todos os testes num laço por
      esquema (`light`, `dark`, com o esquema no nome do teste), inclusive rotas, envio com o aviso aberto, protocolo,
      acompanhamento, consulta com erro e saída (fim do acesso na consulta); em cada tela analisada, nenhum botão com nome
      "OK" (voz, analyze M2); rodar e registrar as violações novas (2.2 e escuro) que aparecerem
- [x] T026 [US4] `e2e/portal/layout.spec.ts` (e os testes de rolagem de `a11y.spec.ts`) em `light` e `dark`, 320 px e
      zoom de 200%, cobrindo início, etapas, revisão, protocolo, consulta, acompanhamento e mensagens

### Implementação

- [x] T027 [P] [US4] Lib: `projects/shared/src/lib/ui/page-header.ts`, `empty-state.ts`, `loading-state.ts`,
      `form-field-error.ts` e `page-placeholder.ts` (largura `var(--canal-content-max-width)`) só com tokens de espaço
- [x] T028 [P] [US4] Casca do portal em `projects/portal/src/app/app.ts`: espaços com tokens e `max(var(--canal-gutter-
inline), env(safe-area-inset-left))`; rodapé com `font: var(--mat-sys-body-medium)` no lugar de `0.875rem`
- [x] T029 [P] [US4] Início, ajuda e aviso de privacidade: `projects/portal/src/app/features/home/home-page.ts`
      (`gap: 0.35rem` → `var(--canal-space-025)`), `projects/portal/src/app/features/privacy/privacy-notice-content.ts`
- [x] T030 [P] [US4] Nova denúncia: `projects/portal/src/app/features/new-report/steps/step-styles.ts`,
      `steps/category-step.ts`, `steps/description-step.ts` (margem negativa como `calc(-1 * var(--canal-space-075))`),
      `steps/involved-step.ts`, `steps/reporter-type-step.ts`, `wizard-progress.ts`, `review-page.ts` e
      `protocol-issued-page.ts` (todos em `projects/portal/src/app/features/new-report/`)
- [x] T031 [P] [US4] Acompanhamento: `projects/portal/src/app/features/tracking/tracking-access-page.ts`,
      `tracking-page.ts`, `tracking-status.ts` (raio `var(--mat-sys-corner-small)`), `tracking-messages.ts` (raio),
      `tracking-timeline.ts` e `expiry-banner.ts` (raio)
- [x] T032 [US4] Corrigir as violações de axe e de rolagem encontradas na T025 e na T026 com tokens; se alguma exigir
      mudança de layout grande, parar e perguntar ao usuário (plan.md, Riscos)
- [x] T033 [US4] Revisão da voz (research R9) nas telas do portal com a lista de regras verificáveis (analyze M2):
      (1) maiúscula só no início da frase e em nomes; (2) tratamento por "você"; (3) botão começa com verbo; (4)
      confirmação com os dois botões dizendo o que fazem, nunca "OK"/"Cancelar"; (5) erro com o que aconteceu e o que
      fazer, ou um dos textos padronizados; (6) sem emoji. Corrigir desvios no componente e no teste que cita o texto;
      listar no commit as telas revistas e as regras que falharam
- [x] T034 [US4] `npm run check:styles -- --warn` sem aviso em `projects/portal` e `projects/shared`; testes unitários
      do portal e da lib verdes; testes de privacidade do portal (`privacy-guards`, rotas, `tracking-session`) sem
      mudança no que verificam. No mesmo commit (analyze H1): `tokens.json` com `canal-space-*` e `canal-gutter-inline`
      como tokens do tema e os componentes da lib afetados (`PageHeader`, `EmptyState`, `LoadingState`, `FormFieldError`)
      no design system

**Checkpoint**: portal e lib no padrão; axe e layout verdes em claro e escuro.

---

## Phase 7: User Story 5 - Telas do backoffice no padrão (Priority: P2)

**Goal**: backoffice só com tokens, axe e layout verdes em claro e escuro (DSYS-06).

**Independent Test**: `check:styles` sem aviso em todo `projects/`; `a11y.spec.ts` e `layout.spec.ts` do backoffice
verdes nos dois esquemas; checagem passa a reprovar.

### Testes (escrever antes e ver falhar)

- [x] T035 [US5] `e2e/backoffice/a11y.spec.ts` passa a usar `e2e/support/a11y.ts` e a rodar num laço por esquema:
      rotas, entrada com erro e desafio, primeiro acesso, acesso negado e perfil, aviso de expiração, lista da equipe e
      diálogos (cadastro, senha provisória, nome, perfis, confirmação); nenhum botão "OK" (analyze M2); registrar as
      violações novas
- [x] T036 [US5] `e2e/backoffice/layout.spec.ts` em `light` e `dark`, 320 px e zoom de 200%, inclusive gaveta do menu,
      lista da equipe e diálogos abertos

### Implementação

- [x] T037 [P] [US5] Casca: `projects/backoffice/src/app/layout/shell.ts` (espaços e gutter com tokens)
- [x] T038 [P] [US5] Entrada e primeiro acesso: `projects/backoffice/src/app/features/auth/login-page.ts`,
      `mfa-challenge-page.ts`, `first-access-layout.ts`, `password-change-form.ts`, `mfa-enrollment-page.ts` e
      `recovery-codes-page.ts` (segredo e códigos no padrão `protocolo-valor`: `font: var(--mat-sys-title-medium)` em
      `monospace`, no lugar de `1.1em`/`1.05em`)
- [x] T039 [P] [US5] Perfil e equipe: `projects/backoffice/src/app/features/profile/profile-page.ts`,
      `projects/backoffice/src/app/features/users/users-page.ts` (espaços; largura do diálogo
      `min(36rem, calc(100vw - 2rem))` mantida, com a margem como exceção documentada de configuração em TS),
      `create-user-dialog.ts`, `edit-name-dialog.ts`, `edit-roles-dialog.ts` e `temporary-password-dialog.ts`
- [x] T040 [P] [US5] Placeholder com estilo próprio: `projects/backoffice/src/app/features/reports/report-detail-page.ts`
- [x] T041 [US5] Corrigir as violações de axe e de rolagem encontradas na T035 e na T036 com tokens (mesma regra de
      parada da T032)
- [x] T042 [US5] Revisão da voz (research R9) nas telas do backoffice, com a lista de regras da T033 ("Cancelar" ao
      lado da ação de um formulário em diálogo é permitido; a regra 4 vale para confirmações)
- [x] T043 [US5] `npm run check:styles` sem aviso em todo `projects/`; trocar o padrão do script `check:styles` em
      `package.json` para reprovar (sem `--warn`); testes de sessão, guards, expiração e escrita de outra origem
      (`e2e/backoffice/session-expiry.spec.ts`, `guards.spec.ts`, `cross-origin.spec.ts`) sem mudança no que verificam. No
      mesmo commit (analyze H1): exceções finais do `check-styles.mjs` em "Fora deste design system" do README

**Checkpoint**: todo o código no padrão; `check:styles` reprova no CI.

---

## Phase 8: User Story 6 - Design system atualizado (Priority: P3)

**Goal**: consolidar `docs/design-system/` (DSYS-07). Cada história já atualizou a sua parte no próprio commit (analyze
H1); esta fase confere tudo contra o código, grava os contrastes medidos pelo e2e e limpa o que sobrou.

**Independent Test**: README, `tokens.json` e previews sem as notas antigas e com os valores medidos pelos e2e.

- [x] T044 [US6] Conferência final de `docs/design-system/tokens.json`: tokens `canal-border`, `canal-warning-container`,
      `canal-on-warning-container`, `canal-space-*` e `canal-gutter-inline` (com a nota de que agora existem no tema),
      valores novos de `mat-sys-tertiary*` nos quatro temas, `usage` de `outline-variant` como divisor decorativo,
      contrastes medidos (borda, cinco pares de status) iguais aos do e2e; `meta.synced` e `meta.notes` atualizados
- [x] T045 [US6] `docs/design-system/README.md`: remover a nota do topo sobre problemas em correção, a "falha conhecida"
      de contraste, a nota de `font-weight: 600` e a de terciário igual ao primário; descrever o par de cada tom de
      status, `--canal-border`, a escala de espaço como tokens, o peso 700 dos termos e da etapa atual, as checagens
      (`check:styles`, `check:build`, `design-tokens.spec.ts`) e a verificação em claro e escuro com WCAG 2.2 AA;
      exceções em "Fora deste design system"
- [x] T046 [P] [US6] Conferência dos componentes: `docs/design-system/components/StatusChip/` (README e preview com as cores novas de
      cada tom), `MessageThread/`, `PagePlaceholder/`, `SessionExpiryBanner/`, `ExpiryBanner/`, `WizardProgress/`,
      `ProtocolReceipt/` e `components/bundle.css` (tokens novos, borda, pesos 700)
- [x] T047 [P] [US6] `AGENTS.md` (regra das checagens de estilo e do `--canal-border`; tirar a referência a problemas
      conhecidos já corrigidos), `README.md` (script `check:styles` na tabela) e `docs/tarefas/13-design-system.md`
      (critérios de DSYS-02 a DSYS-07 marcados)

**Checkpoint**: design system igual ao código.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [x] T048 Verificação final: `npm run format:check`, `npm run lint`, `npm run lint:rules`, `npm run check:styles`,
      `npm test`, `npm run test:scripts`, `npm run build`, `npm run check:build`, `npm run api:check` e `npm run e2e`
      (Chromium) verdes
- [x] T049 Tabela "Bundle inicial" de `specs/006-design-system-alignment/plan.md` com os valores finais e seção da
      feature 006 em `docs/validacoes/bundle.md` (analyze L6); portal ≤ +1 kB (SC-007), abaixo de 440 kB
- [x] T050 (parcial: roteiro visual não percorrido por pessoa, cobertura automática registrada) Roteiro manual do `specs/006-design-system-alignment/quickstart.md` (claro e escuro, 320 px e 200%) e
      registro do resultado em `docs/validacoes/design-system.md` (arquivo novo, previsto no plano)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências.
- **Foundational (Phase 2)**: depende do Setup (T004 antes da T007); bloqueia todas as histórias.
- **US1, US2, US3 (Phases 3 a 5)**: dependem da Foundational; independentes entre si, exceto por arquivos em comum
  (`tracking-status.ts` em T011 e T016; `users-page.ts` em T012), que rodam em sequência.
- **US4 e US5 (Phases 6 e 7)**: dependem de US1 a US3; independentes entre si (a lib fica com a US4).
- **US6 (Phase 8)**: depende de US1 a US5 (contrastes medidos e exceções finais).
- **Polish (Phase 9)**: depois de tudo.

### Within Each User Story

- Testes antes, falhando primeiro (os e2e de design-tokens falham hoje em `outline-variant` e em success = info).
- Arquivos de componente [P] juntos; correções de violações (T032, T041) depois das suítes ampliadas.

### Parallel Opportunities

- Setup: T002 e T003.
- Foundational: T005 e T006 depois da T004; T007 depois da T004.
- US1: T009 e T010; depois T011 e T012.
- US2: T016 e T017.
- US3: T019, T020 e T021.
- US4: T027 a T031. US5: T037 a T040. US4 e US5 em paralelo entre si.
- US6: T046 e T047.

## Parallel Example: User Story 3

```text
T019 e2e/portal/design-tokens.spec.ts (status)
T020 e2e/backoffice/design-tokens.spec.ts (status)
T021 projects/shared/src/lib/ui/status-chip.spec.ts
```

## Parallel Example: User Story 4

```text
T027 projects/shared/src/lib/ui/*
T028 projects/portal/src/app/app.ts
T029 features/home + privacy
T030 features/new-report/*
T031 features/tracking/*
```

## Implementation Strategy

### MVP First

Setup, Foundational, US1 e US3 (P1): corrigem as duas falhas de acessibilidade medíveis (borda abaixo de 3:1 e status
com a mesma cor), com teste. US2 (P2) é pequena e pode entrar junto.

### Incremental Delivery

1. Setup + Foundational → tokens e checagem em aviso.
2. US1 → bordas.
3. US2 → pesos.
4. US3 → status.
5. US4 → portal no padrão (claro e escuro, WCAG 2.2).
6. US5 → backoffice no padrão; checagem passa a reprovar.
7. US6 → design system atualizado.
8. Polish.

## Notes

- Commits locais por fase ou história, Conventional Commits em português, com os hooks rodando (nunca `--no-verify`).
- e2e só no Chromium; `e2e:api` não roda nesta feature (pendência da conta de teste).
- Nenhuma mudança na CSP, no nginx, na sessão ou nas permissões; a sonda dos e2e usa o CSSOM (research R2).
- Correções do analyze aplicadas antes do implement (decisão do usuário): H1, M1, M2, M3, L2, L3, L4, L5 e L6.
- Coordenação: outro agente mexe em `docker-compose.dev.yml`, `docker/`, `scripts/`, `package.json`, `README.md` e
  `AGENTS.md`; nesses arquivos, só edições pequenas e pontuais, relendo antes de cada uma, e `git add` com caminhos
  explícitos.
