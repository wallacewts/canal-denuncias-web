# Feature Specification: Tratativa do caso no backoffice

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Etapa 6 do backlog do front (`docs/tarefas/README.md`), "Backoffice, tratativa", na parte que a API já
entrega: BCASE-01 (fila de triagem), BCASE-02 (atribuição), BCASE-03 (prioridade), BCASE-04 (mudança de status e
conclusão), BCASE-05 (notas internas) e BCASE-06 (conflito de interesse), de
`docs/tarefas/07-backoffice-triagem-e-tratativa.md`; BREP-03 (linha do tempo) e o que falta da BREP-06 (voltar para a
caixa depois de declarar conflito), de `docs/tarefas/06-backoffice-caixa-e-detalhe.md`. Os critérios de aceite dessas
tarefas e as decisões do registro (`canal-denuncias-api/docs/adr/README.md`: D20, D22, D23, D56 e D80 a D86) valem como
requisitos. As rotas já existem na API (feature 011 dela: CASE-01 a CASE-07), com o contrato em
`canal-denuncias-api/specs/011-case-management/contracts/gestao-caso-api.md` e `openapi/admin.json` (sincronizado no
setup desta feature); onde o backlog do front e o contrato diferem, vale o contrato. Ficam fora: BREP-04 (mensagens) e
BREP-05 (anexos), porque a API ainda não tem as rotas; BCASE-07 (prazo de resposta vencido, CASE-08) e BCASE-08 (legal
hold, RET-03), do marco Produção e ainda sem rota na API.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Mudar o status da denúncia (Priority: P1)

Quem trata a denúncia abre o detalhe e vê, no bloco da tratativa, só as mudanças de status que a API diz que aquela
pessoa pode fazer agora. A Gestora inicia a triagem, encaminha para apuração, marca como inválida ou arquiva; a
responsável (ou a Gestora) passa a aguardar o denunciante, retoma a apuração e conclui com desfecho e
justificativa. Cada mudança pede confirmação num diálogo, com os campos que aquela mudança exige. Quando falta uma
condição (por exemplo, um responsável antes da apuração), a mudança aparece indisponível, com o que falta escrito.

**Why this priority**: sem mudar o status, nenhuma denúncia sai de "Recebida", o denunciante não vê andamento e nada é
concluído. É o centro do marco do MVP (BCASE-04).

**Independent Test**: com o simulador, abrir denúncias em cada status com a Gestora, com a Analista responsável e com o
DPO; conferir que os botões são exatamente os da lista da API, que cada diálogo pede os campos exigidos, que a
transição muda status, prazos e botões na tela, e que os erros de requisito e de conflito aparecem como descrito.
Contra a API real, a Gestora percorre o caso do recebimento ao arquivamento.

**Acceptance Scenarios**:

1. **Given** uma denúncia aberta por quem pode tratá-la, **When** o detalhe carrega, **Then** o bloco da tratativa
   mostra um botão para cada mudança da lista de transições permitidas enviada pela API, e nenhum outro; com a lista
   vazia (DPO, ou nenhuma mudança possível), não há botão de mudança de status.
2. **Given** uma mudança que exige justificativa, **When** a pessoa a escolhe, **Then** o diálogo pede a justificativa
   (obrigatória, até 2.000 caracteres, com contador) e só envia com ela preenchida.
3. **Given** uma mudança que exige desfecho, **When** a pessoa a escolhe, **Then** o diálogo pede o desfecho
   (procedente, parcialmente procedente ou improcedente) e avisa que o denunciante verá o desfecho (D22).
4. **Given** uma mudança sem exigência, **When** a pessoa a escolhe, **Then** o diálogo pede só a confirmação, dizendo o
   status de origem e o de destino.
5. **Given** uma mudança com condição pendente (por exemplo, sem responsável), **When** o detalhe carrega, **Then** o
   botão aparece indisponível e o texto ao lado diz o que falta ("Defina o responsável antes."); uma condição pendente
   que a tela não conhece aparece com um texto genérico, sem quebrar a tela.
