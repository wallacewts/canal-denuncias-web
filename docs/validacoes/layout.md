# Layouts compartilhados e alinhamento ao design system (feature 018)

**Data:** 2026-11-29 · **Commit de partida:** `384c561` · **Navegador:** Chromium (Playwright 1.65.1 no container
oficial, build de produção com o simulador).

Origem: auditoria global de UI/UX pedida pelo usuário (conteúdo encostado à esquerda, larguras inadequadas, formulários
com a largura da tela, espaçamentos e hierarquia inconsistentes, rolagem interna, conteúdo cortado). O diagnóstico
aprovado mediu 35 telas em 6 resoluções (1920, 1440, 1366, 768, 390 e 360 px); spec, plano e tarefas em
`specs/018-ui-layout-alignment/`.

## Decisões do usuário

| Código | Decisão                                                                                                                                                                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1     | Largura administrativa de no máximo 90rem (`--canal-width-admin`, o único token de largura novo); leitura e formulário com a largura do próprio tipo                                         |
| D2     | No backoffice o documento rola, com barra do topo e menu fixos; sem rolagem interna da área de conteúdo                                                                                      |
| D3     | Detalhe: tratativa numa coluna ao lado das abas em telas largas e compacta acima delas em tablet e celular; abas sem paginação em desktop                                                    |
| —      | Telas administrativas de leitura alinhadas ao início da moldura, com 72ch                                                                                                                    |
| D4     | Botão principal com largura automática; a largura toda só no celular (`FormActions`)                                                                                                         |
| D5     | Padrões repetidos viram componentes da lib (seção, lista de dados, aviso, erro com "Tentar de novo") e um único utilitário de texto oculto                                                   |
| D6     | Contador "123 / 5.000" (`CharCounter`; o leitor de tela ouve "123 de 5.000 caracteres")                                                                                                      |
| D7     | Usuários numa tabela de dados                                                                                                                                                                |
| D8     | Menu lateral de 256 px (token do Material `sidenav container-width`)                                                                                                                         |
| D9     | Nome do backoffice com reticências na barra do celular                                                                                                                                       |
| D10    | `check:styles` conferindo larguras                                                                                                                                                           |
| D11    | Menu em gaveta até 1023 px; o menu lateral fixo só aparece a partir de 1024 px (`breakpoint-nav-drawer` = 1023.98px, constante única em `projects/backoffice/src/app/layout/breakpoints.ts`) |

## Causas corrigidas

- **Topo cortado (P1):** o `mat-sidenav-content` tinha `height: 100%` (Material) mais o padding da página, dentro de um
  `mat-sidenav-container` com `overflow: hidden`: 48 px a mais, escondidos, que o foco do teclado podia rolar. Agora
  quem rola é o documento; o contêiner e a área de conteúdo não têm altura nem `overflow`.
- **Tela nova aberta no meio (P3):** `scrollPositionRestoration: 'top'` rola a janela, mas quem rolava era a área de
  conteúdo. Com o documento rolando, o Router volta a funcionar sem código novo.
- **Rolagem horizontal dupla na caixa (P4):** o texto oculto do prazo (`position: absolute`, sem ancestral posicionado)
  escapava do recorte da região da tabela e esticava a área rolável. Utilitário único `.canal-visually-hidden` com
  `inset-inline-start: 0` e regiões de tabela com `position: relative`.
- **Abas escondidas (P2):** o grupo de abas tinha `max-width: 72ch`. Agora a grade do detalhe usa a área toda; as abas
  têm o espaçamento compacto do canal (`space-0625`, sem a largura mínima de 90 px do Material) e somam cerca de 700 px.
- **Conteúdo à esquerda e larguras diferentes (P5 a P7):** não havia contêiner de página; cada tela punha `max-width`
  em elementos soltos, sem centralizar. Agora `PageContainer` em toda página.
- **Corpo da aba rolando 4 px (P10):** a área de toque do último botão do Material (48 px num botão de 40 px) passava do
  fim do corpo. O corpo da aba tem `display: flow-root` e `space-050` embaixo.

## Medições antes e depois (captura e sonda nas 6 resoluções)

