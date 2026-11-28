# Implementation Plan: Design system aplicado aos dois apps

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-design-system-alignment/spec.md`

## Summary

Corrige os três problemas de base do design system e aplica o padrão às telas entregues (DSYS-02 a DSYS-07). A borda
que delimita conteúdo vira o token `--canal-border` (= `outline`, ≥ 3:1 em todas as superfícies com cartão, R1), com o
`mat-card` com contorno herdando pelo override do tema. Os 10 `font-weight: 600` passam a 700, o peso que já era
desenhado (R3). O tema ganha a terciária verde (sucesso) e o tom de atenção ganha um par próprio do canal, derivado da
paleta amarela do Material, porque só a terciária deixaria atenção e informação indistinguíveis no portal claro (R4).
A escala de espaço do design system passa a existir como propriedades CSS do tema, e as telas trocam os literais por
elas (R5). Três redes de segurança: `check:styles` (código-fonte, R6), `check:build` (peso de fonte no build, R3) e o
e2e `design-tokens.spec.ts` (cores calculadas nos quatro temas, R2); axe e layout passam a rodar em claro e escuro, com
as tags da WCAG 2.2 AA (R7). Por fim, `docs/design-system/` é atualizado com os tokens e contrastes medidos.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Sass do Angular CLI, Node 26.13.1

**Primary Dependencies**: Angular Material 22 (`mat.theme`, `mat.card-overrides`, paletas `$green-palette` e
`$yellow-palette`); `@axe-core/playwright` já instalado; nenhuma dependência nova

**Storage**: N/A (nenhum estado novo; nada no navegador)

**Testing**: Vitest (unitários do `StatusChip` e do aviso de expiração), `node --test` (`check-styles.test.mjs` e o caso
novo de `check-build-output.test.mjs`), Playwright no container oficial com `privacyGuards` e axe, só no Chromium
(`npm run e2e`); `e2e:api` fora desta feature

**Target Platform**: navegadores atuais (Chromium nos e2e), apps servidos por nginx com CSP por nonce e Trusted Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: bundle inicial do portal com no máximo +1 kB sobre 417,20 kB (SC-007); backoffice medido sobre
392,45 kB (R8)

**Constraints**: CSP e Trusted Types intactas (nenhum estilo inline sem nonce; a sonda dos e2e usa o CSSOM, R2); nenhuma
fonte, ícone ou folha de estilo externa; sem mudança visual além das cores de status, da borda dos cartões e de ajustes
de espaço fora da série; regras de privacidade, sessão e permissões sem mudança

**Scale/Scope**: 1 tema compartilhado, ~37 arquivos de componente com `styles:` (portal, backoffice e lib), 2 scripts
(`check-styles.mjs` novo, `check-build-output.mjs`), 2 e2e novos, 4 suítes de e2e ampliadas (axe e layout dos dois
apps), `docs/design-system/` (README, `tokens.json`, 7 componentes)

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

Antes do design e depois dele (research, data model e contrato), portão por portão:

- [x] I. Anonimato: nenhuma requisição externa; as cores novas vêm das paletas já empacotadas com o Material (nenhum
      asset novo); nada muda em URL, armazenamento ou console; todos os e2e novos usam `privacyGuards`
- [x] II. Navegador: nenhuma mudança na CSP, no nginx ou nos cabeçalhos; nenhum estilo inline sem nonce nos apps; a
      sonda dos e2e atribui `element.style` pelo CSSOM, que a CSP não barra, sem `bypassCSP` (R2); sessão intacta
- [x] III. Fronteira: nenhuma regra de negócio nem permissão envolvida; o tom de cada status continua no mapeamento que
      já existe nas telas
- [x] IV. Acessibilidade: é o objetivo: contraste de bordas (1.4.11) e de status (1.4.3) medido por teste nos quatro
      temas, uso de cor (1.4.1), axe em todas as telas em claro e escuro com as tags da 2.2 AA (acréscimo compatível
      com a 2.1 AA da constituição), reflow em 320 px e 200% nos dois esquemas (R7)
- [x] V. Padrões Angular: tema por `mat.theme` e overrides do Material, sem CSS de terceiros; tokens na lib `shared`
      (`_theme.scss`), usada pelos dois apps; nenhum import novo entre apps
- [x] VI. Testes: cada regra tem teste que falha: borda e status (e2e com cores calculadas), peso de fonte e tokens
      (`check:build`, `check:styles` e seus testes com o caso proibido); as guardas de privacidade e CSP continuam em
      todos os e2e
- [x] VII. Qualidade: lint, testes, build dos dois apps, `check:build` e `check:styles` no CI; bundle inicial medido
      antes e depois com meta de +1 kB no portal (R8); sem segredo
- [x] VIII. Simplicidade: só DSYS-02 a DSYS-07; nenhuma dependência nova (scripts próprios em vez de Stylelint, R6);
      sem troca manual de tema, sem animação, sem tela nova

Sem violações: Complexity Tracking vazio.

## Decisões do usuário (depois do analyze)

- Atenção com o par amarelo próprio, derivado da paleta do Material, além da terciária verde para sucesso (R4).
- Espaços como tokens do tema (`--canal-space-*`, `--canal-gutter-inline`), com a refatoração dos componentes; a
  mudança de alguns pixels nos valores fora da série fica aceita (R5, analyze L3).
- WCAG 2.2 AA no axe é prática desta etapa; a constituição (WCAG 2.1 AA) não é emendada (R7).
- Bundle inicial do portal com no máximo +1 kB (R8).
- Peso 700 onde hoje está 600 (R3).
- Correções do analyze aplicadas: H1 (cada história atualiza o design system no próprio commit; a US6 consolida), M1
  (texto e foco sobre o contêiner de atenção medidos), M2 (lista de regras da voz e nenhum botão "OK" nos e2e), M3
  (`check:build` reprova `outline-variant` no build fora da reserva do token do cartão), L2, L3, L4, L5 e L6.

## Ordem e dependências

1. **Fundação** (bloqueia tudo): tokens novos no tema (borda, atenção, espaço, terciária) e o utilitário de contraste
   dos e2e.
2. **US1 bordas (DSYS-02)**, **US2 pesos (DSYS-03)** e **US3 status (DSYS-04)**: independentes entre si depois da
   fundação.
3. **US4 portal (DSYS-05)** e **US5 backoffice (DSYS-06)**: depois de US1 a US3; independentes entre si (arquivos
   diferentes; a lib `shared` fica com a US4 para não haver conflito). `check:styles` entra em modo de aviso na
   fundação e só passa a reprovar no fim de US5, quando o código todo estiver no padrão.
4. **US6 design system (DSYS-07)**: depois de tudo, com os contrastes medidos pelo e2e.

## Project Structure

### Documentation (this feature)

```text
specs/006-design-system-alignment/
├── plan.md              # este arquivo
├── research.md          # R1 a R9
├── data-model.md        # tema, tokens novos e tons de status
├── quickstart.md        # roteiro manual e verificações
├── contracts/
│   └── design-tokens.md # o que uma tela pode usar, saída das checagens, medidas dos e2e
├── checklists/
│   └── requirements.md
└── tasks.md             # próxima etapa (/speckit-tasks)
```

### Source Code (repository root)

```text
projects/shared/src/lib/
├── theme/_theme.scss              # terciária, --canal-border, --canal-warning-*, --canal-space-*, gutter, card override
└── ui/                            # status-chip (par de atenção, corner-full), page-placeholder, page-header,
                                   # empty-state, loading-state, form-field-error: só tokens