6. **Given** uma mudança confirmada e aceita, **When** a resposta chega, **Then** status, desfecho, prazo da equipe,
   prazo de resposta do denunciante, encerramento, data de expurgo e botões são atualizados pela resposta, sem
   recarregar o relato, e a mudança é anunciada.
7. **Given** a denúncia aguardando o denunciante, **When** o detalhe carrega, **Then** a tela mostra o prazo de resposta
   do denunciante e o prazo da equipe como suspenso (D23).
8. **Given** que outra pessoa mudou a denúncia enquanto o diálogo estava aberto (status diferente do que a tela
   mostrava, ou mudança não mais permitida), **When** a pessoa confirma, **Then** a tela explica que a denúncia mudou,
   recarrega o detalhe e mostra as mudanças agora possíveis; nada é aplicado sobre o status antigo.
9. **Given** uma recusa por requisito (justificativa, desfecho ou responsável), **When** a resposta chega, **Then** o
   diálogo continua aberto, com o que digitou, e a mensagem diz o que falta.
10. **Given** uma denúncia encerrada, **When** o detalhe carrega, **Then** mostra a data de encerramento e a data de
    expurgo prevista.

---

### User Story 2 - Fila de triagem (Priority: P1)

A Gestora abre "Triagem e atribuição" e vê, em duas listas, as denúncias recebidas e as em triagem, com o prazo de
triagem de cada uma. Das recebidas, inicia a triagem direto da fila; de qualquer linha, abre o detalhe para atribuir,
priorizar ou encaminhar.

**Why this priority**: é o ponto de partida do dia da Gestora (BCASE-01) e substitui o placeholder da rota `/triagem`.

**Independent Test**: com o simulador, abrir a fila com a Gestora, conferir as duas listas, a ordem da API, o prazo e
"Carregar mais"; iniciar a triagem de uma recebida e vê-la passar para "Em triagem"; abrir a fila com a Analista e com o
DPO e conferir que o menu não mostra o item e que o endereço mostra acesso negado.

**Acceptance Scenarios**:

1. **Given** a Gestora, **When** abre a fila, **Then** vê a lista "Recebidas" e a lista "Em triagem", cada uma com
   protocolo, categoria, tipo de denunciante, status, prioridade, responsável, recebimento e prazo, na ordem da API (prazo mais
   próximo primeiro), com "Carregar mais" independente.
2. **Given** uma denúncia recebida, **When** a Gestora escolhe "Iniciar triagem" na linha, **Then** a denúncia passa
   para a lista "Em triagem", a mudança é anunciada e o foco vai para um ponto previsível (a próxima linha das
   recebidas ou o título da lista).
3. **Given** que a denúncia já tinha mudado (outra pessoa iniciou a triagem), **When** a Gestora inicia a triagem,
   **Then** a fila explica que a denúncia mudou e recarrega as duas listas.
4. **Given** quem não tem a permissão de triagem (Analista, DPO), **When** procura a fila no menu ou abre o endereço,
   **Then** não vê o item no menu e o endereço mostra a tela de acesso negado.
5. **Given** nenhuma denúncia numa das listas, **When** a fila carrega, **Then** a lista mostra a mensagem de vazia.

---

### User Story 3 - Atribuir e retirar o responsável (Priority: P1)

A Gestora escolhe o responsável entre as analistas que a API informa como elegíveis para aquela denúncia (ativas e sem
conflito nela), troca ou retira o responsável. O responsável atual aparece no topo do detalhe para todos.

**Why this priority**: a apuração exige responsável, e a Analista só enxerga o que lhe foi atribuído (BCASE-02).

**Independent Test**: com o simulador, atribuir, trocar e retirar como Gestora; conferir a lista de elegíveis, a
confirmação da retirada e as recusas (encerrada, pessoa não elegível, pessoa bloqueada); conferir que Analista e DPO
não veem os controles.

**Acceptance Scenarios**:

1. **Given** a Gestora numa denúncia aberta, **When** escolhe "Alterar responsável", **Then** vê a lista de analistas
   elegíveis da API (por nome) e, ao escolher uma, o responsável muda na tela e a mudança é anunciada.
