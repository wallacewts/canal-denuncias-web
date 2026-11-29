# Feature Specification: Layouts compartilhados e alinhamento das telas ao design system

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-29

**Status**: Draft

**Input**: auditoria global de UI/UX pedida pelo usuário em 2026-11-29 (conteúdo concentrado à esquerda, containers com
largura inadequada, formulários com a largura toda, desalinhamentos e espaçamentos inconsistentes, hierarquia fraca,
rolagem interna desnecessária, conteúdo cortado ou inacessível, páginas do mesmo tipo com visual diferente). O
diagnóstico aprovado (problemas P1 a P16, com medições e screenshots nas seis resoluções) e as decisões D1 a D10 do
usuário são requisitos desta spec. O design system existente (`docs/design-system/`) é a referência oficial e é
preservado: a mudança corrige a implementação para usar os padrões que já existem, acrescenta só o que falta de layout
(contêiner de página, larguras por tipo de página e estrutura de rolagem) e documenta tudo no próprio design system.
Não há tarefa correspondente em `docs/tarefas/`: a origem é o pedido do usuário.

## Decisões do usuário (valem como requisito)

- **D1**: largura máxima de 90rem só nas telas de lista e tabela (caixa, triagem, auditoria, usuários, relatórios,
  painel e detalhe). Telas de leitura e de formulário usam a largura do próprio tipo.
- **D2**: no backoffice o documento rola; barra do topo e menu lateral ficam fixos. Some a rolagem interna da área de
  conteúdo, e trocar de tela volta ao topo.
- **D3**: no detalhe da denúncia, o bloco da tratativa vira coluna lateral ao lado das abas em telas largas; em tablet
  e celular fica acima das abas, compacto. As abas nunca ficam paginadas em largura de desktop.
- **Telas administrativas de leitura** (configurações, perfil, pedidos de identidade): alinhadas ao início da área de
  conteúdo, com a largura de leitura (recomendação do diagnóstico aceita).
- **D4**: botão principal com largura automática; largura toda só no celular.
- **D5**: os padrões repetidos viram componentes da lib: seção, lista de dados, aviso, erro com "Tentar de novo" e um
  único utilitário de texto oculto.
- **D6**: contador de caracteres único no formato "123 / 5.000".
- **D7**: usuários numa tabela de dados, como a caixa e a auditoria.
- **D8**: menu lateral com 256 px.
- **D11** (depois da implementação): o menu é gaveta até 1023 px; o menu lateral fixo só aparece de 1024 px para cima.
- **D9**: nome do backoffice na barra do topo, no celular, cortado com reticências.
- **D10**: o `check:styles` passa a conferir as larguras.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Estrutura global: três layouts, larguras por tipo de página e uma única rolagem (Priority: P1)

Quem usa o portal ou o backoffice vê o conteúdo centralizado numa coluna com a largura adequada ao tipo de página
(institucional, formulário ou administrativo), em qualquer resolução. No backoffice, a página rola como um documento,
a barra do topo e o menu ficam visíveis, nada do topo do conteúdo fica escondido, e cada tela nova abre no topo.

**Why this priority**: é a causa estrutural de P1, P3, P4, P5 e P6 (os de severidade alta e média) e a base de todas
as páginas. Sem ela, cada página continua resolvendo a largura sozinha.

**Independent Test**: medir em 1920, 1440, 1366, 768, 390 e 360 px: conteúdo centralizado (vazio à esquerda e à
direita equivalentes no portal); nenhum contêiner com rolagem escondida; uma só barra de rolagem vertical (a do
documento) no backoffice; depois de rolar uma tela longa e navegar pelo menu, a nova tela abre no topo; nenhuma
rolagem horizontal fora das regiões de tabela e do gráfico.

**Acceptance Scenarios**:

1. **Given** qualquer página do portal numa tela de 1440 px, **When** ela abre, **Then** o conteúdo fica numa coluna
   centralizada com a largura de leitura do design system, alinhada com a barra do topo e com o rodapé.
2. **Given** uma etapa do envio de denúncia em 1920 px, **When** ela abre, **Then** nenhum campo é mais largo que a
   coluna do formulário.
3. **Given** uma tela do backoffice com conteúdo mais alto que a janela, **When** a pessoa rola, **Then** quem rola é
   o documento, a barra do topo e o menu continuam visíveis e não existe outra barra de rolagem vertical na área de
   conteúdo.
4. **Given** uma tela do backoffice rolada até o fim, **When** a pessoa abre outra tela pelo menu, **Then** a nova
   tela abre no topo, com o título visível.
5. **Given** o foco do teclado indo até um elemento abaixo da dobra, **When** o navegador rola até ele, **Then**
   nenhum trecho do topo do conteúdo ou do menu fica escondido sem forma de voltar.
