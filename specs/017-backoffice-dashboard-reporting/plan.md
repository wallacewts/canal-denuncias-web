# Implementation Plan: Painel por perfil e relatórios agregados no backoffice

**Branch**: `main` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/017-backoffice-dashboard-reporting/spec.md`

## Summary

Troca os placeholders de `/painel` e `/relatorios`. O painel (BRPT-01, US1) mostra cartões escolhidos pelas
permissões do `/me` (`reports.treat`, `reports.triage`, `dashboard.read`), com números contados numa página de até 100
itens da caixa que já existe (REP-03), "100 ou mais" acima disso, e atalhos para a caixa filtrada pela query string que
ela já entende (R1, R2). Os relatórios (US2 a US4) usam `GET /reporting/summary`, `/reporting/monthly` e
`/reporting/export.csv` (REPT-01 a 03 da API, em construção), pelo cliente gerado numa entrada nova
`@canal/shared/api/admin/reporting`, com os tipos derivados (R3); período na query string, com padrão dos últimos 30
dias (R4); valores suprimidos `"<3"` como "Menos de 3", sem nenhuma conta no front (R5); série mensal num gráfico de
barras em SVG próprio, sem biblioteca, com a tabela dos mesmos números (R6); CSV por `Blob` com `downloadFile` (R7).
Simulador com as três rotas, cenários e teste de contrato (R8); e2e no simulador e um passo no e2e real com a pessoa que
o teste da equipe já cria (R9). O implement da US1 não depende da API; o das US2 a US4 começa depois do `api-sync` com
as rotas no `openapi/admin.json` commitado da API.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1 (só no container)

**Primary Dependencies**: Angular Material já instalado (form field, input de data nativo, button, card); lib
(`PageHeader`, `EmptyState`, `LoadingState`, `downloadFile` de `@canal/shared/files`); cliente gerado
(`@canal/shared/api/admin/reports` para o painel e a entrada nova `/admin/reporting`); nenhuma dependência nova

**Storage**: nenhum no navegador; números, indicadores e série em sinais dos componentes das rotas (data-model.md)

**Testing**: Vitest (unitários); Playwright no container com `privacyGuards` e axe, só Chromium, contra o simulador
(pela trava `web-e2e.lock`) e contra a API real (uma vez no fim, com a espera de 15 minutos); simulador e contrato
(`npm run test:scripts`)

**Target Platform**: navegadores atuais; backoffice em nginx com CSP por nonce e Trusted Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: painel com no máximo 3 consultas em paralelo (uma por cartão); relatórios com uma consulta de
indicadores por período aplicado, uma da série por abertura da tela e uma por exportação

**Constraints**: nenhum tipo de resposta escrito à mão; nada de regra da API copiada (escopo, prazo, supressão); nenhuma
conta sobre agregados; nada em URL além do período e dos filtros da caixa; nenhuma requisição externa; gráfico sem
estilo inline (só atributos SVG e classes com tokens); portal inalterado; arquivos compartilhados (`tsconfig.json`,
`tools/mock-api/server.mjs`, `e2e/support/mock-api.ts`, `e2e/backoffice/screens.ts`, `e2e/backoffice-api/users.spec.ts`,
`AGENTS.md`, `README.md`, `docs/tarefas/*`, `docs/validacoes/bundle.md`) só com edição pontual e releitura logo antes

**Scale/Scope**: 2 telas (substituem os placeholders), ~8 componentes, 2 serviços de API, 1 entrada da lib; simulador
com 1 módulo e 2 testes; bundle inicial do backoffice sem crescimento (tudo sob `loadComponent`)

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda. Relatórios só com agregados; células pequenas suprimidas pela API e nunca
      reconstruídas no front (sem soma, diferença ou percentual). Painel só com quantidades. Nada em URL além de
      datas e filtros da caixa; nada em título, armazenamento ou console. Nenhuma requisição externa.
- [x] II. Navegador: nenhuma mudança em CSP, nginx ou sessão. Gráfico em SVG do template do Angular, só com atributos e
      classes (sem `style` inline, sem `innerHTML`, sem biblioteca que injete estilo). Download por `Blob` e âncora,
      sem sink de Trusted Types.
- [x] III. Fronteira: cartões e rota pelas `abilities` do `/me`; a API decide (403) e aplica o escopo da caixa. O front
      não calcula vencimento (usa `overdue` da API) nem supressão.
- [x] IV. Acessibilidade: cartões com número em texto, links com nome, `role="status"` no carregamento, tabelas com
      `caption` e `th`, gráfico com `role="img"` e descrição, mesma informação em tabela; axe em claro e escuro.
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent`, Reactive Forms tipados; cliente gerado em
      entrada por área, tipos derivados.
- [x] VI. Testes: unitários de contagem, cartões, período, valores, rótulos, API, gráfico e telas; teste que falha se
      o front somar ou mostrar um valor suprimido; e2e de cada história no simulador; e2e real no fim.
- [x] VII. Qualidade: lint, formatação, testes, build, `check:build`, `check:styles`, `api:check` e e2e verdes; bundle
      medido.
- [x] VIII. Simplicidade: só BRPT-01 a 04; nenhuma dependência nova (o gráfico de barras é um SVG pequeno, R6); sem
      indicadores no painel.

**Depois do design (Phase 1)**

- [x] I. contracts/reporting-screens.md proíbe totais calculados e exige "Menos de 3"; o simulador tem um cenário com
      células suprimidas em todos os agrupamentos e meses.
- [x] II. contracts/reporting-screens.md fixa o gráfico sem `style`; o e2e passa pela fixture `privacyGuards`, que
      falha em violação de CSP ou Trusted Types.
- [x] III. Os rótulos usam os `Record` da caixa (status, tipo de denunciante, desfecho) e texto genérico para código
      novo; categorias aparecem pelo nome da API.
- [x] IV. Padrões visuais novos (cartão do painel, gráfico de barras, tabela de agregados) documentados no design
      system (R10).
- [x] V. Entrada `admin/reporting` (R3).
- [x] VI. `reporting-contract.test.mjs` confere o simulador contra `openapi/admin.json` (R8).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md`.
- [x] VIII. Sem abstração genérica nova; o painel chama a função gerada da caixa direto, sem mexer em `ReportsApi`.

## Project Structure

### Documentation (this feature)

```text
specs/017-backoffice-dashboard-reporting/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── dashboard-screen.md
│   ├── reporting-screens.md
│   └── mock-reporting-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
openapi/admin.json, projects/shared/src/lib/api/generated/   # api:sync + api:generate (commit separado)
projects/shared/src/api/admin-reporting.ts  # entrada @canal/shared/api/admin/reporting (novo)
tsconfig.json                               # caminho da entrada nova (edição pontual)

projects/backoffice/src/app/features/dashboard/
├── dashboard-cards.ts / .spec.ts           # cartões por permissão, filtros e contagem de uma página (novo)
├── dashboard.api.ts / .spec.ts             # página de até 100 da caixa pelo cliente gerado (novo)
├── dashboard-card.ts / .spec.ts            # cartão: carregando, número, falha com "Tentar de novo" (novo)
└── dashboard-page.ts / .spec.ts            # substitui o placeholder

projects/backoffice/src/app/features/reporting/
├── reporting.types.ts                      # tipos derivados do cliente gerado (novo)
├── reporting-period.ts / .spec.ts          # período: padrão, query string, validação, parâmetros (novo)
├── reporting-values.ts / .spec.ts          # "Menos de 3", número pt-BR, duração, rótulos com fallback (novo)
├── reporting.api.ts / .spec.ts             # summary, monthly, exportCsv (novo)
├── reporting.testing.ts                    # fábricas de resposta para os testes (novo)
├── reporting-period-form.ts / .spec.ts     # datas inicial e final com erros (novo)
├── reporting-summary.ts / .spec.ts         # destaques e tabelas por agrupamento (novo)
├── monthly-chart.ts / .spec.ts             # gráfico SVG + tabela dos mesmos números (novo)
└── reporting-page.ts / .spec.ts            # substitui o placeholder, com a exportação

tools/mock-api/
├── reporting.mjs                           # três rotas (novo)
├── reporting.test.mjs                      # comportamento (novo)
├── reporting-contract.test.mjs             # contra openapi/admin.json (novo)
└── server.mjs                              # liga reporting.mjs e os cenários (pontual)

e2e/
├── support/mock-api.ts                     # cenários de relatório (pontual)
├── backoffice/dashboard.spec.ts            # US1 no simulador (novo)
├── backoffice/reporting.spec.ts            # US2 a US4 no simulador (novo)
├── backoffice/screens.ts, a11y.spec.ts     # telas no axe, se a lista existir lá (pontual)
└── backoffice-api/users.spec.ts            # passo do painel e dos relatórios com a pessoa criada (pontual)

docs/design-system/components/Dashboard/, ReportingCharts/   # README e preview (novo)
docs/validacoes/relatorios.md               # decisões: contagem do painel, gráfico em SVG próprio (novo)
docs/tarefas/11-backoffice-dashboard-e-relatorios.md, docs/tarefas/README.md   # critérios
docs/validacoes/bundle.md, AGENTS.md, README.md                   # medição, regra e telas (pontual)
```

**Structure Decision**: cada tela fica na pasta da rota que já existe (`features/dashboard`, `features/reporting`). O
painel reaproveita só funções puras da caixa (`filtersToParams`, `NO_FILTERS`) e a função gerada da lista; não muda
`features/reports`. A lib ganha só a entrada do cliente gerado. O simulador ganha um módulo ligado no `server.mjs`.

## Coordenação

- A API constrói REPT-01 a 03 ao mesmo tempo (`canal-denuncias-api/specs/020-reporting-indicators`). Antes do
  implement das US2 a US4: conferir `git -C ../canal-denuncias-api log -- openapi/admin.json` e as rotas no arquivo;
  sem elas, esperar (laço de 3 a 5 minutos, até 2 horas). Com elas: `api-sync`, `api:generate`, commit separado do
  cliente, e ajuste do data-model e dos contratos ao formato real.
- A US1 usa só a caixa (já no cliente) e pode ser implementada antes.
- Arquivos compartilhados: reler logo antes de editar, só edições pontuais. Rotas e menu não mudam (as duas rotas e
  as permissões já existem).
- e2e do simulador pela trava `web-e2e.lock`; e2e real uma vez no fim, na mesma trava e com a espera de 15 minutos;
  commits pela trava `web-git.lock`, com caminhos explícitos.

## Complexity Tracking

Nenhuma violação a justificar. Divergência registrada com o backlog: BRPT-03 pede "biblioteca empacotada no bundle";
o plano usa SVG próprio, que cumpre o objetivo do critério (CSP estrita e Trusted Types, empacotado) sem dependência
nova (R6).