2. **Given** nenhuma analista elegível, **When** a Gestora abre a escolha, **Then** a tela diz que não há analistas
   disponíveis para esta denúncia.
3. **Given** uma denúncia com responsável, **When** a Gestora escolhe "Remover responsável", **Then** a tela pede
   confirmação (dizendo que a pessoa deixa de ver a denúncia, se for Analista) e, confirmada, fica "Sem responsável".
4. **Given** uma recusa (denúncia encerrada, pessoa não mais elegível, pessoa com conflito), **When** a resposta chega,
   **Then** a tela diz o motivo em linguagem simples e recarrega o detalhe.
5. **Given** uma denúncia encerrada, **When** o detalhe carrega, **Then** os controles de responsável e prioridade não
   aparecem (o responsável fica como histórico).
6. **Given** Analista ou DPO, **When** abrem o detalhe, **Then** veem o responsável, sem os controles.

---

### User Story 4 - Conflito de interesse (Priority: P1)

Quem trata a denúncia (Gestora ou Analista responsável) pode declarar conflito sobre si mesma: o diálogo avisa que o
acesso é perdido na hora, e depois a tela volta para a caixa, onde a denúncia não aparece mais. A Gestora, além disso, vê os bloqueios
ativos (pessoa, quem bloqueou, quando, se foi autodeclarado e o motivo), bloqueia uma pessoa informando o motivo e
remove um bloqueio. Bloquear o responsável atual avisa que a atribuição será desfeita.

**Why this priority**: é a garantia de que quem está envolvido não lê nem trata a denúncia (BCASE-06, BREP-06).

**Independent Test**: com o simulador, declarar conflito como Analista responsável e como Gestora e conferir a volta para a
caixa sem a denúncia; conferir que o DPO não tem o botão; como Gestora, bloquear a responsável (com o aviso), conferir a lista com o motivo,
remover o bloqueio. Contra a API real, a Gestora declara conflito sobre uma segunda denúncia e volta para a caixa.

**Acceptance Scenarios**:

1. **Given** quem pode triar ou tratar a denúncia, **When** escolhe "Declarar conflito de interesse", **Then** o diálogo
   avisa que ela perde o acesso à denúncia na hora, oferece um motivo opcional (até 2.000 caracteres) e, confirmado, a
   tela vai para a caixa com o aviso "Conflito declarado. Você não tem mais acesso a essa denúncia." e o relato some da
   memória.
2. **Given** a Gestora, **When** abre a seção de conflitos, **Then** vê os bloqueios ativos com pessoa, quem bloqueou,
   data e hora, se foi autodeclarado e o motivo (ou "Sem motivo informado").
3. **Given** a Gestora, **When** bloqueia uma pessoa com motivo (obrigatório, até 2.000 caracteres), **Then** o bloqueio
   aparece na lista e, se a pessoa era a responsável, o diálogo avisou antes que a atribuição seria desfeita e a tela
   mostra "Sem responsável".
4. **Given** a Gestora que bloqueia a si mesma pela seção de conflitos, **When** a API confirma, **Then** a tela age como
   na autodeclaração: volta para a caixa com o mesmo aviso.
5. **Given** um bloqueio ativo, **When** a Gestora escolhe "Remover bloqueio" e confirma, **Then** o bloqueio sai da
   lista e a mudança é anunciada.
6. **Given** recusas (pessoa já bloqueada, sem bloqueio ativo, pessoa inexistente), **When** a resposta chega, **Then**
   a tela diz o motivo e recarrega a lista de bloqueios.
7. **Given** o DPO, **When** abre o detalhe, **Then** não vê nenhum botão, nem o de declarar conflito (D20); o conflito
   de um DPO é registrado pela Gestora (quando a API oferecer a lista da equipe, ver Assumptions).

---

### User Story 5 - Prioridade (Priority: P2)

A Gestora define a prioridade da denúncia (baixa, média, alta ou crítica) no detalhe.

**Why this priority**: orienta a caixa, mas não bloqueia o fluxo (BCASE-03).

