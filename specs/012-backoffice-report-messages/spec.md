# Feature Specification: Mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: três itens do backoffice cuja API já está pronta: BREP-04 (mensagens no detalhe da denúncia, de
`docs/tarefas/06-backoffice-caixa-e-detalhe.md`); o filtro por categoria da caixa (BREP-01), pendente da feature 007
(ponto em aberto 10 de `docs/tarefas/README.md`); e o bloqueio por conflito de qualquer pessoa da equipe que lê
denúncias (Gestoras e DPO, além das Analistas), pendente da feature 008. As rotas existem na API e já estão no
`openapi/admin.json` do front: mensagens da equipe (feature 012 da API, MSG-03 e MSG-04, contrato em
`canal-denuncias-api/specs/012-report-messages/contracts/mensagens-api.md`), lista de categorias para os filtros
(CAT-05, D92) e lista de quem a Gestora pode bloquear (CASE-09, D93). Os critérios de aceite das tarefas e as decisões
do registro (`canal-denuncias-api/docs/adr/README.md`: D06, D20, D56, D82, D85, D92, D93) valem como requisitos; onde o
backlog do front e o contrato diferem, vale o contrato.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Conversar com o denunciante no detalhe (Priority: P1)

Quem trata a denúncia (a Gestora ou a Analista responsável) abre o detalhe, vai à aba "Mensagens" e lê a conversa com o
denunciante, em ordem, vendo quem da equipe escreveu cada mensagem e "Denunciante" no outro lado. Escreve uma pergunta,
com o aviso de que o denunciante verá a mensagem como "Equipe de apuração", e envia. Depois do envio, a mudança para
"Aguardando denunciante" deixa de pedir a mensagem. O botão "Atualizar" traz as mensagens que chegaram depois. O DPO lê
a conversa, sem o campo de envio.

**Why this priority**: é o único canal com o denunciante anônimo (D06) e o passo 4 do fluxo do MVP (o analista escreve
uma pergunta e muda para "Aguardar denunciante"). Sem mensagem da equipe, a API não deixa aguardar o denunciante (D82).

**Independent Test**: com o simulador, abrir a aba como Gestora, Analista responsável e DPO; conferir a ordem, o autor
de cada mensagem, o aviso, o contador e o limite, o envio (que libera "Aguardar o denunciante"), "Atualizar", "Carregar
mais", a denúncia encerrada sem campo e as recusas. Contra a API real, a Gestora envia a mensagem pela tela antes de
aguardar o denunciante.

**Acceptance Scenarios**:

1. **Given** quem lê a denúncia, **When** abre a aba "Mensagens", **Then** vê as mensagens da mais antiga para a mais
   nova, cada uma com o autor (nome da pessoa da equipe, ou "Denunciante"), a data e hora exatas e o texto; nas
   mensagens da equipe, se o denunciante já leu.
2. **Given** uma conversa vazia, **When** a aba abre, **Then** a tela diz que ainda não há mensagens.
3. **Given** quem pode tratar a denúncia, numa denúncia não encerrada, **When** abre a aba, **Then** vê o campo "Nova
   mensagem" com o aviso "O denunciante vê a mensagem como \"Equipe de apuração\", sem o seu nome." e o contador (1 a
   5.000 caracteres).
4. **Given** um texto válido, **When** a pessoa envia, **Then** a mensagem aparece no fim da conversa com o nome dela, o
   campo é limpo, o envio é anunciado e o bloco da tratativa é atualizado com o estado atual do caso (a mudança para
   "Aguardando denunciante" deixa de mostrar "Envie uma mensagem ao denunciante antes.").
5. **Given** um texto vazio, só com espaços ou acima do limite, **When** tenta enviar, **Then** a tela mostra o erro do
   campo e não envia.
6. **Given** o DPO (ou quem só lê), **When** abre a aba, **Then** lê a conversa e não vê o campo de envio (D20).
7. **Given** uma denúncia encerrada, **When** quem trata abre a aba, **Then** lê a conversa e, no lugar do campo, vê
   que a denúncia foi encerrada e não aceita novas mensagens.
8. **Given** a conversa aberta, **When** a pessoa escolhe "Atualizar", **Then** a conversa é buscada de novo e a tela
   anuncia quantas mensagens novas chegaram (ou que não há novas).
9. **Given** mais mensagens do que cabem numa página, **When** escolhe "Carregar mais", **Then** as próximas aparecem
   sem repetir nem perder nenhuma.
10. **Given** a denúncia encerrada por outra pessoa enquanto a mensagem era escrita, **When** envia, **Then** a tela
    diz que a denúncia foi encerrada e a mensagem não foi enviada, mantém o texto escrito, não deixa enviar de novo e
    atualiza o bloco da tratativa.
