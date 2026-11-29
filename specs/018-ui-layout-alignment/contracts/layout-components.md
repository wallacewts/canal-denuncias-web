# Contrato: componentes de layout (`PageContainer` em `@canal/shared/layout`; os demais no barril `@canal/shared`)

Todos standalone, `ChangeDetectionStrategy` padrão do projeto, estilos só com tokens. Os que projetam conteúdo e
estilizam filhos projetados usam `ViewEncapsulation.None` com classes prefixadas `canal-` no host (nenhum seletor
global sem o prefixo).

| Componente      | Seletor            | Entradas / saídas                                                                                                                        | Comportamento                                                                                                                                                   |
| --------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageContainer` | `lib-page`         | `width: 'reading' \| 'narrow' \| 'first-access' \| 'admin' \| 'full'` (padrão `reading`); `align: 'center' \| 'start'` (padrão `center`) | Bloco com `max-width` do token da variante, `margin-inline: auto` (ou `0` no início), largura 100%                                                              |
| `PageSection`   | `lib-section`      | `heading` (obrigatório), `headingId` (opcional); slot `[sectionActions]`                                                                 | `<section aria-labelledby>` com `h2` (`title-medium`) e ações à direita (quebram linha); espaço entre seções `space-150`                                        |
| `DataList`      | `lib-data-list`    | `layout: 'stacked' \| 'inline' \| 'grid'` (padrão `stacked`)                                                                             | Termo em `title-small` (500), valor em texto; `inline` em duas colunas acima de 600 px                                                                          |
| `Notice`        | `lib-notice`       | `tone: 'neutral' \| 'warning'` (padrão `neutral`)                                                                                        | Borda `--canal-border`, raio `corner-small`, padding `space-075` `space-100`, fundo `surface-container` ou `canal-warning-container`, largura de leitura (65ch) |
| `LoadError`     | `lib-load-error`   | `message` (obrigatório), `retryLabel` (padrão "Tentar de novo"); saída `retry`                                                           | `role="alert"`, texto e `mat-stroked-button`, em linha com quebra                                                                                               |
| `FormActions`   | `lib-form-actions` | —                                                                                                                                        | Linha com quebra, gap `space-075` `space-100`, margem superior `space-150`; abaixo de 600 px os filhos ocupam a largura toda                                    |
| `CharCounter`   | `lib-char-counter` | `length`, `max` (obrigatórios), `min` (opcional)                                                                                         | Visível "123 / 5.000" (e "(mínimo N)"), `aria-hidden`; para leitor de tela "123 de 5.000 caracteres" (e "(mínimo N)") em `.canal-visually-hidden`               |

`PageHeader` (lib, já existente) ganha `<ng-content select="[pageActions]">` à direita do título (abaixo dele em telas
estreitas, com quebra de linha).

Tema (`_theme.scss`):

- `--canal-width-reading: 65ch`, `--canal-content-max-width: 72ch` (já existia), `--canal-width-form-narrow: 28rem`,
  `--canal-width-form-medium: 32rem`, `--canal-width-first-access: 36rem`, `--canal-width-admin: 90rem` (novo).
- `.canal-visually-hidden`: texto só para leitor de tela, com `inset-inline-start: 0`.
- `.canal-tabs-compact .mdc-tab`: rótulo das abas com `padding-inline: var(--canal-space-0625)` e sem a largura mínima de 90 px do Material.