6. **Given** a caixa de denúncias em 390 px, **When** a tabela é mais larga que a tela, **Then** só a região da tabela
   rola na horizontal; a página e a área de conteúdo não rolam.
7. **Given** uma tela do backoffice numa largura menor que a do menu lateral fixo (gaveta), **When** a pessoa abre o
   menu, **Then** ele aparece por cima do conteúdo, visível mesmo com a página rolada.
8. **Given** o celular (390 e 360 px), **When** o backoffice abre, **Then** a barra do topo fica numa linha, com o
   nome cortado com reticências e "Sair" visível.

---

### User Story 2 - Padrões comuns da lib (seção, lista de dados, aviso, erro, ações e texto oculto) (Priority: P1)

As telas usam os mesmos componentes para título de seção, lista de dados, aviso, erro com "Tentar de novo", barra de
ações de formulário e texto visualmente oculto, com o mesmo ritmo vertical e a mesma hierarquia (título de seção mais
forte que o rótulo de uma lista).

**Why this priority**: resolve P11, P12 e P13 (espaçamento, hierarquia e botão principal) na origem e evita que cada
tela volte a copiar CSS.

**Independent Test**: inspecionar as telas que usam cada padrão: mesmo espaçamento entre seções, títulos de seção
iguais, rótulos de lista em peso menor que o título, botão principal com largura automática acima de 600 px e com a
largura toda abaixo disso, texto oculto que não cria rolagem.

**Acceptance Scenarios**:

1. **Given** uma página com várias seções, **When** ela abre, **Then** todas as seções têm o mesmo título (h2) e o
   mesmo espaço entre elas.
2. **Given** uma lista de dados (termo e valor), **When** ela aparece, **Then** o termo tem peso menor que o título da
   seção e o mesmo espaçamento em todas as telas.
3. **Given** um aviso fixo (privacidade, retenção, notas internas, metadados de anexos), **When** ele aparece, **Then**
   usa o mesmo componente, com o tom neutro ou de atenção do design system.
4. **Given** uma leitura que falha com "Tentar de novo", **When** o erro aparece, **Then** o bloco é o mesmo em todas
   as telas, anunciado como alerta.
5. **Given** a barra de ações de um formulário, **When** a tela tem mais de 600 px, **Then** o botão principal tem
   largura automática; abaixo de 600 px, os botões ocupam a largura toda.
6. **Given** um texto só para leitor de tela dentro de uma região com rolagem, **When** a página abre, **Then** ele
   não aumenta a área rolável de nenhum contêiner.

---

### User Story 3 - Portal: páginas institucionais, consulta, acompanhamento e envio (Priority: P2)

O denunciante vê todas as páginas do portal no mesmo padrão: coluna centralizada, campos com a largura da coluna,
contador de caracteres no mesmo formato e o mesmo espaçamento.

**Why this priority**: o portal é a porta do denunciante (P5, P6, P7, P11 e P13 no portal).

**Independent Test**: percorrer início, consulta, acompanhamento, as sete etapas, o protocolo, privacidade, ajuda e
página não encontrada nas seis resoluções e comparar com as medições do diagnóstico.

**Acceptance Scenarios**:

1. **Given** a etapa "Relato" em 1920 px, **When** ela abre, **Then** a descrição e os campos opcionais têm a largura
   da coluna, e cada contador aparece como "0 / 10.000" (ou o limite do campo).
2. **Given** o acompanhamento, **When** ele abre, **Then** mensagens, aviso de metadados, formulário e orientação ficam
   na mesma coluna, com o vão sob o título igual ao das outras páginas e o botão "Enviar mensagem" com largura
   automática acima de 600 px.
3. **Given** a consulta, **When** ela abre, **Then** o formulário fica na coluna centralizada e o botão "Consultar"
   tem largura automática acima de 600 px.
4. **Given** a revisão, **When** ela abre, **Then** os dados aparecem em listas de dados iguais, sem linha mais larga
   que a coluna.

---

### User Story 4 - Backoffice: detalhe da denúncia sem abas escondidas e tratativa ao lado (Priority: P2)

Quem trata uma denúncia vê a tratativa numa coluna ao lado das abas em telas largas (e compacta acima delas em tablet
e celular), e todas as abas visíveis sem setas de paginação em largura de desktop.

**Why this priority**: P2 (abas Identidade e Conflitos escondidas) e P9 (tratativa ocupando a primeira dobra).

**Independent Test**: abrir o detalhe com a Gestora (sete abas) em 1920, 1440, 1366 e 1024 px: nenhuma seta de
paginação; em 768, 390 e 360 px, tratativa compacta acima das abas.

**Acceptance Scenarios**:

1. **Given** o detalhe com sete abas em 1366 px ou mais, **When** ele abre, **Then** a tratativa fica numa coluna ao
   lado das abas e todas as abas aparecem sem paginação.
