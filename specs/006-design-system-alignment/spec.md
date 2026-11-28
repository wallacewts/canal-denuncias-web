# Feature Specification: Design system aplicado aos dois apps

**Feature Branch**: `main` (sem branch de feature, por decisão do usuário)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Etapa 13 do backlog do front, "Design system" (`docs/tarefas/13-design-system.md`): DSYS-02 a DSYS-07, nessa
ordem. DSYS-01 já foi feito (o design system está em `docs/design-system/`). Os critérios de aceite dessas tarefas valem
como requisitos. Problemas de base levantados: a borda `outline-variant` não atinge 3:1 sobre a superfície; o código
pede `font-weight: 600`, que não está no bundle (o navegador desenha 700); e o tema recebe uma única paleta, então o
terciário é igual ao primário e os tons de status "sucesso" e "informação" têm a mesma cor. DSYS-05 e DSYS-06 ajustam
ao padrão as telas já entregues nas features 002 a 005; DSYS-07 atualiza `docs/design-system/` depois das correções.
Não depende da API.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Bordas que delimitam conteúdo são visíveis (Priority: P1)

Uma pessoa com baixa visão abre o acompanhamento no portal (ou uma tela do backoffice com cartões) e consegue ver onde
cada cartão de mensagem começa e termina, em tema claro e escuro. Hoje a borda desses cartões tem 1,62:1 sobre o
fundo no tema claro e cerca de 2:1 no escuro, abaixo dos 3:1 exigidos para limites de componentes (WCAG 1.4.11).

**Why this priority**: é uma falha de acessibilidade conhecida em telas já entregues (DSYS-02), e as demais correções
reaproveitam o mesmo token de borda.

**Independent Test**: abrir o acompanhamento com mensagens, uma tela placeholder do backoffice e a lista da equipe, em
tema claro e escuro, e conferir por teste automatizado que a cor da borda dos cartões tem pelo menos 3:1 sobre a
superfície em que o cartão está, nos quatro temas.

**Acceptance Scenarios**:

1. **Given** o acompanhamento com mensagens da equipe e do denunciante, **When** a pessoa vê a lista em tema claro ou
   escuro, **Then** a borda de cada cartão tem pelo menos 3:1 sobre a superfície da página e sobre o fundo do cartão.
2. **Given** uma tela ainda não implementada do backoffice (placeholder) e a lista da equipe, **When** abertas em tema
   claro ou escuro, **Then** a borda do cartão tem pelo menos 3:1 sobre a superfície.
3. **Given** os quatro temas (portal claro, portal escuro, backoffice claro, backoffice escuro), **When** a verificação
   automatizada lê as cores calculadas no navegador, **Then** ela falha se a borda do canal ficar abaixo de 3:1 sobre a
   superfície em qualquer um deles.
4. **Given** um divisor puramente decorativo (que não delimita um controle nem um conteúdo), **When** ele usa a borda de
   baixo contraste, **Then** isso está documentado no design system como uso decorativo, e é o único uso permitido.

---

### User Story 2 - Pesos de fonte que existem no bundle (Priority: P2)

Quem lê um termo de lista (por exemplo, "Protocolo", "Situação") ou a etapa atual do assistente vê o peso de fonte que o
design system define, e não um peso sintetizado ou trocado pelo navegador. Nenhuma tela pede um peso de fonte que não
foi empacotado.

**Why this priority**: hoje o resultado visual é o mesmo (o navegador desenha 700), mas o código diz uma coisa e a tela
mostra outra; sem uma checagem, um peso novo fora do bundle pode entrar a qualquer momento (DSYS-03).

**Independent Test**: procurar pesos de fonte em todo o código dos apps e da lib e conferir que só aparecem 400, 500 e
700; incluir um peso 600 de propósito e conferir que a checagem automática reprova.

**Acceptance Scenarios**:

1. **Given** o código dos dois apps e da lib, **When** procurados os pesos de fonte, **Then** nenhum é diferente de 400,
   500 ou 700.
2. **Given** termos de lista e a etapa atual do assistente, **When** exibidos, **Then** usam o peso decidido e
   documentado no design system (o mesmo em todas as telas).
3. **Given** uma mudança que pede um peso fora de 400, 500 e 700, **When** a checagem automática roda (no CI e
   localmente), **Then** ela reprova e diz onde está o peso.

---

### User Story 3 - Status distinguíveis pela cor, sem depender dela (Priority: P1)

