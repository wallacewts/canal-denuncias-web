# Tasks: Layouts compartilhados e alinhamento das telas ao design system

**Input**: `specs/018-ui-layout-alignment/` (spec, plan, research, contracts)

Formato: `- [ ] Tnnn [P?] [USn] descrição com caminho`. `[P]` = arquivos diferentes, sem dependência.

## Phase 1: Setup

- [x] T001 Copiar as medições e os screenshots de antes (`capture.mjs` do diagnóstico) para comparação final (fora do repositório)
- [x] T002 Medir o bundle inicial de cada app antes da mudança (`npm run build`, tamanhos de `main`/`polyfills`/`styles`) e registrar em `specs/018-ui-layout-alignment/quickstart.md`

## Phase 2: Foundational (US1 + US2, P1: estrutura global)

- [x] T003 [US1] Tokens de largura (`--canal-width-reading`, `-form-narrow`, `-form-medium`, `-first-access`, `-admin`), `.canal-visually-hidden` e `.canal-tabs-compact` em `projects/shared/src/lib/theme/_theme.scss`
- [x] T004 [US1] Entrada `@canal/shared/layout` em `tsconfig.json` e `projects/shared/src/layout.ts`
- [x] T005 [P] [US1] `PageContainer` em `projects/shared/src/lib/layout/page-container.ts` (+ spec)
- [x] T006 [P] [US2] `PageSection` em `projects/shared/src/lib/layout/page-section.ts` (+ spec)
- [x] T007 [P] [US2] `DataList` em `projects/shared/src/lib/layout/data-list.ts` (+ spec)
- [x] T008 [P] [US2] `Notice` em `projects/shared/src/lib/layout/notice.ts` (+ spec)
- [x] T009 [P] [US2] `LoadError` em `projects/shared/src/lib/layout/load-error.ts` (+ spec)
- [x] T010 [P] [US2] `FormActions` em `projects/shared/src/lib/layout/form-actions.ts` (+ spec)
- [x] T011 [P] [US2] `CharCounter` em `projects/shared/src/lib/layout/char-counter.ts` (+ spec)
- [x] T012 [US2] `PageHeader` com slot `[pageActions]` em `projects/shared/src/lib/ui/page-header.ts` (+ spec)
- [x] T013 [US1] Portal: coluna centralizada na toolbar, no `main` e no rodapé em `projects/portal/src/app/app.ts`
- [x] T014 [US1] Backoffice: largura do menu pelo token do Material em `projects/backoffice/src/styles.scss`
- [x] T015 [US1] Backoffice: `Shell` com rolagem pelo documento, cabeçalho fixo (barra + aviso), menu `fixedInViewport` com `fixedTopGap` medido, moldura administrativa e título com reticências no celular em `projects/backoffice/src/app/layout/shell.ts` (+ spec)
- [x] T016 [US1] Entrada do backoffice no `PageContainer` (`narrow`/`first-access`): `features/auth/login-page.ts`, `mfa-challenge-page.ts`, `first-access-layout.ts`, `mfa-enrollment-page.ts`, `password-change-form.ts`, `recovery-codes-page.ts`
- [x] T017 [US1] `.canal-visually-hidden` no lugar das cópias: `features/reports/report-due.ts`, `report-table.ts`, `features/audit/audit-table.ts`, `features/users/users-page.ts`, `features/reporting/reporting-page.ts`, `features/settings/categories-section.ts`; `position: relative` nas regiões de tabela (`report-table.ts`, `audit-table.ts`, `reporting-summary.ts`, `monthly-chart.ts`, `categories-section.ts`)
- [x] T018 [US1] Regra de larguras no `scripts/check-styles.mjs` (+ casos em `scripts/check-styles.test.mjs`) e correção dos literais que ela reprovar
- [x] T019 [US1] e2e de estrutura: medições em `e2e/support/layout.ts` (rolagem do elemento que rola, conteúdo escondido, centralização) e `e2e/portal/page-layout.spec.ts`, `e2e/backoffice/page-layout.spec.ts` (centralização, rolagem única, volta ao topo, topo sem corte, caixa sem rolagem dupla); `expectNoHorizontalScroll` passa a medir também o elemento com rolagem
- [x] T020 [US1] Validar a fase: suítes unitárias, build, `check:styles` e captura nas seis resoluções; commit da fase

## Phase 3: US3 Portal (P2)

