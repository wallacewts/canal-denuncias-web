# Implementation Plan: Caixa e detalhe de denúncias no backoffice

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-backoffice-report-inbox/spec.md`

## Summary

Caixa de denúncias (BREP-01) e detalhe com o relato (BREP-02) no backoffice, com a mensagem única para inexistente e
fora do escopo (BREP-06, sem a parte de conflito de interesse). As rotas já existem na API (REP-03 e REP-04, feature 009) e já estão no `openapi/admin.json` do front (T047 da feature 002), então o front usa o cliente gerado desde o
início, numa entrada por área (`@canal/shared/api/admin/reports`, research R1). A caixa é uma tabela nativa com filtros
de status, prioridade, "atribuídas a mim" e "vencidas" na query string e "Carregar mais" pelo cursor (R2, R4, R9); o
filtro por categoria fica fora até a API ter uma lista de categorias legível pela equipe (R3). O detalhe é só de
leitura, com o relato num estado de escopo de tela descartado ao sair (R5). As duas telas substituem os placeholders de
`/denuncias` e `/denuncias/:id` (rotas e permissões já declaradas na feature 004). e2e contra o simulador (novo módulo
de denúncias, R10) e contra a API real, com uma Gestora criada pelo próprio teste (R11).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados (form field, select nativo, checkbox, button); componentes
da lib (`PageHeader`, `StatusChip`, `EmptyState`, `LoadingState`, `ScreenState`, `StaffDateTimePipe`); cliente gerado
`@canal/shared/api/admin/reports` (entrada nova); nenhuma dependência nova

**Storage**: nenhum no navegador; filtros na query string (não sensíveis); cursor e itens da caixa no componente; relato
no `ReportDetailState` com escopo da rota (data-model.md)

**Testing**: Vitest (unitários), Playwright no container oficial com `privacyGuards` e axe, só no Chromium, contra o
simulador (`npm run e2e`) e contra a API real (`npm run e2e:api`); testes do simulador e de contrato
(`npm run test:scripts`)

**Target Platform**: navegadores atuais (Chromium nos e2e), backoffice servido por nginx com CSP por nonce e Trusted
Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: da caixa ao relato de uma vencida em menos de 30 s (SC-001); 50 denúncias por página

**Constraints**: relato só em memória da tela e fora de URL, título, armazenamento e console; mesma mensagem para
inexistente e fora do escopo; nenhum cálculo de prazo, escopo ou permissão no front (princípio III); nenhuma requisição
externa; CSP e Trusted Types intactas

**Scale/Scope**: 2 telas (substituem placeholders), 1 serviço de API, 1 arquivo de rótulos, 1 estado de tela, 1 entrada
nova da lib, 1 módulo do simulador e 1 teste de contrato; bundle inicial do backoffice sem crescimento (hoje 392,92 kB,
aviso em 700 kB)

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda. No backoffice, o relato fica fora de URL, título, armazenamento e console; a URL
      leva só o id interno e filtros não sensíveis; nenhuma requisição externa. A identidade do denunciante nunca aparece.
- [x] II. Navegador: nenhuma mudança em CSP, nginx ou sessão; texto do relato sempre interpolado (sem `innerHTML`).
- [x] III. Fronteira: escopo por perfil, prazo, vencimento e 404 igual são da API; o front só reflete `reports.list` e
      `reports.read` do `/me` no menu e nas rotas e traduz os códigos em rótulos.
- [x] IV. Acessibilidade: tabela com cabeçalhos e caption, status e vencida em texto, foco e anúncios definidos; axe,
      320 px e zoom de 200% nas duas telas, claro e escuro (o princípio exige no portal; o backoffice segue o mesmo padrão
      desde a 004).
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent`; cliente gerado, sem tipos à mão; o portal não
      importa nada disto.
- [x] VI. Testes: relato descartado ao sair e fora de URL/armazenamento/console com teste que falha; e2e dos fluxos
      contra o simulador e a API real.
- [x] VII. Qualidade: lint, testes, build, `check:build`, `check:styles`, `api:check` e e2e verdes; bundle inicial medido.
- [x] VIII. Simplicidade: só BREP-01, BREP-02 e a parte disponível da BREP-06; sem `@ngrx/signals` nem `MatTable`.

**Depois do design (Phase 1)**

- [x] I. O título fixo e o id na URL foram conferidos (contracts/report-screens.md); o teste de privacidade do detalhe
      rastreia protocolo e trecho do relato.
- [x] II. Sem mudança.
- [x] III. "Suspenso" decidido pelo status que a API envia, não por cálculo (R7); filtro por categoria não é simulado no
      front (R3).
- [x] IV. Padrão "Tabela de dados" entra no design system na mesma mudança (R4).
- [x] V. Entrada `@canal/shared/api/admin/reports` por área (R1).
- [x] VI. Teste de contrato do simulador contra `openapi/admin.json` (R10).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md` (R12).
- [x] VIII. Sem dependência nova.

## Project Structure

### Documentation (this feature)

```text
specs/007-backoffice-report-inbox/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── report-screens.md
│   └── mock-reports-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
projects/shared/src/api/
└── admin-reports.ts                       # entrada @canal/shared/api/admin/reports (novo)
tsconfig.json                              # caminho da entrada nova

projects/backoffice/src/app/features/reports/
├── reports.types.ts                       # tipos derivados (novo)
├── reports.api.ts / .spec.ts              # list(filters, after) e detail(id) (novo)
├── report-labels.ts / .spec.ts            # rótulos e tons (novo)
├── report-filters.ts / .spec.ts           # query string ⇄ filtros, com validação (novo)
├── report-due.ts                          # prazo: data, "Vencida", suspenso, sem prazo (novo)
├── report-inbox-page.ts / .spec.ts        # substitui o placeholder
├── report-detail.state.ts                 # ScreenState<ReportDetail> (novo)
└── report-detail-page.ts / .spec.ts       # substitui o placeholder (sem abas)

tools/mock-api/
├── reports.mjs                            # rotas de denúncias (novo)
├── reports.test.mjs                       # comportamento do simulador (novo)
├── reports-contract.test.mjs              # contra openapi/admin.json (novo)
├── schema.mjs                             # validador extraído de contract.test.mjs (novo)
├── auth.mjs                               # contas gestora e dpo
└── server.mjs                             # liga reports.mjs

e2e/
├── support/mock-api.ts                    # cenários reports/reportDetail e contas novas
├── support/staff.ts                       # entrada, verificação e primeiro acesso (extraídos de users.spec.ts)
├── backoffice/reports.spec.ts             # caixa e detalhe no simulador (novo)
├── backoffice/routes.ts                   # caixa e detalhe deixam de ser placeholder (a11y e layout)
└── backoffice-api/reports.spec.ts         # caixa e detalhe contra a API real (novo)

docs/design-system/README.md               # padrão "Tabela de dados"
docs/tarefas/06-backoffice-caixa-e-detalhe.md  # critérios marcados e pendência do filtro por categoria
docs/validacoes/bundle.md                  # medição
```

**Structure Decision**: tudo no app `backoffice`, na pasta `features/reports` que já tem os placeholders; a lib ganha só
a entrada do cliente gerado. O simulador segue o padrão de `users.mjs` (módulo por área ligado ao `auth.mjs`).

## Complexity Tracking

Nenhuma violação a justificar.
