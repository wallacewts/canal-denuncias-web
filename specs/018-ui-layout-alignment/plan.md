# Implementation Plan: Layouts compartilhados e alinhamento das telas ao design system

**Branch**: `main` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/018-ui-layout-alignment/spec.md`

## Summary

Corrigir a implementação das telas dos dois apps para usar o design system, sem trocá-lo. A mudança estrutural vem
primeiro: tokens de largura no tema (os de `tokens.json` mais a largura administrativa de 90rem), uma entrada
secundária da lib `@canal/shared/layout` com o contêiner de página, os padrões repetidos no barril (seção, lista de dados,
aviso, erro com "Tentar de novo", barra de ações e contador), o utilitário único de texto oculto, os três layouts
(portal com coluna centralizada de 72ch para as páginas institucionais e os formulários; backoffice com moldura
administrativa de até 90rem; entrada do backoffice com contêiner estreito) e a rolagem do backoffice pelo documento,
com cabeçalho e menu fixos. Depois as páginas, por grupo, trocando os `max-width` e o CSS copiado pelos componentes. Por
fim, a validação: captura e medições nas seis resoluções comparadas com o diagnóstico, e2e novos de largura, rolagem e
topo, `check:styles` conferindo larguras e o design system atualizado.

## Technical Context

**Language/Version**: TypeScript 6.0, Angular 22.3 (standalone, signals, zoneless), Angular Material 22.3 + CDK

**Primary Dependencies**: as existentes; nenhuma nova

**Storage**: N/A

**Testing**: Vitest (unitários), Playwright 1.65.1 no container oficial (e2e no build de produção com o simulador),
axe (WCAG 2.2 AA, claro e escuro), `check:styles`, `check:build`

**Target Platform**: navegadores modernos (consulta de contêiner e `position: sticky` com suporte geral)

**Project Type**: workspace web (dois apps e uma lib)

**Performance Goals**: bundle inicial de cada app sem crescer mais de 2 kB (só o `PageContainer` entra no inicial do
portal; o `Shell` do backoffice já é sob demanda)

**Constraints**: CSP com nonce e Trusted Types (os componentes usam só `styles:` do Angular e propriedades pelo CSSOM,
como o Material já faz); nada de `overflow: hidden` escondendo conteúdo; textos de regra, rotas, permissões e
contratos inalterados

**Scale/Scope**: 15 telas do portal e 20 do backoffice (com as abas do detalhe), cerca de 60 arquivos de componente

## Constitution Check

- [x] I. Anonimato: nenhuma requisição nova; nada vai para URL, storage ou console. As medições e2e não leem conteúdo.
- [x] II. Navegador: CSP e Trusted Types intactas; os componentes novos usam `styles:` (com nonce) e o Material
      aplica `top`/`bottom` do menu fixo pelo CSSOM, permitido pela CSP.
- [x] III. Fronteira: nenhuma permissão nova no front; a tabela de usuários mantém as mesmas condições de ação.
- [x] IV. Acessibilidade: axe em claro e escuro em toda tela continua; contador com texto para leitor de tela; foco e
      ordem de leitura preservados (a tratativa continua antes das abas no DOM).
- [x] V. Padrões Angular: componentes standalone na lib `shared`, entrada secundária como as existentes.
- [x] VI. Testes: e2e novos de largura, rolagem, topo e abas; unitários dos componentes novos.
- [x] VII. Qualidade: lint, testes, build e checagens pelo container; bundle medido antes e depois.
- [x] VIII. Simplicidade: só o que o diagnóstico aprovado pede; sem dependência nova.

## Project Structure

### Documentation (this feature)

```text
specs/018-ui-layout-alignment/
├── spec.md
├── research.md
├── plan.md
├── data-model.md
├── quickstart.md
├── contracts/layout-components.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
projects/shared/src/
├── layout.ts                         # nova entrada @canal/shared/layout
└── lib/layout/                       # page-container, page-section, data-list, notice, load-error,
                                      # form-actions, char-counter (+ .spec.ts)
projects/shared/src/lib/theme/_theme.scss   # tokens de largura, .canal-visually-hidden, abas compactas
projects/shared/src/lib/ui/page-header.ts   # ações do cabeçalho (ng-content)
projects/portal/src/app/app.ts              # coluna centralizada (toolbar, main, rodapé)
projects/portal/src/app/features/**         # páginas do portal
projects/backoffice/src/styles.scss         # largura do menu (token do Material)
projects/backoffice/src/app/layout/shell.ts # rolagem pelo documento, cabeçalho e menu fixos, moldura admin
projects/backoffice/src/app/features/**     # páginas do backoffice
scripts/check-styles.mjs (+ teste)          # regra de larguras
tsconfig.json                               # caminho @canal/shared/layout
docs/design-system/                         # README, tokens.json, componentes novos
e2e/support/layout.ts, e2e/*/layout*.spec.ts  # medições novas
```

**Structure Decision**: entrada secundária `@canal/shared/layout` (R1). Nada de código novo em `projects/*/src/app`
além das páginas já existentes.

## Fases

1. **Estrutura global (US1 e US2, P1)**: tokens; entrada de layout com os sete componentes; utilitário de texto
   oculto; `PageHeader` com ações; `App` do portal; `Shell` do backoffice; `NewReportFlow`; entrada do backoffice;
   regra de larguras no `check:styles`; e2e de estrutura. Validação com a captura antes de seguir.
2. **Portal (US3, P2)**: wizard, revisão, protocolo, consulta, acompanhamento, institucionais.
3. **Detalhe (US4, P2)**: grade com a tratativa, abas compactas, painéis com os componentes.
4. **Backoffice (US5, P3)**: caixa, triagem, auditoria, relatórios, painel, usuários (tabela), configurações, perfil,
   pedidos de identidade, diálogos com contador.
5. **Validação e documentação**: captura e sonda nas seis resoluções, comparação, design system, bundle, suítes.

## Ajuste depois da implementação (D11)

O ponto de quebra do menu (`breakpoint-nav-drawer`) passa de 959.98px para 1023.98px, numa constante única
(`projects/backoffice/src/app/layout/breakpoints.ts`, com o nome do token). Entre 960 e 1023 px o menu vira gaveta, e a
área do detalhe ganha os 256 px do menu: as abas deixam de paginar nessa faixa. Coberto no `page-layout.spec.ts` do
backoffice (1000 px: gaveta e abas sem paginação; 1024 px: menu fixo).

## Riscos

- Testes unitários e e2e que dependem de texto do contador ou da estrutura do cartão de usuários: o texto para leitor
  de tela do contador mantém o formato antigo ("3 de 10.000 caracteres"), e os seletores e2e por papel e rótulo
  continuam valendo na tabela.
- `mat-select` e diálogos com o documento rolando: o CDK reposiciona pela rolagem da janela (coberto pelos e2e).
- Abas compactas dependem da classe do `MatTabHeader` (`.mdc-tab`): a regra fica no tema, escopada à classe do canal,
  e o e2e mede a ausência de paginação.

## Complexity Tracking

| Violação                                                                                                 | Por que é necessária                                                                                                                                      | Alternativa mais simples rejeitada                                      |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Regra global no tema para o espaçamento dos rótulos das abas do detalhe (`.canal-tabs-compact .mdc-tab`) | O rótulo é renderizado pelo template do `MatTabHeader`, fora do alcance do CSS encapsulado do detalhe, e o Material não expõe token para esse espaçamento | `::ng-deep` (obsoleto) ou encurtar os rótulos (muda texto de interface) |