- [x] T021 [US3] Etapas do wizard sem largura própria; `FormActions` no `STEP_STYLES` → componente; `CharCounter` no relato e na identificação: `features/new-report/steps/*.ts`, `step-styles.ts`
- [x] T022 [US3] Revisão e protocolo com `PageSection`, `DataList`, `Notice` e `FormActions`: `features/new-report/review-page.ts`, `protocol-issued-page.ts`
- [x] T023 [US3] Consulta e acompanhamento: formulário na coluna, `FormActions`, `CharCounter`, `Notice`, `PageSection`, `DataList`, "Sair" no cabeçalho, vão do título: `features/tracking/*.ts`, `features/attachments/attachment-picker.ts`
- [x] T024 [US3] Institucionais sem `max-width` locais, com `PageSection` e `FormActions`: `features/home/home-page.ts`, `features/help/help-page.ts`, `features/not-found/not-found-page.ts`, `features/privacy/privacy-notice-content.ts`
- [x] T025 [US3] Atualizar unitários e e2e afetados (contador, estrutura) e commit

## Phase 4: US4 Detalhe (P2)

- [x] T026 [US4] Grade do detalhe (consulta de contêiner 66rem; tratativa ao lado ou acima), abas compactas, sem `max-width` no grupo de abas; `PageSection`/`DataList`/`Notice`/`LoadError` em `features/reports/report-detail-page.ts`
- [x] T027 [US4] Tratativa compacta (`DataList` em grade) em `features/reports/case/case-actions.ts`
- [x] T028 [P] [US4] Painéis das abas com os componentes da lib e `CharCounter`: `case/messages-panel.ts`, `notes-panel.ts`, `attachments-panel.ts`, `history-panel.ts`, `conflicts-panel.ts`, `features/identity/identity-panel.ts`, `case-text.ts`
- [x] T029 [US4] Corpo das abas sem rolagem interna (sem 4 px de sobra) e e2e das abas sem paginação em 1024/1366/1440/1920; commit

## Phase 5: US5 Backoffice (P3)

- [x] T030 [P] [US5] Caixa, triagem e auditoria: `LoadError`, filtros e cabeçalho: `features/reports/report-inbox-page.ts`, `features/triage/triage-page.ts`, `features/audit/*.ts`
- [x] T031 [P] [US5] Relatórios e painel: "Exportar CSV" no cabeçalho, `PageSection`, `LoadError`: `features/reporting/*.ts`, `features/dashboard/*.ts`
- [x] T032 [US5] Usuários em tabela de dados ("Cadastrar pessoa" no cabeçalho, mesmas ações e permissões): `features/users/users-page.ts` (+ spec e e2e)
- [x] T033 [P] [US5] Configurações, perfil e pedidos de identidade com `PageContainer` de leitura alinhado ao início, `PageSection`, `DataList`, `Notice`, `LoadError` e `CharCounter`: `features/settings/*.ts`, `features/profile/*.ts`, `features/identity/reveal-queue-page.ts`
- [x] T034 [P] [US5] Diálogos com contador (`CharCounter`): `case/transition-dialog.ts`, `block-dialog.ts`, `self-conflict-dialog.ts`, `features/settings/category-dialog.ts`, `settings-labels.ts`
- [x] T035 [US5] Atualizar unitários e e2e afetados; commit

## Phase 6: Polish e validação

- [x] T036 Design system: README ("Espaço e layout", tipos de página, rolagem, componentes), `tokens.json` (larguras como propriedades CSS, `--canal-width-admin`, menu de 256 px), READMEs novos (`PageContainer`, `PageSection`, `DataList`, `Notice`, `LoadError`, `FormActions`, `CharCounter`) e atualizados (`PageHeader`, `WizardProgress`, `DataTable`, `Dashboard`, `CaseActions`)
- [x] T037 `AGENTS.md`: regra de layout (contêiner, larguras, rolagem) e `CLAUDE.md`/`.specify/feature.json` apontando para a feature
- [x] T038 Captura e sonda nas seis resoluções; comparação antes/depois registrada em `specs/018-ui-layout-alignment/quickstart.md`
- [x] T039 Suítes e checagens pelo container, uma por vez: lint, format:check, lint:rules, test, test:scripts, build, check:build, check:styles, api:check, e2e completo (Chromium)
- [x] T040 Bundle inicial depois da mudança, comparado com T002; commit final

## Phase 7: Ajuste D11 (menu em gaveta até 1023 px)

- [x] T041 [US1] Ponto de quebra do menu em 1023.98px numa constante única (`projects/backoffice/src/app/layout/breakpoints.ts`), usada pelo `Shell`; e2e a 1000 px (gaveta, abas sem paginação) e a 1024 px (menu fixo) em `e2e/backoffice/page-layout.spec.ts`; captura e sonda nas larguras afetadas; spec, plano, design system (`README.md`, `tokens.json`) e `docs/validacoes/layout.md`

## Dependencies

- Phase 2 bloqueia tudo. Phases 3, 4 e 5 dependem de 2 e podem seguir em qualquer ordem; T032 depende de T017.
- Phase 6 depende de todas.
