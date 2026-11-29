# Data Model: Painel por perfil e relatórios agregados

Tudo em memória, em sinais dos componentes das rotas; nada no navegador além da URL (período e filtros da caixa).
Tipos da API sempre derivados do cliente gerado (`ApiBody<typeof fn>`, `$Params`); os nomes de campo do REPT-01 a 03
abaixo seguem a spec da API (020) e são conferidos contra o `openapi/admin.json` antes do implement das US2 a US4.

## Painel (`features/dashboard`)

| Tipo                 | Campos                                                                                                              | Origem                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `DashboardCardKind`  | `'assigned' \| 'awaitingTriage' \| 'overdue'`                                                                       | front (R1)                              |
| `DashboardCardDef`   | `kind`, `title`, `filters: ReportFilters`, `linkLabel`, `withOverdue: boolean`                                      | `cardsFor(can)` (R1)                    |
| `PageCount`          | `count: number`, `more: boolean`                                                                                    | `countOf(page)` sobre `ReportPage` (R2) |
| `DashboardCardState` | `{ status: 'loading' } \| { status: 'ready', total: PageCount, overdue: PageCount \| null } \| { status: 'error' }` | sinal por cartão                        |

- `ReportPage`, `ReportFilters`, `NO_FILTERS` e `filtersToParams` vêm de `features/reports` (derivados do REP-03).
- `countText(c)`: `c.more ? '100 ou mais' : c.count.toLocaleString('pt-BR')` (o teto é o `limit` da consulta, 100).
- Os itens da página nunca vão para o template: só `items.length`, `nextCursor !== null` e `items[i].overdue`.

## Relatórios (`features/reporting`)

| Tipo               | Definição                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `ReportingSummary` | `ApiBody<typeof reportingControllerSummary>` (nome final da função pelo gerador)                       |
| `MonthlySeries`    | `ApiBody<typeof reportingControllerMonthly>`; cada mês `{ month: 'AAAA-MM', received, closed }`        |
| `CountCell`        | tipo de uma contagem no schema gerado (`number \| '<3'`)                                               |
| `Median`           | `ReportingSummary['timeToTriage']` (`{ medianSeconds, sample }`)                                       |
| `Period`           | `{ from: string, to: string }` (`AAAA-MM-DD`, front)                                                   |
| `PeriodError`      | `'invalid-date' \| 'start-after-end' \| 'too-long'` (front)                                            |
| `BlockState<T>`    | `{ status: 'loading' } \| { status: 'ready', value: T } \| { status: 'empty' } \| { status: 'error' }` |
| `ExportState`      | `'idle' \| 'exporting' \| 'error-period' \| 'error'`                                                   |

Resumo (contrato `canal-denuncias-api/specs/020-reporting-indicators/contracts/relatorios-api.md`): `period { from,
to, timeZone }`, `generatedAt`, `total`, `overdue`, `byStatus[{ status, count }]` (os 7), `byCategory[{ category { id,
code, name, active }, count }]`, `byReporterType[{ reporterType, count }]` (os 3), `byOutcome[{ outcome, count }]` (os
3), `timeToTriage` e `timeToClose` `{ medianSeconds: number | null, sample: CountCell }`. Série: `{ months, timeZone,
generatedAt, items[{ month, received, closed }] }`. Vazio = `total === 0` (a tela não soma grupos). Categoria com
`active: false` leva "(desativada)" no rótulo.

### Regras

- `periodFromParams(params, today)`: `from`/`to` válidos (datas reais, `from ≤ to`, até 366 dias) ou `defaultPeriod`.
- `defaultPeriod(today)`: `{ from: today − 29 dias, to: today }`, com `today` no fuso `America/Sao_Paulo`.
- `validatePeriod(p)`: `PeriodError | null`; o formulário só navega sem erro.
- `countText(v)`: número → pt-BR; `'<3'` → "Menos de 3"; outro → "Indisponível".
- `durationText(seconds)`: `null` → "Sem dados suficientes no período"; senão dias, horas e minutos em texto
  ("2 dias e 4 horas", "45 minutos", "menos de 1 minuto"), arredondando para baixo no menor componente mostrado.
- `groupLabel(dim, code)`: `Record` da caixa ou "Valor não reconhecido (CÓDIGO)"; categoria pelo nome da API.
- `monthLabel('2026-11')` → "nov/2026"; título longo "novembro de 2026" na tabela.
- Escala do gráfico: `max = maior valor numérico da série` (mínimo 1); altura = `valor / max × altura útil`; `'<3'`
  e valores não numéricos não têm barra.

## Transições de estado

- Painel: cada cartão `loading → ready | error`; "Tentar de novo" volta a `loading` só daquele cartão.
- Indicadores: troca de `queryParamMap` → `loading` (resposta anterior descartada por `switchMap`) → `ready | empty |
error`.
- Série: uma consulta ao abrir; "Tentar de novo" → `loading`.
- Exportação: `idle → exporting → idle` (com download e anúncio) ou `error-period | error`; nova exportação limpa o
  erro; destruição cancela.