| Medida                                                                | Antes                                    | Depois                                                                                                                          |
| --------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Portal 1920 px: vazio à esquerda / à direita do conteúdo              | 16 / 1.264 a 1.333 px                    | 636 / 636 a 723 px (centralizado na coluna de 72ch)                                                                             |
| Portal 1440 px: vazio à esquerda / à direita                          | 16 / 800 a 853 px                        | 396 / 396 a 483 px                                                                                                              |
| Campo mais largo (relato e acompanhamento, 1920 px)                   | 1.888 px                                 | 647 px (largura da coluna)                                                                                                      |
| Revisão: largura da descrição (1920 px)                               | 1.223 px                                 | 647 px                                                                                                                          |
| Backoffice: telas com topo escondido (`overflow: hidden`)             | 16 a 17 por resolução                    | 0                                                                                                                               |
| Backoffice: telas com a área de conteúdo rolando por dentro           | 11 a 14 por resolução                    | 0 (uma rolagem só, a do documento)                                                                                              |
| Rolagem da nova tela depois de navegar de uma tela rolada             | 539 a 1.271 px                           | 0 nas 6 resoluções                                                                                                              |
| Caixa em 768, 390 e 360 px: rolagem horizontal fora da tabela         | 114 a 522 px                             | 0 (só a região da tabela rola)                                                                                                  |
| Detalhe: abas atrás das setas de paginação                            | 321 px escondidos em todas as resoluções | 0 em 768 a 1920 px (a paginação do Material continua no celular)                                                                |
| Corpo das abas Mensagens, Notas e Identidade rolando por dentro       | 4 px                                     | 0                                                                                                                               |
| Triagem em 1366 / 1440 px: rolagem horizontal da tabela               | 183 / 109 px                             | 0 / 0                                                                                                                           |
| Rolagem horizontal do documento                                       | 0                                        | 0                                                                                                                               |
| Detalhe entre 960 e 1023 px (D11, sonda em 960, 1000, 1023 e 1024 px) | menu fixo e abas paginando               | gaveta, área do detalhe com 928 a 991 px, abas (699 px) sem paginação; a 1024 px menu fixo, área com 736 px, abas sem paginação |

Screenshots e medições ficam fora do repositório (pasta da auditoria): `antes/` e `depois/`, com o mesmo nome por rota e
resolução.

## Bundle inicial

| App        | Antes                              | Depois                | Diferença                                                                                        |
| ---------- | ---------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------ |
| Portal     | 420,23 kB (104,65 kB transferidos) | 422,15 kB (105,03 kB) | +1,92 kB (+0,38 kB transferidos): `PageContainer`, coluna do `App`, tokens e utilitários do tema |
| Backoffice | 392,92 kB (102,02 kB)              | 393,34 kB (102,13 kB) | +0,42 kB (o `Shell` já é sob demanda)                                                            |

Uma primeira versão exportava todos os componentes de layout pela entrada `@canal/shared/layout`: o `App` do portal
levou junto o botão do Material que o `LoadError` importa (+6,75 kB). A entrada ficou só com o `PageContainer`; os
padrões de tela estão no barril `@canal/shared`.

## Verificação automática

| Verificação                                                                                      | Como                                                                                     |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| Coluna centralizada do portal, alinhada com barra do topo e rodapé                               | `e2e/portal/page-layout.spec.ts`                                                         |
| Campos dentro da coluna e contador "N / limite"                                                  | `e2e/portal/page-layout.spec.ts`                                                         |
| Botão principal com largura automática acima de 600 px e cheio no celular                        | `e2e/portal/page-layout.spec.ts`                                                         |
| Documento rolando, cabeçalho e menu fixos, menu de 256 px                                        | `e2e/backoffice/page-layout.spec.ts`                                                     |
| Nova tela no topo nas 6 resoluções                                                               | `e2e/backoffice/page-layout.spec.ts`                                                     |
| Topo do conteúdo e do menu nunca escondido (foco na última aba)                                  | `e2e/backoffice/page-layout.spec.ts`                                                     |
| Caixa sem rolagem horizontal fora da tabela (390 e 768 px)                                       | `e2e/backoffice/page-layout.spec.ts`                                                     |
| Abas sem paginação em 1024, 1366, 1440 e 1920 px; tratativa ao lado em 1440 e acima em 768       | `e2e/backoffice/page-layout.spec.ts`                                                     |
| Corpo das abas sem rolagem interna; triagem sem rolagem a 1366 e 1440 px                         | `e2e/backoffice/page-layout.spec.ts`                                                     |
| Rolagem horizontal do documento e de qualquer elemento do conteúdo (fora das regiões permitidas) | `expectNoHorizontalScroll` (`e2e/support/layout.ts`), usado pelos testes de refluxo      |
| Largura literal no código                                                                        | `npm run check:styles` (exceções: indicador da ajuda e largura mínima do gráfico mensal) |

## Fora do escopo ou pendente

- No celular, a faixa de abas do detalhe pagina (comportamento do Material para telas estreitas) e as tabelas rolam
  dentro da própria região (padrão `DataTable`).
- O painel com dois cartões ocupa só o começo da moldura administrativa em 1920 px (a grade é `auto-fill`, como no
  design system do `Dashboard`).
- Os campos de data dos relatórios seguem o idioma do navegador (`input type=date` nativo).
