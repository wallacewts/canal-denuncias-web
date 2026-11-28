# Research: Design system aplicado aos dois apps

Levantamento feito no commit `a1219b2`, com o build de produção (`npm run build`), o CSS compilado do tema e as cores de
`docs/design-system/tokens.json`. Contrastes pela fórmula da WCAG (luminância relativa); diferença de cor pela distância
CIE76 (ΔE\*ab) no espaço CIELAB (D65).

## R1. Token de borda do canal (DSYS-02)

- **Decision**: novo token do tema `--canal-border: var(--mat-sys-outline)`, declarado em
  `projects/shared/src/lib/theme/_theme.scss` ao lado de `--canal-focus-ring`. Usado em toda borda que delimita conteúdo:
  cartões de mensagem do acompanhamento (`tracking-messages.ts`, hoje `outline-variant`), cartões da equipe
  (`users-page.ts`, hoje `outline` direto), quadro de prazo (`tracking-status.ts`, hoje `outline` direto) e o
  `mat-card` com contorno do `PagePlaceholder`, que pinta a borda com o token do Material
  `--mat-card-outlined-outline-color` (padrão `outline-variant`): o tema faz `mat.card-overrides((outlined-outline-color:
var(--canal-border)))`, para qualquer `mat-card` com contorno futuro herdar a correção.
- **Rationale**: `outline` passa de 3:1 em todas as superfícies onde há cartões, nos quatro temas:

  | Tema             | sobre `surface` | sobre `surface-container` | sobre `surface-container-high` |
  | ---------------- | --------------- | ------------------------- | ------------------------------ |
  | portal-light     | 4,27:1          | 3,85:1                    | 3,65:1                         |
  | portal-dark      | 5,84:1          | 5,12:1                    | 4,51:1                         |
  | backoffice-light | 4,27:1          | 3,86:1                    | 3,66:1                         |
  | backoffice-dark  | 5,86:1          | 5,20:1                    | 4,53:1                         |

  `outline-variant` dá 1,62:1 (claros) e 2,0:1 (escuros). Um token do canal (em vez de `outline` direto) deixa a decisão
  num lugar só e dá ao teste um nome para medir.

- **Levantamento de usos**: no código dos apps e da lib, `outline-variant` só aparece em `tracking-messages.ts`; o
  `mat-card` com contorno do `PagePlaceholder` o usa por padrão do Material. No CSS compilado, o Material também usa
  `outline-variant` em divisores (`mat-divider`, separador da lista de navegação), que são decorativos e continuam assim
  (documentados no design system). Levantamento da T008 (build com o tema novo, 2026-11-28): no CSS e no JS do build dos dois apps,
  `outline-variant` só aparece como reserva de `--mat-card-outlined-outline-color` (sobrescrito pelo tema) e na borda dos
  cartões de mensagem do portal; nenhum divisor do Material está em uso. No código-fonte, só `tracking-messages.ts`
  (`check:styles -- --warn`: 117 avisos no total, 1 de `outline-variant`, 10 de peso 600, o resto de espaço, raio e
  tamanho de fonte).
- **Guarda contra regressão** (analyze M3): no build atual, `outline-variant` aparece só como reserva de
  `--mat-card-outlined-outline-color` (os dois apps) e na borda dos cartões de mensagem (portal). O `check:build` passa a
  reprovar qualquer outro uso no CSS e no JS do build.
- **Alternatives considered**: `outline` direto em cada componente (sem token: espalha a decisão e o teste não tem um
  nome); escurecer `outline-variant` via `mat.theme-overrides` (muda divisores decorativos do Material inteiro e foge do
  que o Material 3 define para o papel).

## R2. Teste de contraste com as cores calculadas (DSYS-02 e DSYS-04)