2. **Given** o detalhe entre 1024 e 1365 px, **When** ele abre, **Then** a tratativa fica acima das abas, em grade
   compacta, e as abas aparecem sem paginação.
3. **Given** o detalhe em tablet ou celular, **When** ele abre, **Then** a tratativa fica acima das abas, compacta, e
   a faixa de abas pode paginar (comportamento do Material para telas estreitas).
4. **Given** qualquer aba, **When** ela abre, **Then** o corpo da aba não tem rolagem interna própria.

---

### User Story 5 - Backoffice: listas, leitura e entrada no mesmo padrão (Priority: P3)

Caixa, triagem, auditoria, relatórios, painel e usuários usam a largura administrativa (até 90rem); usuários passa a
ser uma tabela de dados. Configurações, perfil e pedidos de identidade usam a largura de leitura, alinhados ao início.
Entrada, código e primeiro acesso usam o mesmo contêiner estreito centralizado.

**Why this priority**: P7, P8, P12, P15 e P16; consistência entre páginas do mesmo tipo.

**Independent Test**: percorrer as rotas do backoffice nas seis resoluções e comparar com as medições do diagnóstico.

**Acceptance Scenarios**:

1. **Given** a triagem em 1366 e 1440 px, **When** ela abre, **Then** a tabela cabe sem rolagem horizontal (menu de
   256 px).
2. **Given** a tela de usuários, **When** ela abre, **Then** as pessoas aparecem numa tabela de dados com nome,
   e-mail, situação, perfis, último acesso e ações, com as mesmas ações, permissões e mensagens de hoje.
3. **Given** a tela de configurações em 1920 px, **When** ela abre, **Then** o conteúdo usa a largura de leitura,
   alinhado ao início da área de conteúdo, com o mesmo ritmo entre os parâmetros.
4. **Given** a ação principal de uma página (Exportar CSV, Cadastrar pessoa), **When** a página abre, **Then** ela
   fica no cabeçalho da página, no mesmo lugar em todas as telas.

---

### Edge Cases

- Zoom de 200% (janela de 1280 px vira 640 px) e 320 px: nenhuma barra rola na horizontal; a toolbar do portal quebra
  linha; a do backoffice corta o nome com reticências.
- Aviso de expiração da sessão do backoffice (faixa abaixo da barra do topo): fica fixo junto da barra e o menu
  lateral começa abaixo dele, sem cobrir nada.
- Menu lateral mais alto que a janela: só o menu rola (é navegação, não conteúdo).
- Diálogos e listas de opções (`mat-select`) continuam posicionados certo com o documento rolando.
- Tema escuro: os novos componentes usam só papéis do Material e tokens do canal.
- Telas em estado de carregamento, vazio e erro mantêm o mesmo contêiner.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: O tema DEVE expor como propriedades CSS as larguras já documentadas em `tokens.json` (leitura 65ch,
  conteúdo 72ch, formulário estreito 28rem, formulário médio 32rem, primeiro acesso 36rem) e uma única largura nova, a
  administrativa (90rem).
- **FR-002**: A lib DEVE ter um contêiner de página único, com as variantes por tipo de página (leitura, estreita,
  primeiro acesso, administrativa e cheia) e o alinhamento (centro ou início).
- **FR-003**: O portal DEVE mostrar toda página numa coluna centralizada com a largura de conteúdo (72ch), com a barra
  do topo e o rodapé alinhados à mesma coluna.
- **FR-004**: As etapas do envio, a revisão, o protocolo, a consulta e o acompanhamento NÃO DEVEM ter campo ou bloco
  mais largo que a coluna.
- **FR-005**: O backoffice DEVE rolar pelo documento, com a barra do topo (e o aviso de expiração) fixa e o menu
  lateral fixo de 256 px em telas a partir de 1024 px (até 1023 px, gaveta; decisão do usuário depois da implementação); abaixo disso, o menu é gaveta sobreposta, visível com a página
  rolada.
- **FR-006**: Nenhum ancestral do conteúdo DEVE ter altura fixa com `overflow: hidden` que esconda conteúdo; o topo do
  conteúdo e do menu NÃO DEVE poder ficar escondido.
- **FR-007**: Trocar de tela no backoffice DEVE abrir a nova tela no topo.
- **FR-008**: As telas do backoffice DEVEM usar a largura administrativa (até 90rem, centralizada); as telas de leitura
  usam a largura de conteúdo (72ch) alinhada ao início; entrada, código e primeiro acesso usam o contêiner estreito ou
  de primeiro acesso, centralizado.