11. **Given** o cofre de chaves indisponível ou outro erro do servidor no envio, **When** a resposta chega, **Then** a
    tela mostra a mensagem padrão e o texto continua no campo.

---

### User Story 2 - Filtrar a caixa por categoria (Priority: P2)

Na caixa de denúncias, quem lista denúncias escolhe uma categoria (inclusive as desativadas, que denúncias antigas ainda
usam) e vê só as denúncias dela, combinando com os outros filtros; o filtro fica no endereço, como os outros.

**Why this priority**: completa o critério de aceite da BREP-01 que ficou pendente na feature 007; ajuda a organizar a
caixa, mas não bloqueia o fluxo.

**Independent Test**: com o simulador, escolher uma categoria ativa e a desativada, conferir a lista, o endereço, a
combinação com status, "Limpar filtros", a volta do detalhe com o filtro e a caixa funcionando quando a lista de
categorias falha.

**Acceptance Scenarios**:

1. **Given** quem lista denúncias, **When** abre a caixa, **Then** o filtro "Categoria" oferece "Todas" e as categorias
   da API por nome, com as desativadas marcadas como "(desativada)".
2. **Given** uma categoria escolhida, **When** a lista recarrega, **Then** mostra só as denúncias dessa categoria, o
   endereço guarda o filtro e "Limpar filtros" o retira.
3. **Given** um endereço com uma categoria que não está na lista (ou com valor malformado), **When** a caixa abre,
   **Then** um valor malformado é ignorado, como nos outros filtros; um valor bem formado que a lista não conhece aparece
   como "Categoria não encontrada" e pode ser limpo.
4. **Given** que a lista de categorias não pôde ser carregada, **When** a caixa abre, **Then** as denúncias aparecem
   normalmente e o filtro de categoria fica indisponível com o aviso de que as categorias não carregaram.
5. **Given** a volta do detalhe para a caixa, **When** a pessoa escolhe "Voltar para a caixa", **Then** a categoria
   escolhida continua aplicada.

---

### User Story 3 - Bloquear por conflito qualquer pessoa da equipe que lê denúncias (Priority: P2)

Na aba "Conflitos de interesse", a Gestora escolhe quem bloquear entre todas as pessoas que a API informa (Analistas,
Gestoras e DPO ativos e ainda sem bloqueio na denúncia), com o perfil de cada uma ao lado do nome. Bloquear a si mesma
avisa que ela perde o acesso na hora.

**Why this priority**: fecha a pendência da feature 008 (o conflito de uma Gestora ou de um DPO não podia ser registrado
pela tela); o bloqueio de Analistas já funciona.

**Independent Test**: com o simulador, abrir "Bloquear pessoa" como Gestora; conferir que a lista traz Analistas,
Gestoras e o DPO com os perfis, sem quem já está bloqueado; bloquear o DPO; bloquear a si mesma (com o aviso) e voltar
para a caixa.

**Acceptance Scenarios**:

1. **Given** a Gestora na aba "Conflitos de interesse", **When** escolhe "Bloquear pessoa", **Then** vê a lista de
   pessoas da API, por nome, cada uma com os perfis (por exemplo "Encarregado de dados (DPO)").
2. **Given** a escolha de uma pessoa e o motivo, **When** confirma, **Then** o bloqueio aparece na lista de bloqueios e
   a mudança é anunciada, como na feature 008.
3. **Given** a escolha da responsável atual, **When** a escolhe, **Then** o diálogo avisa que a atribuição será
   desfeita (como na feature 008).
4. **Given** a escolha da própria Gestora, **When** a escolhe, **Then** o diálogo avisa que ela perde o acesso à
   denúncia na hora; confirmado, a tela volta para a caixa com o aviso de conflito declarado.
5. **Given** ninguém para bloquear, **When** abre o diálogo, **Then** a tela diz que não há pessoas para bloquear nesta
   denúncia.

### Edge Cases

- A Analista é retirada da denúncia (ou a denúncia é expurgada) com a aba de mensagens aberta: a próxima leitura ou
  envio responde "não encontrada" (ou "expurgada"); a tela mostra a mensagem da feature 007 e descarta relato, mensagens
  e notas.
- Dois cliques seguidos em "Enviar mensagem" ou em "Atualizar": um único pedido.
- Uma mensagem com 5.000 caracteres e uma conversa longa: legíveis em 320 px, com quebra de linha, sem rolagem
  horizontal da página.
- O cursor da conversa expira entre duas páginas: a conversa recomeça do início com o aviso, como nas notas.
- Ler a conversa marca como lidas as mensagens do denunciante (para quem trata, não para o DPO): por isso a conversa só
  é buscada quando a aba abre, nunca ao abrir o detalhe.
