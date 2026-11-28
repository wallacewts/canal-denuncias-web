# Contrato: tokens de estilo e checagens

Interface que as telas (e as próximas features) usam para estilizar. Vale para os `styles:` dos componentes e para os
`.scss` de `projects/`. É verificado por `npm run check:styles` (código-fonte), `npm run check:build` (peso de fonte no
build) e pelos e2e `design-tokens.spec.ts` (cores calculadas).

## O que uma tela pode usar

| Propriedade                                                                      | Permitido                                                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| cor (`color`, `background*`, `border*-color`, `outline-color`, `fill`, `stroke`) | `var(--mat-sys-*)`, `var(--canal-*)`, `currentColor`, `transparent`, `inherit`                                           |
| borda que delimita conteúdo                                                      | `1px solid var(--canal-border)` (ou `2px` para chamar atenção)                                                           |
| divisor decorativo                                                               | `var(--mat-sys-outline-variant)`, só nos usos listados como exceção                                                      |
| `margin*`, `padding*`, `gap`, `row-gap`, `column-gap`, `inset*`                  | `0`, `auto`, `var(--canal-space-*)`, `var(--canal-gutter-inline)`, `calc()`/`max()`/`min()` combinando esses com `env()` |
| `border-radius`                                                                  | `0`, `var(--mat-sys-corner-*)`                                                                                           |
| `font-weight`                                                                    | `400`, `500`, `700`, `normal`, `bold`, `inherit`                                                                         |
| `font`                                                                           | `var(--mat-sys-<escala>)`, `inherit`                                                                                     |
| `font-size`                                                                      | nenhum literal: use `font: var(--mat-sys-<escala>)`                                                                      |
| larguras e pontos de quebra                                                      | literais com nome em `tokens.json` (`65ch`, `72ch`, `28rem`, `32rem`, `36rem`, `959.98px`…)                              |

Status: sempre `lib-status-chip` com `label` (texto obrigatório) e um dos tons `neutral`, `info`, `success`, `warning`,
`danger`. Avisos de tempo usam o par de atenção (backoffice) ou o de erro (portal, inalterado).

## Saída das checagens

`check:styles` imprime uma linha por problema e sai com código 1:

```text
projects/portal/src/app/features/tracking/tracking-messages.ts:116 cor de borda delimitadora fora do design system: var(--mat-sys-outline-variant) (use var(--canal-border))
projects/portal/src/app/app.ts:56 espaço literal em padding: 1.5rem (use var(--canal-space-150))
projects/backoffice/src/app/features/auth/login-page.ts:90 font-weight 600 não está no bundle (use 400, 500 ou 700)
```

e, sem problemas: `ok: estilos de projects/ só com tokens do design system (N arquivos)`.

`check:build` acrescenta à saída atual: `font-weight <valor> fora de 400/500/700 em <arquivo>` (ignora `@font-face`).
E também `outline-variant fora da reserva de um token sobrescrito pelo tema em <arquivo>` (permitido só como reserva de
`--mat-card-outlined-outline-color`, que o tema troca por `--canal-border`).

## Exceções

Lista fechada no `check-styles.mjs`, cada uma com o motivo, espelhada na seção "Fora deste design system" do README do
design system. Exceções previstas: nenhuma para cor e peso; para espaço, só o que o levantamento das tarefas encontrar
sem equivalente na série e sem poder mudar sem diferença visível (registrar com o motivo).

## Medidas dos e2e (`design-tokens.spec.ts`, por app × esquema)

| Medida                                                                                   | Limiar  |
| ---------------------------------------------------------------------------------------- | ------- |
| `--canal-border` sobre `surface`, `surface-container`, `surface-container-high`          | ≥ 3:1   |
| borda real de um cartão (mensagem no portal, equipe no backoffice) sobre o fundo efetivo | ≥ 3:1   |
| texto/fundo de cada um dos 5 tons                                                        | ≥ 4,5:1 |
| ΔE\*ab entre quaisquer dois dos 5 fundos de tom                                          | ≥ 10    |
| `--mat-sys-tertiary` diferente de `--mat-sys-primary`                                    | ΔE ≥ 10 |