Quem acompanha uma denúncia ou gere a equipe vê os status ("Em análise", "Concluída", "Aguardando sua resposta",
"Ativa", "Bloqueada", "Desativada"...) com cores diferentes para cada tom (neutro, informação, sucesso, atenção e
perigo), com texto legível sobre o fundo e o significado sempre escrito.

**Why this priority**: hoje sucesso e informação têm exatamente a mesma cor, e atenção fica muito próxima de
informação no portal; a cor deixa de reforçar o status (DSYS-04). É a base visual das telas de denúncia das próximas
etapas.

**Independent Test**: conferir por teste automatizado, nos quatro temas, que os cinco tons de status têm fundos
diferentes entre si (com diferença perceptível) e que cada par fundo + texto passa de 4,5:1; rodar a verificação
automática de acessibilidade nas telas com status.

**Acceptance Scenarios**:

1. **Given** os cinco tons de status, **When** exibidos em qualquer um dos quatro temas, **Then** cada tom tem um fundo
   diferente dos outros quatro, com diferença perceptível entre quaisquer dois deles.
2. **Given** cada tom de status, **When** medido o contraste entre o texto e o fundo, **Then** passa de 4,5:1 nos quatro
   temas, verificado por teste automatizado e pela verificação automática de acessibilidade.
3. **Given** uma pessoa que não distingue cores, **When** vê um status, **Then** entende o significado pelo texto, sem
   precisar da cor (WCAG 1.4.1).
4. **Given** os avisos de tempo que hoje usam a cor de sucesso (aviso de expiração da sessão da equipe), **When** a cor
   de sucesso muda, **Then** o aviso usa a cor de atenção, coerente com o significado.
5. **Given** o bundle inicial dos dois apps, **When** medido depois da mudança, **Then** o do portal não cresce além do
   necessário e o crescimento fica justificado no plano.

---

### User Story 4 - Telas do portal no padrão (Priority: P2)

O denunciante percorre início, nova denúncia (todas as etapas e a revisão), protocolo gerado, consulta, acompanhamento,
mensagens e saída, e encontra o mesmo visual e a mesma voz em todas, em tema claro e escuro, em celular estreito e com
zoom de 200%.

**Why this priority**: aplica as correções das histórias 1 a 3 e o restante do design system às telas públicas
(DSYS-05); depende delas.

**Independent Test**: percorrer as telas do portal com o simulador em tema claro e escuro, rodar a verificação
automática de acessibilidade em cada uma, conferir 320 px e zoom de 200% sem rolagem horizontal e conferir que a
checagem automática de estilos não encontra cor, espaço, raio ou peso fora do design system.

**Acceptance Scenarios**:

1. **Given** cada tela do portal, **When** a checagem automática de estilos roda, **Then** não encontra cor, espaço, raio
   ou peso de fonte que não venha do design system.
2. **Given** cada tela do portal, **When** a verificação automática de acessibilidade roda em tema claro e em tema
   escuro, **Then** não há violação séria ou crítica.
3. **Given** cada tela do portal, **When** vista em 320 px e com zoom de 200%, nos dois esquemas de cor, **Then** não há
   rolagem horizontal.
4. **Given** os textos das telas do portal, **When** revisados contra a voz documentada, **Then** seguem as regras
   (português simples, "você", botões com verbo, erros com o que aconteceu e o que fazer).
5. **Given** as regras de privacidade do portal, **When** a feature termina, **Then** nada mudou na URL, no
   armazenamento do navegador, no console nem na política de segurança de conteúdo, e as guardas automáticas de
   privacidade continuam passando.

---

### User Story 5 - Telas do backoffice no padrão (Priority: P2)

A pessoa da equipe passa pela entrada (login e código), primeiro acesso (senha, autenticador, códigos), telas
protegidas (estrutura, menu, acesso negado), avisos de expiração, "Meu perfil" e "Usuários e perfis", e encontra o
mesmo visual e a mesma voz, em tema claro e escuro, em tela estreita e com zoom de 200%.

**Why this priority**: aplica as correções às telas da equipe (DSYS-06); depende das histórias 1 a 3.

**Independent Test**: percorrer as telas do backoffice com o simulador em tema claro e escuro, rodar a verificação
automática de acessibilidade em cada uma, conferir 320 px e zoom de 200% sem rolagem horizontal e conferir a checagem
automática de estilos.

**Acceptance Scenarios**:

1. **Given** cada tela do backoffice, **When** a checagem automática de estilos roda, **Then** não encontra cor, espaço,
   raio ou peso de fonte que não venha do design system.