**Independent Test**: com o simulador, definir e trocar a prioridade como Gestora; conferir que Analista e DPO não veem o
controle e que denúncia encerrada não o mostra.

**Acceptance Scenarios**:

1. **Given** a Gestora numa denúncia aberta, **When** escolhe uma prioridade e salva, **Then** a prioridade muda na tela
   e a mudança é anunciada.
2. **Given** uma recusa (denúncia encerrada nesse meio-tempo), **When** a resposta chega, **Then** a tela explica e
   recarrega o detalhe.

---

### User Story 6 - Notas internas (Priority: P2)

Na aba "Notas internas", com o aviso fixo "Notas internas não são vistas pelo denunciante.", quem trata a denúncia
registra notas, e quem lê a denúncia (inclusive o DPO) lê as notas, com autor e data e hora exatas, da mais antiga para
a mais nova, carregando mais quando há muitas.

**Why this priority**: registra a apuração, mas o fluxo de status funciona sem elas (BCASE-05).

**Independent Test**: com o simulador, registrar notas como Gestora e Analista, ler como DPO (sem o campo de escrita),
conferir contador, limite, "Carregar mais" e que a nota não vai para URL, título, armazenamento ou console.

**Acceptance Scenarios**:

1. **Given** quem pode tratar a denúncia, **When** escreve uma nota (1 a 5.000 caracteres, com contador) e a registra,
   **Then** a nota aparece no fim da lista com o autor e a data e hora exatas, o campo é limpo e o registro é anunciado.
2. **Given** o DPO (ou quem só lê), **When** abre a aba, **Then** lê as notas e não vê o campo de escrita.
3. **Given** mais notas do que cabem numa página, **When** escolhe "Carregar mais", **Then** as próximas aparecem sem
   repetir nem perder nenhuma.
4. **Given** um texto vazio, só com espaços ou acima do limite, **When** tenta registrar, **Then** a tela mostra o erro
   do campo e não envia.

---

### User Story 7 - Linha do tempo (Priority: P2)

Na aba "Linha do tempo", quem lê a denúncia vê, em ordem cronológica, as mudanças de status (com desfecho, autor, data e
hora exatas e justificativa), as atribuições e retiradas e os bloqueios e desbloqueios.

**Why this priority**: dá contexto a quem assume o caso (BREP-03), sem bloquear o fluxo.

**Independent Test**: com o simulador, abrir a linha do tempo de um caso completo e conferir cada tipo de evento, a
ordem, o autor (pessoa da equipe, "Denunciante" ou "Sistema") e que o motivo do bloqueio nunca aparece.

**Acceptance Scenarios**:

1. **Given** um caso com eventos, **When** a aba abre, **Then** cada evento mostra o que aconteceu, quem fez e a data e
   hora exatas; mudanças de status mostram de/para, desfecho e justificativa (ou nada, se não houver).
2. **Given** um evento feito pelo denunciante ou pelo sistema, **When** aparece, **Then** o autor é "Denunciante" ou
   "Sistema", sem nome.
3. **Given** uma mudança feita na tela (status, responsável, conflito), **When** termina, **Then** a linha do tempo
   aberta é atualizada.

### Edge Cases

- Gestora que também é Analista: as permissões somam; ela pode ser escolhida como responsável de si mesma (a lista de
  elegíveis vem da API).
- A Analista conclui ou é retirada da denúncia: se a próxima leitura da denúncia responder "não encontrada", a tela
  mostra a mensagem de "não encontrada ou sem acesso" e descarta o relato, as notas e a linha do tempo.
- Denúncia expurgada durante o uso (410): a tela mostra a mensagem de expurgada e descarta tudo.
- Cofre de chaves indisponível ao gravar justificativa, nota ou motivo (503): mensagem padrão, o diálogo continua aberto
  com o texto digitado; nada é aplicado na tela.
- A sessão termina com um diálogo aberto: o diálogo fecha junto com a tela e o texto digitado some.
- Dois cliques seguidos em confirmar, registrar ou salvar: um único envio.
- A API passa a exigir uma condição nova (por exemplo, a mensagem ao denunciante antes de aguardá-lo): a mudança aparece
  indisponível com o texto genérico até a tela ganhar o texto próprio.
