# Data Model: Design system aplicado aos dois apps

A feature não tem dados de negócio nem estado de tela novos. O "modelo" é o conjunto de tokens do tema e o mapeamento
dos tons de status. Valores e contrastes em `research.md` (R1, R4 e R5); a forma de uso em `contracts/design-tokens.md`.

## Tema

| Campo     | Valores                                                              |
| --------- | -------------------------------------------------------------------- |
| app       | `portal` (primária `azure`), `backoffice` (primária `cyan`)          |
| esquema   | `light`, `dark` (segue o sistema: `color-scheme: light dark`)        |
| terciária | `green` nos dois apps (nova)                                         |
| id        | `portal-light`, `portal-dark`, `backoffice-light`, `backoffice-dark` |

## Token do canal (novos, em `_theme.scss`)

| Token                                      | Valor                                                            | Regra                                               |
| ------------------------------------------ | ---------------------------------------------------------------- | --------------------------------------------------- |
| `--canal-border`                           | `var(--mat-sys-outline)`                                         | ≥ 3:1 sobre `surface`, `surface-container(-high)`   |
| `--canal-warning-container`                | `light-dark(yellow 90, yellow 30)` lido de `mat.$yellow-palette` | fundo do tom `warning`                              |
| `--canal-on-warning-container`             | `light-dark(yellow 30, yellow 90)`                               | ≥ 4,5:1 sobre `--canal-warning-container`           |
| `--canal-space-0125` … `--canal-space-200` | 0.125, 0.25, 0.5, 0.625, 0.75, 1, 1.25, 1.5, 2 rem               | únicos valores de `margin`/`padding`/`gap`/`inset`  |
| `--canal-gutter-inline`                    | `16px`                                                           | margem lateral mínima, com `env(safe-area-inset-*)` |

Continuam: `--canal-focus-ring`, `--canal-content-max-width`.

## Tom de status (`StatusChip`)

| Tom       | Fundo                            | Texto                           | Muda?                 |
| --------- | -------------------------------- | ------------------------------- | --------------------- |
| `neutral` | `mat-sys-surface-container-high` | `mat-sys-on-surface`            | não                   |
| `info`    | `mat-sys-primary-container`      | `mat-sys-on-primary-container`  | não                   |
| `success` | `mat-sys-tertiary-container`     | `mat-sys-on-tertiary-container` | cor (terciária verde) |
| `warning` | `--canal-warning-container`      | `--canal-on-warning-container`  | par novo (amarelo)    |
| `danger`  | `mat-sys-error-container`        | `mat-sys-on-error-container`    | não                   |

**Validações** (testadas nos quatro temas): cada par fundo/texto ≥ 4,5:1; ΔE\*ab (CIE76) ≥ 10 entre quaisquer dois
fundos; borda do chip continua `currentColor`. O texto do status é obrigatório (`label` é `input.required`).

## Usos fora do `StatusChip`

| Elemento                         | Antes                        | Depois                               |
| -------------------------------- | ---------------------------- | ------------------------------------ |
| Aviso de expiração do backoffice | par terciário                | par de atenção (`--canal-warning-*`) |
| Cartões de mensagem (portal)     | borda `outline-variant`      | `--canal-border`                     |
| Cartões da equipe (backoffice)   | borda `outline`              | `--canal-border`                     |
| Quadro de prazo (portal)         | borda 2px `outline`          | borda 2px `--canal-border`           |
| `mat-card` com contorno          | `outline-variant` (Material) | `--canal-border` (override do tema)  |
| Divisores do Material            | `outline-variant`            | sem mudança (decorativo)             |