projects/portal/src/app/
├── app.ts                         # casca: espaços e rodapé com tokens
└── features/
    ├── home/ privacy/ help/       # espaços com tokens
    ├── new-report/                # wizard-progress, review, protocol-issued, steps/*: 600 → 700, espaços
    └── tracking/                  # tracking-messages (borda), tracking-status (borda, 600), expiry-banner, access, page

projects/backoffice/src/app/
├── layout/                        # shell (espaços), session-expiry-banner (par de atenção)
└── features/
    ├── auth/                      # login, mfa-challenge, mfa-enrollment, recovery-codes, first-access-layout,
    │                              # password-change: 600 → 700, códigos em protocolo-valor, espaços
    ├── profile/ users/            # users-page (borda), diálogos, profile-page: só tokens
    └── (placeholders)             # sem estilos próprios (PagePlaceholder da lib)

scripts/
├── check-styles.mjs               # novo (R6)
├── check-styles.test.mjs          # novo
├── check-build-output.mjs         # peso de fonte no build (R3)
└── check-build-output.test.mjs    # caso do peso

e2e/
├── support/contrast.ts            # novo: sonda, contraste, ΔE
├── support/a11y.ts                # novo: WCAG_TAGS (com wcag22aa), espera de animações, filtro sério/crítico
├── portal/design-tokens.spec.ts   # novo
├── backoffice/design-tokens.spec.ts  # novo
├── portal/a11y.spec.ts, layout.spec.ts       # claro e escuro
└── backoffice/a11y.spec.ts, layout.spec.ts   # claro e escuro