- Recusa de permissão (403) durante o uso: mensagem de acesso negado do backoffice; a tela recarrega o detalhe.
- Linha do tempo longa (até o teto da API) e nota com 5.000 caracteres: legíveis em 320 px, com quebra de linha, sem
  rolagem horizontal da página.

## Requirements _(mandatory)_

### Functional Requirements

**Mudança de status (BCASE-04)**

- **FR-001**: O detalhe DEVE mostrar como ações de status exatamente as transições da lista enviada pela API para a
  pessoa (o front não guarda tabela de transições nem decide por perfil).
- **FR-002**: Toda mudança de status DEVE passar por um diálogo de confirmação que pede os campos exigidos pela
  transição: justificativa (1 a 2.000 caracteres, não só espaços, com contador) e desfecho (três opções); com desfecho,
  o diálogo DEVE avisar que o denunciante verá o desfecho.
- **FR-003**: Transições com condição pendente DEVEM aparecer indisponíveis, com o que falta em texto associado ao
  botão; condições desconhecidas DEVEM ter um texto genérico.
- **FR-004**: O pedido de mudança DEVE informar o status que a tela mostrava; recusa por mudança concorrente ou
  transição não permitida DEVE explicar o ocorrido e recarregar o detalhe.
- **FR-005**: Recusas por requisito DEVEM manter o diálogo aberto com o texto digitado e dizer o que falta.
- **FR-006**: Toda escrita aceita (status, responsável, prioridade, bloqueio de outra pessoa, desbloqueio) DEVE
  atualizar a tela pelo estado do caso que a API devolve, sem buscar o relato de novo.
- **FR-007**: O detalhe DEVE mostrar o prazo de resposta do denunciante (quando existir), o prazo da equipe como
  suspenso enquanto aguarda o denunciante, a data de encerramento e a data de expurgo prevista (quando existirem).

**Fila de triagem (BCASE-01)**

- **FR-008**: A fila DEVE existir só para quem tem a permissão de triagem, com duas listas (recebidas e em triagem), na
  ordem da API e com "Carregar mais" independente.
- **FR-009**: Cada recebida DEVE ter "Iniciar triagem" na própria linha; o resultado (aceito ou recusado por mudança
  concorrente) DEVE ser anunciado e refletido nas duas listas.

**Atribuição (BCASE-02)**

- **FR-010**: Só quem tem a permissão de triagem DEVE ver os controles de responsável, e só em denúncia não encerrada;
  a lista de escolha DEVE ser a de analistas elegíveis que a API devolve para a denúncia.
- **FR-011**: Remover o responsável DEVE pedir confirmação.
- **FR-012**: O responsável atual DEVE aparecer no topo do detalhe para todos.

**Prioridade (BCASE-03)**

- **FR-013**: Só quem tem a permissão de triagem DEVE ver o controle de prioridade (baixa, média, alta, crítica), e só
  em denúncia não encerrada.

**Conflito de interesse (BCASE-06, BREP-06)**

- **FR-014**: Quem tem a permissão de triagem ou de tratamento e alcança a denúncia DEVE poder declarar conflito sobre si
  mesma (o DPO, só com leitura, não vê o botão, D20), com motivo opcional, num
  diálogo que avisa a perda imediata do acesso; confirmada, a tela DEVE voltar para a caixa com aviso e descartar o
  relato, as notas e a linha do tempo da memória.
- **FR-015**: Só quem tem a permissão de triagem DEVE ver a lista de bloqueios ativos (com o motivo), bloquear uma
  analista elegível da denúncia (lista da API) com motivo obrigatório e remover um bloqueio com confirmação.
- **FR-016**: Bloquear o responsável atual DEVE avisar, antes de confirmar, que a atribuição será desfeita.
- **FR-017**: Quando a pessoa bloqueada é quem pede, a tela DEVE agir como na autodeclaração.

**Notas internas (BCASE-05)**