- **Decision**: e2e novo por app (`e2e/portal/design-tokens.spec.ts`, `e2e/backoffice/design-tokens.spec.ts`) com um
  utilitário comum `e2e/support/contrast.ts` (luminância, contraste, CIELAB e ΔE). Para cada esquema (`light`, `dark`,
  com `test.use({ colorScheme })`), o teste abre uma tela pública do app (portal `/`, backoffice `/login`), cria um
  elemento de sonda e lê `getComputedStyle(sonda).color` depois de atribuir `sonda.style.color = 'var(--token)'`: o
  navegador resolve `light-dark()` e as variáveis e devolve `rgb(...)`. Mede: borda do canal sobre `surface`,
  `surface-container` e `surface-container-high` (≥ 3:1); cada par de status (≥ 4,5:1); os cinco fundos de status entre
  si (ΔE ≥ 10). Além da sonda, os mesmos testes medem elementos reais: a borda de um cartão de mensagem no acompanhamento
  e a de um cartão da equipe (`border-top-color` contra o fundo efetivo).
- **Rationale**: as variáveis do Material são `light-dark(#claro, #escuro)`; o valor de uma variável lida direto é o
  texto, não a cor. A sonda resolve como o navegador desenha, nos quatro temas (2 apps × 2 esquemas), que é o que o
  critério de DSYS-02 pede ("lendo as cores calculadas no navegador nos e2e"). Atribuir `element.style` pelo CSSOM não é
  barrado pela CSP (`style-src 'self' 'nonce-…'` restringe atributos e elementos `<style>`, não o CSSOM), então as
  guardas de CSP continuam ativas e sem `bypassCSP`.
- **Alternatives considered**: ler os valores de `tokens.json` num teste de Node (não mede o que o navegador desenha e
  não falharia se o tema mudasse); só o axe (não mede bordas: a regra `color-contrast` do axe só cobre texto).

## R3. Peso de fonte (DSYS-03)

- **Decision**: os 10 usos de `font-weight: 600` (portal: `wizard-progress`, `tracking-status`, `protocol-issued-page`,
  `review-page`, `tracking-access-page`, `expiry-banner`; backoffice: `login-page`, `mfa-challenge-page`,
  `mfa-enrollment-page`, `recovery-codes-page`) passam a 700, o peso que o navegador já desenha. Termos de lista (`dt`),
  etapa atual e avisos em negrito: 700. Títulos continuam com o peso da escala do Material (`title-medium` 500). Duas
  checagens: (a) `check:build` lê o CSS e o JS do build dos dois apps e reprova `font-weight` com valor fora de 400, 500,
  700, `normal`, `bold`, `inherit` ou `var(...)`, ignorando blocos `@font-face` (a fonte de ícones declara a faixa
  `100 700`); (b) a checagem de estilos do código-fonte (R6) reprova o mesmo com arquivo e linha.
- **Rationale**: 700 mantém a tela idêntica (o pedido de 600 já vira 700) e só corrige o código. O build mostra hoje 6
  `font-weight:600` no portal e 4 no backoffice, além de `font-weight:100 700` no `@font-face` do Material Symbols do
  backoffice: a exceção de `@font-face` é necessária. O `check:build` atende ao critério literal de DSYS-03 e cobre o que
  chega ao navegador, inclusive o tema; a checagem de fonte diz onde corrigir.
- **Alternatives considered**: 500 (mudaria o visual das telas entregues sem pedido); empacotar o Roboto 600 (mais
  ~20 kB de fonte por subconjunto, sem necessidade); regra de ESLint (os estilos estão em strings `styles:` dos
  componentes; o ESLint não analisa CSS sem plugin novo, contra o princípio VIII).

## R4. Paleta terciária e cor de atenção (DSYS-04)

- **Decision**: o tema recebe `color: (primary: $palette, tertiary: mat.$green-palette)` nos dois apps (o mixin
  `app-theme` ganha o parâmetro `$tertiary`, padrão `mat.$green-palette`). O tom `success` continua no par
  `tertiary-container` + `on-tertiary-container`, que passa a ser verde. O tom `warning` sai do par secundário e ganha
  tokens próprios do canal, derivados da paleta amarela do Material (tons 90 e 30, como o Material 3 monta um
  contêiner): `--canal-warning-container: light-dark(Y90, Y30)` e `--canal-on-warning-container: light-dark(Y30, Y90)`,
  com os valores lidos de `mat.$yellow-palette` no SCSS (nenhum hex escrito à mão). `info` (primário), `neutral`
  (`surface-container-high`) e `danger` (erro) não mudam. O aviso de expiração da sessão da equipe
  (`session-expiry-banner.ts`), que hoje usa o par terciário, passa ao par de atenção.