2. **Given** cada tela do backoffice (incluindo os avisos de expiração e os diálogos da equipe), **When** a verificação
   automática de acessibilidade roda em tema claro e escuro, **Then** não há violação séria ou crítica.
3. **Given** cada tela do backoffice, **When** vista em 320 px e com zoom de 200%, nos dois esquemas de cor, **Then**
   não há rolagem horizontal.
4. **Given** os textos das telas do backoffice, **When** revisados contra a voz documentada, **Then** seguem as regras.
5. **Given** a sessão da equipe, as permissões e a política de segurança de conteúdo, **When** a feature termina,
   **Then** nada mudou no comportamento delas, e os testes de sessão, permissões e escrita de outra origem continuam
   passando.

---

### User Story 6 - Design system atualizado (Priority: P3)

Quem cria uma tela nova (pessoa ou agente) consulta `docs/design-system/` e encontra os tokens novos (borda do canal,
paleta terciária, cor de atenção, escala de espaço usada no código), os valores de contraste medidos nos quatro temas e
os componentes com as cores novas, sem as notas de falha que deixaram de valer.

**Why this priority**: fecha a etapa (DSYS-07); sem ela, a próxima tela copiaria os problemas antigos.

**Independent Test**: ler `tokens.json`, o `README.md` e os componentes afetados e conferir os tokens novos, os
contrastes medidos e a ausência das notas de falha; abrir os `preview.html` afetados e conferir as cores novas.

**Acceptance Scenarios**:

1. **Given** `tokens.json`, **When** consultado, **Then** tem a borda do canal, a paleta terciária, a cor de atenção e os
   valores de contraste medidos nos quatro temas, iguais aos que os testes medem.
2. **Given** o `README.md` do design system, **When** lido, **Then** não tem mais a "falha conhecida" de contraste, a
   nota de `font-weight: 600` nem a nota de terciário igual ao primário, e o status tem as cores novas de cada tom.
3. **Given** os componentes afetados (status, mensagens, placeholder, avisos de expiração, progresso do assistente,
   comprovante do protocolo), **When** abertos os `preview.html`, **Then** mostram as cores e pesos novos.

---

### Edge Cases

- **Cartão sobre fundo que não é a superfície da página**: os cartões de mensagem da equipe têm fundo próprio
  (superfície de contêiner); a borda precisa de 3:1 também contra esse fundo, não só contra a página.
- **Tema escuro forçado pelo sistema durante o uso**: claro ou escuro segue o sistema da pessoa; trocar no meio do uso
  não pode deixar borda, status ou foco abaixo dos contrastes exigidos.
- **Componentes do Material que usam a borda de baixo contraste por padrão** (cartão com contorno, divisores): os que
  delimitam conteúdo passam a usar a borda do canal; divisores decorativos podem manter a borda de baixo contraste.
- **Fontes de ícones com faixa de pesos**: a fonte de ícones do backoffice declara uma faixa de pesos no próprio
  arquivo de fonte; isso não é um peso pedido por uma tela e não pode ser reprovado pela checagem de pesos.
- **Valores fora da escala de espaço** (ajustes finos, como a margem negativa de um formulário ou o espaçamento das
  letras do código do autenticador): ou passam a usar um valor da escala, ou viram exceção nomeada e documentada no
  design system; nunca ficam soltos.
- **Status desconhecido** vindo da API: continua aparecendo com o tom padrão e o texto, como hoje.
- **Zoom de 200% em tema escuro**: a mesma regra de "sem rolagem horizontal" vale nos dois esquemas.

## Requirements _(mandatory)_

### Functional Requirements

**Bordas (DSYS-02)**

- **FR-001**: O design system DEVE ter um token de borda do canal com contraste de pelo menos 3:1 sobre a superfície da
  página e sobre as superfícies de contêiner em que há cartões, nos quatro temas.
- **FR-002**: Toda borda que delimita um conteúdo ou controle (cartões de mensagem do acompanhamento, cartão do
  placeholder, cartões da equipe e qualquer outro uso encontrado no levantamento) DEVE usar o token de borda do canal.
- **FR-003**: A borda de baixo contraste (`outline-variant`) só DEVE aparecer como divisor decorativo, documentado como
  tal no design system.
- **FR-004**: Um teste automatizado DEVE falhar se o contraste da borda do canal sobre a superfície ficar abaixo de 3:1
  em qualquer um dos quatro temas, lendo as cores calculadas no navegador com os esquemas claro e escuro emulados.