- O envio é aceito, mas a releitura do estado do caso falha: a mensagem continua na conversa; o bloco da tratativa fica
  como estava (a próxima ação recebe a recusa de mudança concorrente da API, se for o caso).
- A Gestora que também é Analista ou DPO aparece com todos os perfis na lista de bloqueio.
- Categoria com o mesmo nome de outra (uma ativa e uma desativada): as duas aparecem, distinguidas pela marca.

## Requirements _(mandatory)_

### Functional Requirements

**Mensagens (BREP-04)**

- **FR-001**: O detalhe DEVE ter a aba "Mensagens", para todos que leem a denúncia, buscada só quando a aba aparece pela
  primeira vez.
- **FR-002**: A conversa DEVE aparecer em ordem cronológica, com o autor (nome da pessoa da equipe ou "Denunciante"), a
  data e hora exatas, o texto preservando quebras de linha e, nas mensagens da equipe, se o denunciante já leu.
- **FR-003**: O campo de envio (1 a 5.000 caracteres, não só espaços, com contador e erro do campo) DEVE aparecer só para
  quem pode tratar a denúncia e só em denúncia não encerrada, com o aviso de que o denunciante vê a mensagem como
  "Equipe de apuração"; o DPO nunca vê o campo (D20).
- **FR-004**: O envio aceito DEVE acrescentar a mensagem à conversa, limpar o campo, anunciar o envio e atualizar o
  bloco da tratativa com o estado do caso lido de novo da API (a condição "mensagem ao denunciante" some sem cálculo do
  front).
- **FR-005**: "Atualizar" DEVE buscar a conversa de novo e anunciar quantas mensagens novas chegaram; "Carregar mais"
  DEVE seguir o cursor da API.
- **FR-006**: As recusas DEVEM manter o texto escrito: 400 com a mensagem de texto recusado; 409 de denúncia encerrada
  com a mensagem própria, sem novo envio e com o bloco da tratativa atualizado; 503 e outros erros do servidor com a
  mensagem padrão; 404 e 410 com as mensagens da feature 007 e o descarte dos dados da tela.

**Filtro por categoria (BREP-01)**

- **FR-007**: A caixa DEVE oferecer o filtro "Categoria" com as categorias da API (ativas e desativadas, estas
  marcadas), combinável com os outros filtros e guardado no endereço como identificador interno da categoria.
- **FR-008**: Valor malformado no endereço DEVE ser ignorado; valor bem formado e desconhecido DEVE aparecer como
  "Categoria não encontrada", sem quebrar a caixa.
- **FR-009**: Falha ao carregar as categorias NÃO DEVE impedir a lista de denúncias; o filtro fica indisponível com aviso.

**Bloqueio por conflito (BCASE-06, pendência da 008)**

- **FR-010**: A escolha de quem bloquear DEVE usar a lista da API de pessoas bloqueáveis na denúncia (Analistas,
  Gestoras e DPO ativos, sem bloqueio ativo), mostrando nome e perfis.
- **FR-011**: Escolher a própria Gestora DEVE avisar a perda imediata do acesso antes de confirmar; o resultado continua
  o da feature 008 (volta para a caixa com o aviso).

**Simulador e transversais**

- **FR-012**: O simulador DEVE ter as três rotas novas no formato da API, conferidas contra `openapi/admin.json`, e
  passar a exigir a mensagem da equipe antes de "Aguardando denunciante" (condição pendente e recusa da API).
- **FR-013**: Mensagens e motivos DEVEM existir só na memória da tela do detalhe e ser descartados ao sair, inclusive no
  encerramento da sessão; nunca na URL, no título, no armazenamento do navegador, no console ou em notificação.
- **FR-014**: Toda tela e diálogo DEVEM seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade): 320 px,
  zoom de 200%, teclado, foco visível e previsível, anúncios das mudanças, sem violação séria ou crítica na verificação
  automática, nos temas claro e escuro.
- **FR-015**: Os fluxos DEVEM ser verificados de ponta a ponta contra o simulador; contra a API real, a Gestora já criada
  pelo teste da equipe envia a mensagem pela tela antes de aguardar o denunciante, sem nenhuma entrada a mais da
  Administradora.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: texto das mensagens (de quem denunciou e da equipe; podem ter nomes e fatos), motivo do
  bloqueio (já existente), nomes e perfis de pessoas da equipe.
- **Storage and URL**: a conversa e o rascunho vivem só na memória da aba de mensagens (destruída com a rota) e somem
  ao sair, ao recarregar e no encerramento da sessão; nunca vão para URL, título, `localStorage`, `sessionStorage`,
  IndexedDB, cookies, console, notificação ou arquivo. O filtro da caixa leva só o identificador interno da categoria
  (não é dado sensível, como os outros filtros); nenhum id de mensagem vai para a URL.