- **Rationale**: compilado com o Sass do projeto, `mat.theme` com mapa `primary`/`tertiary` continua gerando
  `light-dark(...)` (claro/escuro segue o sistema). Só trocar a terciária não basta: no portal claro, `info` (#d7e3ff) e
  `warning` (secundário, #dae2f9) ficam a ΔE 3, indistinguíveis. Mínimo de ΔE entre quaisquer dois dos cinco fundos:

  | Proposta                              | portal-light    | portal-dark | backoffice-light | backoffice-dark |
  | ------------------------------------- | --------------- | ----------- | ---------------- | --------------- |
  | Hoje                                  | 0 (info/succ.)  | 0           | 0                | 0               |
  | Terciária verde                       | 3 (info/warn.)  | 17          | 9                | 11              |
  | Terciária verde + atenção laranja     | 9 (warn./dang.) | 30          | 9                | 23              |
  | **Terciária verde + atenção amarela** | **13**          | **29**      | **15**           | **23**          |

  O limiar de "diferença perceptível" fica em **ΔE ≥ 10** (o par mais próximo da proposta, neutro/info no portal claro,
  já existe hoje e não muda). Contraste dos pares novos: verde 90/30 = 7,26:1 e amarelo 90/30 = 7,27:1, nos claros e nos
  escuros (tons invertidos). Sobre o contêiner de atenção, o texto `primary` do botão "Sair" do aviso dá 4,98:1
  (backoffice claro) e 5,54:1 (escuro), e o anel de foco passa de 3:1.

- **Alternatives considered**: terciária laranja para atenção e sucesso no secundário (sucesso ficaria azul-acinzentado,
  colado em info); atenção laranja (fica a ΔE 9 do erro nos claros: 90 do laranja e do vermelho são quase iguais);
  paleta `spring-green` (mesmo resultado do verde, menos reconhecível como sucesso).

## R5. Escala de espaço e demais tokens no tema (DSYS-05 e DSYS-06)

- **Decision**: o tema passa a declarar como propriedades CSS os tokens que hoje só têm nome no design system:
  `--canal-space-0125` … `--canal-space-200` (série 0.125, 0.25, 0.5, 0.625, 0.75, 1, 1.25, 1.5 e 2 rem),
  e `--canal-gutter-inline` (16px); o raio literal `999px` do `StatusChip` passa a `var(--mat-sys-corner-full)` e os
  `8px` literais a `var(--mat-sys-corner-small)`, sem token novo de raio. Os estilos dos
  componentes trocam os literais de `margin`, `padding`, `gap`, `inset` e `border-radius` pelas variáveis. Fora da série:
  `gap: 0.35rem` (início) passa a `space-025`; `margin: -0.75rem 0 0` (relato) vira
  `calc(-1 * var(--canal-space-075))`; `font-size: 0.875rem` do rodapé do portal vira `font: var(--mat-sys-body-medium)`;
  `font-size: 1.1em/1.05em` dos códigos do autenticador e de recuperação vira o padrão `protocolo-valor`
  (`title-medium` em `monospace`) do design system. Larguras (`65ch`, `28rem`…) e pontos de quebra continuam literais,
  com os nomes de `tokens.json` (não estão entre "cor, espaço, raio ou peso").
- **Rationale**: o critério de DSYS-05 e DSYS-06 é "nada de cor, espaço, raio ou peso solto"; sem tokens reais, a
  checagem automática (R6) não teria como distinguir um valor do sistema de um valor solto. O custo no bundle inicial é
  pequeno (as variáveis no lugar de literais só nos estilos dos componentes do bundle inicial: casca dos apps,
  `PageHeader`, início do portal) e é medido (R8).
- **Alternatives considered**: manter literais e checar só se pertencem à série (mais barato, mas o design system
  continuaria sem fonte única e uma mudança de escala exigiria trocar dezenas de arquivos); mixins SCSS (os estilos dos
  componentes estão inline em `styles:`, sem `@use`).

## R6. Checagem automática de estilos no código-fonte (FR-015)

- **Decision**: script novo `scripts/check-styles.mjs` (`npm run check:styles`), com testes em
  `scripts/check-styles.test.mjs` (entra em `test:scripts`) e passo próprio no job de qualidade do CI. Lê os `.scss` e o
  conteúdo de `styles:` dos componentes `.ts` de `projects/` (fora de `generated/` e dos `.spec.ts`) e reprova, com
  arquivo e linha: cor literal (hex, `rgb()`, `hsl()`, nomes de cor; permitidos `var(--mat-sys-*)`, `var(--canal-*)`,
  `currentColor`, `transparent`, `inherit`); `font-weight` fora de 400/500/700; comprimento literal diferente de `0` em
  `margin*`, `padding*`, `gap`, `row-gap`, `column-gap`, `inset*` e `border-radius` (permitidos `var()`, `calc()`/`max()`
  com `var()`/`env()`, `auto`); `outline-variant` fora de uma lista de usos decorativos. Exceções ficam numa lista no
  próprio script, cada uma com o motivo, e são as mesmas documentadas no design system.
- **Rationale**: atende "checagem automática" de FR-015 sem dependência nova (princípio VIII), no mesmo formato dos
  outros scripts (`check-build-output.mjs`, `check-lint-rules.mjs`). Os testes do script provam que cada regra reprova o
  caso proibido (princípio VI).
- **Alternatives considered**: Stylelint (dependência nova e não analisa estilos dentro de `.ts` sem plugin
  personalizado); regra de ESLint personalizada (mais código que o script e sem ganho).

## R7. Acessibilidade em claro e escuro, WCAG 2.2 (DSYS-05 e DSYS-06)

- **Decision**: as suítes `a11y.spec.ts` e `layout.spec.ts` dos dois apps passam a rodar dentro de um laço por esquema
  (`for (const scheme of ['light', 'dark']) test.describe(..., () => { test.use({ colorScheme: scheme }); ... })`), com o
  esquema no nome do teste. As tags do axe passam a incluir `wcag22aa` (além de `wcag2a`, `wcag2aa`, `wcag21a`,
  `wcag21aa`), num único `WCAG_TAGS` exportado de `e2e/support/a11y.ts`, junto da espera de animações e do filtro sério
  ou crítico, que hoje estão repetidos nas duas suítes.
- **Rationale**: o esquema escuro nunca foi verificado nos e2e (nenhum teste emula `colorScheme`). A WCAG 2.2 AA é um
  acréscimo compatível com a 2.1 AA da constituição (pedido do usuário para esta etapa). O tempo do e2e cresce (axe e
  layout passam a rodar duas vezes); fica dentro do aceitável porque são só as suítes de acessibilidade e layout.
- **Alternatives considered**: projetos do Playwright por esquema (dobrariam todos os testes, inclusive os de fluxo);
  manter WCAG 2.1 (deixa de fora o pedido de 2.2).

## R8. Bundle inicial (FR-013)

- **Decision**: medir antes e depois com `npm run build`. Linha de base (commit `a1219b2`): portal 417,20 kB (main
  393,82 kB + styles 23,38 kB), backoffice 392,45 kB (main 368,52 kB + styles 23,93 kB). Meta: portal com no máximo
  +1 kB (SC-007), abaixo do aviso de 440 kB.
- **Rationale**: as mudanças são de CSS: a terciária troca valores (mesma quantidade de variáveis), os tokens novos
  somam algumas linhas ao `styles.css` (~0,5 kB sem compressão) e as variáveis no lugar de literais aumentam um pouco as
  strings de estilo dos componentes do bundle inicial. Nenhum código TypeScript novo entra no bundle inicial.
- **Alternatives considered**: nenhuma; a medida é exigida por DSYS-04 e pelo princípio VII.

## R9. Voz e textos

- **Decision**: revisão dos textos das telas entregues contra a seção "Conteúdo" do design system dentro das tarefas
  de DSYS-05 e DSYS-06, tela a tela; desvios encontrados viram correção pontual, com o e2e/unitário que cita o texto
  ajustado junto. Nenhum texto de regra (aviso de privacidade, mensagens de erro padronizadas) muda sem desvio claro.
- **Rationale**: as features 002 a 005 foram escritas com a voz do projeto (o design system foi extraído delas); o
  plano não fez a revisão texto a texto, que fica para as tarefas, e não prevê reescrita em massa.
- **Alternatives considered**: reescrita geral (risco de quebrar e2e e textos de regra sem ganho).