**Pesos de fonte (DSYS-03)**

- **FR-005**: Nenhum estilo dos apps e da lib DEVE pedir peso de fonte diferente de 400, 500 e 700.
- **FR-006**: Termos de listas de dados e a etapa atual do assistente DEVEM usar um único peso, decidido e documentado no
  design system.
- **FR-007**: Uma checagem automática, rodada no CI, DEVE reprovar peso de fonte fora de 400, 500 e 700 e indicar onde
  ele está; faixas de peso declaradas em arquivos de fonte não contam.

**Status (DSYS-04)**

- **FR-008**: O tema dos dois apps DEVE receber uma paleta terciária própria, diferente da primária.
- **FR-009**: Os cinco tons de status (neutro, informação, sucesso, atenção, perigo) DEVEM ter fundos diferentes entre
  si nos quatro temas, com diferença perceptível entre quaisquer dois (limiar mensurável definido no plano).
- **FR-010**: Cada par fundo + texto dos cinco tons DEVE passar de 4,5:1 nos quatro temas, verificado por teste
  automatizado com as cores calculadas no navegador e pela verificação automática de acessibilidade.
- **FR-011**: O significado do status DEVE continuar no texto; a cor só reforça (WCAG 1.4.1).
- **FR-012**: Elementos que hoje usam a cor de sucesso sem significar sucesso (o aviso de expiração da sessão da equipe)
  DEVEM passar a usar a cor coerente com o significado (atenção).
- **FR-013**: O bundle inicial dos dois apps DEVE ser medido antes e depois; o do portal não DEVE crescer além do
  necessário, com o crescimento justificado no plano, e continua abaixo do aviso de 440 kB.

**Telas no padrão (DSYS-05 e DSYS-06)**

- **FR-014**: As telas do portal (início, aviso de privacidade, ajuda, nova denúncia em todas as etapas e na revisão,
  protocolo gerado, consulta, acompanhamento, mensagens e saída) e do backoffice (entrada com login e código, primeiro acesso com senha,
  autenticador e códigos, estrutura com menu e acesso negado, avisos de expiração, "Meu perfil", "Usuários e perfis" e
  seus diálogos, placeholders) DEVEM usar só tokens e componentes do design system: nenhuma cor, espaço, raio ou peso
  de fonte solto.
- **FR-015**: Uma checagem automática, rodada no CI, DEVE reprovar estilos com cor, espaço, raio ou peso de fonte fora
  do design system no código dos apps e da lib, com exceções explícitas e documentadas.
- **FR-016**: A verificação automática de acessibilidade DEVE rodar em todas as telas dos dois apps em tema claro e em
  tema escuro, sem violação séria ou crítica.
- **FR-017**: Todas as telas dos dois apps DEVEM funcionar em 320 px e com zoom de 200% sem rolagem horizontal, nos dois
  esquemas de cor.
- **FR-018**: Os textos das telas entregues DEVEM seguir a voz documentada; desvios encontrados são corrigidos.
- **FR-019**: Esta feature NÃO DEVE mudar as regras de privacidade (URL, armazenamento, console), a política de
  segurança de conteúdo, a sessão da equipe nem as permissões; os testes existentes dessas regras continuam passando
  sem alteração do que verificam.

**Design system (DSYS-07)**

- **FR-020**: `tokens.json` DEVE registrar os tokens novos (borda do canal, paleta terciária, cor de atenção, escala de
  espaço usada no código) e os valores de contraste medidos nos quatro temas.
- **FR-021**: O `README.md` do design system DEVE perder a "falha conhecida" de contraste, a nota de `font-weight: 600` e
  a nota de terciário igual ao primário, e DEVE descrever as cores novas de cada tom de status e o uso decorativo de
  `outline-variant`.
- **FR-022**: Os `README.md` e `preview.html` dos componentes afetados DEVEM refletir as cores e os pesos novos.
- **FR-023**: `AGENTS.md` e `docs/tarefas/13-design-system.md` DEVEM refletir o estado final (critérios marcados e a
  regra das checagens automáticas de estilo).

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: N/A: a feature muda só a aparência das telas existentes; nenhum dado novo aparece e
  nenhum dado deixa de aparecer.
- **Storage and URL**: nada muda. Nenhum dado vai para a URL, `localStorage`, `sessionStorage`, cookies do portal ou
  console; as guardas automáticas de privacidade dos testes de ponta a ponta continuam ativas em todos os testes novos.
