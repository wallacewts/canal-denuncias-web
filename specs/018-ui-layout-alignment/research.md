# Research: layouts compartilhados e alinhamento ao design system

Base: `diagnostico.md` aprovado (medições em 6 resoluções, P1 a P16) e as decisões D1 a D10 do usuário (spec).

## R1. Onde vive o contêiner de página

**Decisão:** componente `PageContainer` (`lib-page`) numa entrada secundária nova da lib, `@canal/shared/layout`
(`projects/shared/src/layout.ts`), só com ele. Os demais componentes de layout (seção, lista de dados, aviso, erro com
"Tentar de novo", barra de ações e contador) ficam no barril `@canal/shared`, como os outros componentes da lib.

**Por quê:** o `App` do portal está no bundle inicial e não pode importar do barril `@canal/shared` (o `check:build`
reprova). A primeira versão exportava os sete componentes pela entrada de layout: como a lib entra por código-fonte
(caminho do `tsconfig`), o build não pode assumir que os módulos não têm efeitos colaterais, e o `App` levou junto o
botão do Material que o `LoadError` importa (+6,75 kB no bundle inicial do portal, medido no build). Com a entrada só com
o contêiner, o custo volta a ser o do próprio componente.

**Alternativas:** CSS solto no `App` e em cada página (é o que existia e causou o problema); tudo pela entrada de layout
(rejeitada pela medição acima).

## R2. Estrutura de rolagem do backoffice (D2)

**Decisão:** manter o `mat-sidenav-container` (a gaveta, o foco e o `aria-expanded` já testados continuam iguais), com:

- o documento rolando: `:host` com `min-height: 100dvh`, sem `height` fixa; contêiner e área de conteúdo sem `overflow`
  e sem altura (sobrescrevem o `overflow: hidden` e o `height: 100%; overflow: auto` do Material nos próprios elementos
  do template do `Shell`);
- cabeçalho fixo (`position: sticky; top: 0`) com a barra do topo e o `SessionExpiryBanner`;
- menu com `fixedInViewport` e `fixedTopGap` igual à altura do cabeçalho (medida por `ResizeObserver`, que acompanha o
  aviso de expiração e a quebra de linha), nos dois modos: lateral fixo a partir de 1024 px e gaveta sobreposta até 1023 px (decisão do usuário depois da
  implementação: antes o ponto era 960 px, e entre 960 e 1023 px as abas do detalhe paginavam);
- largura do menu pelo token do próprio Material, `mat.sidenav-overrides((container-width: 16rem))` no tema do
  backoffice (256 px, D8), sem token novo do canal.

**Por quê:** remove a causa de P1 (padding somado à altura de 100% do Material dentro de um contêiner `overflow:
hidden`), faz o `scrollPositionRestoration: 'top'` do Router voltar a funcionar (P3) e deixa o `expectNoHorizontalScroll`
valer de novo para o backoffice. Trocar o Material por um layout próprio exigiria duas estruturas de DOM (o
`<router-outlet>` seria recriado ao cruzar o breakpoint).

**Alternativas:** manter a rolagem interna e rolar o `mat-sidenav-content` ao topo a cada navegação (rejeitada pelo
usuário, D2).

## R3. Rolagem horizontal dupla da caixa (P4)

**Decisão:** utilitário único `.canal-visually-hidden` no tema, com `inset-inline-start: 0` (o texto oculto fica no
início do bloco que o contém, sem estender a área rolável), e `position: relative` na região da tabela. Substitui as
cópias de `.visually-hidden` (caixa, prazo, usuários, auditoria), o `.announcer` oculto dos relatórios e o uso de
`cdk-visually-hidden` (cujo CSS o CDK só injeta quando o `LiveAnnouncer` é criado).

## R4. Abas do detalhe sem paginação (D3, P2)

**Decisão:** tirar o `max-width: 72ch` do `mat-tab-group`; deixar as abas do detalhe com o espaçamento compacto
(`space-0625` de cada lado do rótulo e sem a largura mínima de 90 px do Material, por uma classe do canal aplicada ao grupo e escrita no tema, porque o rótulo fica
no template do `MatTabHeader`); grade do detalhe com consulta de contêiner: a partir de 66rem de área, duas colunas
(abas 5fr, tratativa 2fr); abaixo, a tratativa acima das abas em grade compacta (`auto-fill` com `minmax(min(12rem,
100%), 1fr)`).

**Medição:** as sete abas da Gestora somam 897 px com o espaçamento do Material (24 px de cada lado e largura mínima de
90 px). Com 12 px de cada lado ainda somavam 772 px (a largura mínima segurava três abas) e paginavam em 1024 e 1366 px
(medido no e2e); com `space-0625` e sem a largura mínima, ficam em cerca de 700 px. Com o menu de 256 px e o gutter de
16 px, a área do detalhe tem 736 px em 1024 px de janela (abas cabem empilhadas), 1078 px em 1366 (duas colunas: abas
753 px) e 1152 px em 1440.

## R5. Larguras por tipo de página (D1)

| Tipo                                                                        | Contêiner                                                                          | Token                                                |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Portal (institucional e formulário)                                         | coluna centralizada de 72ch (texto corrido limitado a 65ch dentro dela, como hoje) | `--canal-content-max-width`, `--canal-width-reading` |
| Backoffice, área administrativa (moldura de todas as telas do `Shell`)      | até 90rem, centralizada                                                            | `--canal-width-admin` (único token novo)             |
| Backoffice, telas de leitura (configurações, perfil, pedidos de identidade) | 72ch alinhado ao início da moldura                                                 | `--canal-content-max-width`                          |
| Backoffice, entrada e código                                                | 28rem centralizado                                                                 | `--canal-width-form-narrow`                          |
| Backoffice, primeiro acesso                                                 | 36rem centralizado                                                                 | `--canal-width-first-access`                         |

## R6. Contador de caracteres (D6)

**Decisão:** componente `CharCounter` (`lib-char-counter`) na entrada de layout, dentro do `mat-hint` do campo (abaixo
do campo, à direita): visível "123 / 5.000" (com "(mínimo 100)" quando houver mínimo), com `aria-hidden`, e o texto
para leitor de tela "123 de 5.000 caracteres" em `.canal-visually-hidden`. Os validadores e limites não mudam.

## R7. Larguras no `check:styles` (D10)

**Decisão:** em `width`, `min-width`, `max-width`, `inline-size`, `min-inline-size` e `max-inline-size`, reprovar
qualquer comprimento literal em `ch`, `rem`, `em`, `vw` ou `px` (exceto `0` e `1px` do texto oculto); valem `var()`,
porcentagem, `auto`, `none` e as palavras-chave de conteúdo. Exceção documentada: o indicador do acordeão da ajuda
(0.5rem, desenho do ícone). Consultas de mídia e de contêiner continuam literais (não aceitam `var()`), com os nomes de
`tokens.json`.

## R8. Botão principal (D4)

**Decisão:** componente `FormActions` (`lib-form-actions`): linha com quebra, gap `space-075` `space-100`, botões com
largura automática; abaixo de 600 px (`breakpoint-narrow`), cada botão com `flex: 1 1 auto`. Os formulários deixam de
ser `display: grid` com o botão como item esticado.