- **FR-018**: A aba de notas DEVE ter o aviso fixo "Notas internas não são vistas pelo denunciante.", listar as notas
  da mais antiga para a mais nova com autor e data e hora exatas, carregar mais pelo cursor da API e mostrar o campo de
  escrita (1 a 5.000 caracteres, com contador) só para quem pode tratar a denúncia.

**Linha do tempo (BREP-03)**

- **FR-019**: A aba da linha do tempo DEVE mostrar todos os eventos que a API devolve, em ordem cronológica, com tipo,
  autor (nome da pessoa da equipe, "Denunciante" ou "Sistema"), data e hora exatas e os dados do evento; eventos
  desconhecidos DEVEM aparecer com texto genérico, sem quebrar a tela.

**Transversais**

- **FR-020**: Menu, rotas e controles DEVEM depender só das permissões do `/me` e da lista de transições da API; o
  front não calcula escopo, prazo, encerramento ou elegibilidade.
- **FR-021**: Relato, justificativas, notas e motivos DEVEM existir só na memória da tela do detalhe (ou do diálogo) e
  ser descartados ao sair, inclusive no encerramento da sessão; nunca na URL, no título, no armazenamento do navegador,
  no console ou em notificação.
- **FR-022**: Recusas de "não encontrada" e "expurgada" depois de uma escrita DEVEM levar às mesmas mensagens da feature
  007 e descartar os dados da tela.
- **FR-023**: Toda tela e diálogo DEVEM seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade):
  confirmação com `ConfirmDialog` ou diálogo do app, botões com verbo, erros com o que aconteceu e o que fazer, 320 px,
  zoom de 200%, teclado, foco visível e previsível depois de cada ação, sem violação séria ou crítica na verificação
  automática, nos temas claro e escuro.
- **FR-024**: Os fluxos DEVEM ser verificados de ponta a ponta contra o simulador; contra a API real, a Gestora já
  criada pelo teste da equipe percorre o caso (triagem, prioridade, atribuição, apuração, nota, aguardar e retomar,
  conclusão, linha do tempo, arquivamento) e declara conflito sobre uma segunda denúncia, sem nenhuma entrada a mais da
  Administradora.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: relato (já existente), justificativas de mudança de status, notas internas e motivos de
  conflito (texto livre, podem ter nomes e fatos), nomes de pessoas da equipe (responsável, autores, bloqueados).
- **Storage and URL**: tudo o que é texto livre vive só na memória da tela do detalhe (ou do diálogo aberto) e some ao
  sair, ao recarregar e no encerramento da sessão; nunca vai para a URL, título, `localStorage`, `sessionStorage`,
  IndexedDB, cookies, console, notificação ou arquivo. A fila usa a URL só para a rota; o detalhe continua só com o id
  interno.
- **External requests**: nenhuma. Nenhum asset novo de terceiros.
- **Permissions**: triagem, atribuição, prioridade e bloqueios exigem `reports.triage`; mudanças de status são as de
  `allowedTransitions` (a API decide por transição e por perfil, D80); notas escritas com `reports.treat` e lidas com
  `reports.read`; autodeclaração de conflito na tela com `reports.triage` ou `reports.treat` (a API aceita com `reports.read`, mas o DPO
  não tem nenhum botão, D20). A API garante tudo (escopo, bloqueio, concorrência); o
  front só reflete as permissões e a lista de transições e traduz os códigos de erro (D56).
- **Accessibility**: diálogos com título, foco inicial e retorno do foco; campos com rótulo, contador e erro anunciado;
  ações indisponíveis com o motivo em texto associado; mudanças anunciadas pelo LiveAnnouncer; abas navegáveis por
  teclado; linha do tempo como lista ordenada.

### Key Entities _(include if feature involves data)_

- **Estado do caso**: status, desfecho, prioridade, responsável, prazo da equipe, prazo de resposta do denunciante,
  vencimento, encerramento, data de expurgo e transições possíveis para quem pede. Vem no detalhe e em toda escrita.
- **Transição possível**: status de destino, campos exigidos (justificativa, desfecho) e condições pendentes
  (responsável; no futuro, mensagem ao denunciante).