- **External requests**: nenhuma. Nenhuma fonte, ícone ou folha de estilo externa; as cores novas vêm das paletas já
  empacotadas com o Material. A política de segurança de conteúdo (nonce e Trusted Types) não muda, e nenhum estilo
  inline sem nonce é introduzido.
- **Permissions**: N/A: nenhuma ação nova; sessão, permissões e rotas não mudam.
- **Accessibility**: é o objetivo da feature: contraste de bordas (1.4.11), de texto dos status (1.4.3), uso de cor
  (1.4.1), reflow em 320 px e zoom de 200% (1.4.10) nos dois esquemas de cor, e verificação automática em tema claro e
  escuro. O foco visível (2.4.7) continua com o anel atual, conferido nas superfícies novas.

### Key Entities _(include if feature involves data)_

- **Token de design**: nome, valor em cada um dos quatro temas (quando é cor), uso e contraste medido contra as
  superfícies em que aparece.
- **Tom de status**: neutro, informação, sucesso, atenção ou perigo; um par fundo + texto por tema.
- **Tema**: portal claro, portal escuro, backoffice claro e backoffice escuro.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Em 100% das telas entregues dos dois apps, toda borda que delimita conteúdo tem pelo menos 3:1 sobre o
  fundo em que está, nos quatro temas.
- **SC-002**: Zero pesos de fonte fora de 400, 500 e 700 no código; uma inclusão de propósito é reprovada pela checagem
  automática.
- **SC-003**: Os cinco tons de status têm fundos distinguíveis entre si e texto com pelo menos 4,5:1 em 100% das
  combinações de tom e tema (5 tons × 4 temas).
- **SC-004**: Zero violações sérias ou críticas de acessibilidade em todas as telas dos dois apps, em tema claro e
  escuro.
- **SC-005**: Zero telas com rolagem horizontal em 320 px e com zoom de 200%, nos dois esquemas de cor.
- **SC-006**: Zero ocorrências de cor, espaço, raio ou peso de fonte fora do design system no código dos apps e da lib,
  além das exceções documentadas.
- **SC-007**: O bundle inicial do portal cresce no máximo 1 kB e continua abaixo de 440 kB.
- **SC-008**: Nenhum teste de privacidade, CSP, sessão ou permissões existente muda o que verifica, e todos passam.

## Assumptions

- **Peso dos termos e da etapa atual**: 700, porque é o que o navegador já desenha hoje (o pedido de 600 vira 700):
  a tela não muda e o código passa a dizer a verdade. Confirmado no plano.
- **Cor de atenção**: com uma paleta terciária para o sucesso, o tom de atenção (hoje a cor secundária) continua quase
  igual ao de informação no portal claro; para os cinco tons serem distinguíveis, o tom de atenção ganha uma cor
  própria do canal, derivada de uma paleta já empacotada com o Material. Escolha e medidas no plano.
- **Diferença perceptível**: medida por uma distância de cor padronizada entre os fundos, com o limiar definido no plano
  (calculado sobre as cores atuais e propostas).
- **WCAG**: a constituição exige WCAG 2.1 AA; a verificação automática passa a incluir também os critérios de nível AA
  da 2.2, que são um acréscimo compatível. Violações novas que só a 2.2 apontar são corrigidas nesta feature. É prática
  desta etapa, sem emenda da constituição (decisão do usuário).
- **Espaços como tokens**: hoje os espaços são valores literais repetidos (o design system só lhes dá nomes); para a
  checagem automática ter o que verificar, a escala de espaço (e as bordas, raios e larguras já documentados) passa a
  existir como tokens do tema, usados pelas telas. Valores fora da escala viram exceções nomeadas ou passam para o
  valor mais próximo da escala. A mudança de alguns pixels que isso causa (por exemplo, `0.35rem` → `0.25rem` no início e
  os códigos do autenticador no tamanho de `title-medium`) foi aceita pelo usuário.
- **Tema escuro nos testes**: o esquema de cor é emulado no navegador dos testes de ponta a ponta; os testes contra a
  API real não fazem parte desta feature.
- **Navegadores**: os testes de ponta a ponta rodam só no Chromium (o Firefox está desativado por decisão do usuário,
  `docs/validacoes/navegadores-e2e.md`).
- **Fora do escopo**: telas que ainda não existem (caixa de denúncias, detalhe, relatórios...), além do placeholder
  delas; logotipo; troca manual de tema claro/escuro na tela; animações próprias.