docs/validacoes/design-system.md   # novo: roteiro manual em claro e escuro (T050)
docs/validacoes/bundle.md          # seção da feature 006
docs/design-system/                # README, tokens.json, components/{StatusChip,MessageThread,PagePlaceholder,
                                   # SessionExpiryBanner,ExpiryBanner,WizardProgress,ProtocolReceipt}, bundle.css
package.json                       # script check:styles
.github/workflows/ci.yml           # passo check:styles
AGENTS.md, docs/tarefas/13-design-system.md, README.md  # regra das checagens, critérios marcados, script novo
```

**Structure Decision**: tokens no tema compartilhado da lib (fonte única para os dois apps); checagens como scripts do
repositório, no mesmo formato de `check-build-output.mjs`; medidas de cor nos e2e, que são o único lugar onde o tema é
resolvido como o navegador desenha.

## Bundle inicial

| App        | Antes (a1219b2) | Depois                                     | Diferença                   |
| ---------- | --------------- | ------------------------------------------ | --------------------------- |
| Portal     | 417,20 kB       | 417,86 kB (final; 417,67 kB depois da US3) | +0,66 kB (meta ≤ +1 kB, ok) |
| Backoffice | 392,45 kB       | 392,92 kB (final, igual ao da US3)         | +0,47 kB                    |

Os +0,47 kB dos dois apps são as variáveis novas do tema no `styles.css` (borda, atenção, escala de
espaço), igual nos dois. No portal, a US4 somou +0,19 kB: nomes de variáveis no lugar de literais nos estilos da casca
e do `PageHeader`, que estão no bundle inicial. A casca do backoffice não mudou o bundle inicial de forma mensurável. Origem esperada do crescimento: algumas variáveis novas no `styles.css` e nomes de variáveis no lugar de literais nos
estilos dos componentes do bundle inicial (R8). Nenhum TypeScript novo no bundle inicial.

## Riscos

- **axe em escuro ou com WCAG 2.2** pode apontar violações hoje invisíveis (por exemplo, `target-size` em botões só de
  texto). Ficam dentro de US4/US5, corrigidas com tokens; se alguma exigir mudança de layout grande, vira pergunta ao
  usuário antes de seguir.
- **Ajustes fora da série** (0.35rem, margem negativa, `1.1em`) mudam alguns pixels; os e2e de layout cobrem
  rolagem horizontal, e a comparação visual é manual (quickstart).
- **Tempo do e2e** cresce com axe e layout em dois esquemas; se passar do aceitável no CI, separar os testes de escuro
  num projeto do Playwright só para essas suítes.

## Complexity Tracking

Sem violações da constituição nesta feature.