- **Analista elegível**: id e nome.
- **Bloqueio ativo**: pessoa, quem bloqueou, quando, se foi autodeclarado e motivo (opcional).
- **Nota interna**: autor, data e hora, texto.
- **Evento da linha do tempo**: tipo (mudança de status, atribuição, retirada, bloqueio, desbloqueio), autor (pessoa da
  equipe, denunciante ou sistema), data e hora e dados do evento.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A Gestora tria uma denúncia recebida (inicia a triagem, define prioridade e responsável e encaminha para
  apuração) em menos de 1 minuto a partir da fila.
- **SC-002**: Em 100% dos testes, os botões de mudança de status são exatamente os da lista de transições da API, para
  cada perfil e status testado.
- **SC-003**: Em 100% dos testes de mudança concorrente, nenhuma mudança é aplicada sobre o status antigo e a tela
  mostra o estado atual depois da explicação.
- **SC-004**: Em 100% dos casos, depois de declarar conflito a pessoa está na caixa e o relato, as notas e a linha do
  tempo não existem mais na página.
- **SC-005**: Nenhuma justificativa, nota ou motivo aparece na URL, no título, no armazenamento do navegador, no console
  ou em notificação em nenhum teste de ponta a ponta.
- **SC-006**: Os fluxos passam contra o simulador e o caso completo passa contra a API real, sem entrada nova da conta
  de teste.

## Assumptions

- **Contrato vale sobre o backlog**: transições, requisitos, códigos de erro e permissões seguem o contrato da feature
  011 da API. A tabela de transições do backlog (CASE-01) não é copiada: a tela usa `allowedTransitions` (ponto em aberto
  5 do backlog, resolvido pela API).
- **"Aguardar denunciante" sem mensagem por enquanto** (D82): a API ainda não exige mensagem; quando a MSG-03 chegar, a
  condição pendente nova aparece com o texto genérico (ou próprio, numa feature seguinte). O critério de BCASE-04 sobre a
  mensagem fica parcialmente atendido até lá.
- **Ordem da fila**: a API ordena por prazo (mais próximo primeiro); para recebidas e em triagem, o prazo de triagem
  segue a ordem de chegada, então a fila usa a ordem da API em vez de reordenar no front.
- **"Iniciar triagem" na fila**: a linha da lista de recebidas não traz `allowedTransitions` (a caixa não tem esse
  campo); o botão aparece em toda linha de recebidas para quem tem a permissão de triagem (a rota já exige) e a API
  decide (recusa explicada e lista recarregada).
- **Quem pode ser bloqueado pela Gestora (pendência dependente da API)**: a API não oferece à Gestora uma lista de toda
  a equipe; a escolha usa só as analistas elegíveis da denúncia (`/assignable-users`, que inclui a responsável atual).
  Bloquear outra Gestora ou o DPO fica pendente até a API ter essa lista (pedido registrado no backlog da API pelo
  coordenador, decisão do usuário).
- **DPO e o conflito** (decisão do usuário): o DPO não tem nenhum botão no detalhe, nem o de declarar conflito (D20 ao
  pé da letra), embora a API aceite a autodeclaração de quem lê; o botão depende de `reports.triage` ou
  `reports.treat`. O conflito de um DPO é registrado pela Gestora (depende da pendência acima).
- **Responsável e prioridade em denúncia encerrada**: os controles somem quando a denúncia tem data de encerramento (o
  campo da API), sem copiar a lista de status encerrados.
- **Testes contra a API real**: a Gestora criada pelo teste da equipe passa a ter também o perfil de Analista (para
  poder ser responsável); o caso termina arquivado, para que a desativação da pessoa no fim não seja recusada por ter
  denúncia aberta atribuída. A segunda denúncia (conflito) é enviada pela rota pública, sem login.
- **Fora do escopo**: BREP-04 (mensagens), BREP-05 (anexos), BCASE-07 (prazo de resposta vencido), BCASE-08 (legal
  hold), revelação de identidade (08) e o filtro por categoria da caixa (pendência da 007).