- **External requests**: nenhuma. Nenhum asset novo de terceiros.
- **Permissions**: leitura da conversa com `reports.read` (a API marca como lidas as mensagens do denunciante só para
  quem trata); envio na tela com `reports.treat` (a API exige `treatAny` e o escopo: 404 para Analista não atribuída,
  403 para o DPO); categorias com `reports.list` (quem vê a caixa); pessoas bloqueáveis e bloqueio com `reports.triage`.
  A API garante tudo; o front só reflete as permissões do `/me` e o `closedAt` e traduz os códigos de erro (D56).
- **Anonymity**: para o denunciante, a equipe aparece só como "Equipe de apuração" (princípio I); o aviso no campo de
  envio deixa isso claro para quem escreve. Nenhum dado do denunciante além do texto da mensagem aparece.
- **Accessibility**: conversa como lista ordenada; campo com rótulo, contador e erro anunciado; envio, atualização e
  carga anunciados (`role="status"`); recusas em `role="alert"`; filtro com rótulo; aviso do diálogo de bloqueio no texto
  do diálogo.

### Key Entities _(include if feature involves data)_

- **Mensagem da equipe**: id, autor (pessoa da equipe com id e nome, ou denunciante), texto, data e hora exatas, lida
  pelo outro lado (sem o instante).
- **Página da conversa**: mensagens em ordem de criação e cursor opaco para a próxima página.
- **Categoria para filtro**: id, código, nome e se está ativa.
- **Pessoa bloqueável**: id, nome e os perfis que leem denúncias.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Quem trata a denúncia lê a conversa, envia uma pergunta e passa a denúncia para "Aguardando denunciante"
  em menos de 1 minuto a partir do detalhe, sem recarregar a página.
- **SC-002**: Em 100% dos testes, o DPO não tem campo de envio nem nenhum botão de ação no detalhe ("Atualizar" e
  "Carregar mais" só leem, como o "Carregar mais" das notas na feature 008).
- **SC-003**: Em 100% dos testes, nenhuma mensagem aparece na URL, no título, no armazenamento do navegador, no console
  ou em notificação.
- **SC-004**: Em 100% dos testes de filtro, a lista mostra só denúncias da categoria escolhida e o filtro sobrevive à ida
  e volta do detalhe.
- **SC-005**: A Gestora consegue bloquear qualquer Analista, Gestora ou DPO que a API ofereça, inclusive a si mesma.
- **SC-006**: Os fluxos passam contra o simulador e o envio da mensagem pela tela passa contra a API real, sem entrada
  nova da conta de teste.

## Assumptions

- **Contrato vale sobre o backlog**: formato da mensagem, permissões, marcação de leitura e códigos de erro seguem o
  contrato da feature 012 da API; categorias seguem D92; pessoas bloqueáveis, D93.
- **Mensagens novas por botão** (ponto em aberto 6 do backlog, já decidido no portal): "Atualizar", sem busca periódica,
  porque cada leitura entra na trilha de auditoria e marca mensagens como lidas.
- **"Atualizar" recomeça a conversa**: a API pagina da mais antiga para a mais nova, com cursor opaco; "Atualizar" busca
  de novo a primeira página (as seguintes por "Carregar mais"). Com páginas grandes (100 mensagens) a conversa comum cabe
  numa página.
- **Estado do caso depois do envio**: a API não devolve o estado do caso no envio; a tela relê o detalhe da denúncia e
  aplica só o estado do caso (o relato aberto continua o mesmo). Essa releitura entra na trilha da API como uma leitura
  do detalhe.
- **Leitura pelo denunciante**: só nas mensagens da equipe ("Lida pelo denunciante" / "Ainda não lida pelo
  denunciante"); nas do denunciante a marcação é da equipe e seria sempre "lida" para quem trata.
- **Encerrada**: o campo some quando a denúncia tem data de encerramento (campo da API), sem copiar a lista de status
  encerrados, como os controles de responsável e prioridade da feature 008.
- **Categorias**: buscadas uma vez por abertura da caixa; o simulador usa as categorias das denúncias simuladas (três
  ativas e uma desativada), separadas do catálogo da administração (feature 010).
- **Bloqueio**: o diálogo da feature 008 passa a usar a lista de pessoas bloqueáveis; atribuição continua com a lista de
  analistas elegíveis.
- **e2e real**: a mensagem que hoje é criada por `fetch` no teste da equipe passa a ser enviada pela aba "Mensagens", no
  mesmo passo da Gestora; o resto do teste não muda.
- **Fora do escopo**: anexos (BREP-05), revelação de identidade, busca periódica de mensagens, notificação de mensagem
  nova e indicadores de não lidas na caixa.