- **FR-009**: A lib DEVE ter os componentes de seção (h2 com ações opcionais), lista de dados (empilhada ou em duas
  colunas), aviso (neutro ou de atenção), erro com "Tentar de novo" e barra de ações de formulário; o tema DEVE ter um
  único utilitário de texto oculto que não cria rolagem. As telas DEVEM usar esses componentes no lugar das cópias
  locais.
- **FR-010**: O botão principal das barras de ações DEVE ter largura automática; abaixo de 600 px, os botões da barra
  ocupam a largura toda.
- **FR-011**: Todo contador de caracteres DEVE usar o formato "N / limite" (números com separador de milhar), no mesmo
  lugar (abaixo do campo), mantendo os limites e validadores de hoje.
- **FR-012**: O detalhe da denúncia DEVE mostrar a tratativa ao lado das abas quando a área do detalhe comportar as
  abas sem paginação e a coluna da tratativa; senão, acima das abas, em grade compacta. As abas NÃO DEVEM paginar em
  telas de desktop (1024 px ou mais).
- **FR-013**: O corpo das abas NÃO DEVE ter rolagem interna própria.
- **FR-014**: A tela de usuários DEVE usar o padrão de tabela de dados (região com rolagem horizontal própria,
  `caption`, cabeçalhos de coluna), com as mesmas ações e permissões de hoje.
- **FR-015**: A ação principal da página (exportar, cadastrar, sair do acompanhamento) DEVE ficar no cabeçalho da
  página (`PageHeader`), à direita do título em telas largas e abaixo dele em telas estreitas.
- **FR-016**: A barra do topo do backoffice DEVE ficar numa linha no celular, com o nome cortado com reticências.
- **FR-017**: O `check:styles` DEVE reprovar largura literal (`width`, `min-width`, `max-width` e equivalentes lógicos)
  onde há token de largura, com a lista de exceções documentada.
- **FR-018**: O design system DEVE documentar os tipos de página, o contêiner, as larguras, a estrutura de rolagem e os
  novos componentes da lib, e `tokens.json` DEVE listar as larguras como propriedades CSS.
- **FR-019**: Os e2e DEVEM medir largura e centralização, rolagem (documento e elemento que rola), volta ao topo,
  ausência de topo cortado e as abas do detalhe sem paginação.
- **FR-020**: Funcionalidades, regras de negócio, validações, contratos de API, permissões, rotas, textos de regra e
  testes existentes DEVEM continuar iguais; nenhuma biblioteca nova.

### Key Entities

- **Tipo de página**: institucional, formulário ou administrativo (lista, leitura ou entrada); define a largura do
  contêiner e o alinhamento.
- **Largura de página**: token do tema (`--canal-width-*` e `--canal-content-max-width`).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: No portal, em 1920 e 1440 px, a diferença entre o vazio à esquerda e à direita do conteúdo fica abaixo
  de 32 px em todas as rotas (hoje: até 1.317 px de vazio só à direita).
- **SC-002**: Nenhum campo do portal passa de 72ch de largura em nenhuma resolução (hoje: 1.888 px no relato e no
  acompanhamento em 1920 px).
- **SC-003**: Zero contêineres com conteúdo escondido por `overflow: hidden` no backoffice (hoje: 48 px em todas as
  rotas).
- **SC-004**: Depois de navegar de uma tela rolada, a nova tela abre com a rolagem em 0 nas seis resoluções (hoje: 539
  a 1.271 px).
- **SC-005**: Zero rolagem horizontal fora das regiões de tabela e do gráfico em todas as rotas e resoluções (hoje: a
  área de conteúdo da caixa rola 114 a 522 px).
- **SC-006**: Zero abas escondidas atrás de setas de paginação no detalhe em 1024, 1366, 1440 e 1920 px (hoje: 321 px
  escondidos em todas as resoluções).
- **SC-007**: A triagem cabe sem rolagem horizontal em 1366 e 1440 px (hoje: 183 e 109 px).
- **SC-008**: Todas as suítes existentes (unitários, e2e no simulador, axe em claro e escuro, refluxo em 320 px e zoom
  de 200%) continuam verdes; o bundle inicial de cada app não cresce mais de 2 kB.

## Assumptions

- A coluna de conteúdo do portal (72ch) serve às páginas institucionais e aos formulários; o texto corrido dentro dela
  continua limitado a 65ch onde já era.
- "Desktop" é 1024 px ou mais. Até 1023 px o menu é gaveta (decisão do usuário), e a área do detalhe ganha a largura do
  menu: a faixa de abas também não pagina entre 960 e 1023 px.
- A coluna lateral da tratativa aparece quando a área do detalhe tem pelo menos 66rem (medida com as sete abas da
  Gestora e o espaçamento compacto das abas).
- Rótulos e textos de interface não mudam, exceto o formato dos contadores (D6).
- O e2e real (contra a API) não precisa rodar nesta feature.
