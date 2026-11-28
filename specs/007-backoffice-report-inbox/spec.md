# Feature Specification: Caixa e detalhe de denúncias no backoffice

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Etapa 6 da ordem de implementação do backlog do front (`docs/tarefas/README.md`), "Backoffice, tratativa",
na parte que a API já entrega: BREP-01 (caixa de denúncias), BREP-02 (detalhe: relato) e BREP-06 (acesso negado), de
`docs/tarefas/06-backoffice-caixa-e-detalhe.md`. Os critérios de aceite dessas tarefas e as decisões do registro
(`canal-denuncias-api/docs/adr/README.md`: D20, D21, D23 e D56) valem como requisitos. As rotas já existem na API
(feature 009 dela: REP-03 e REP-04), com o contrato em
`canal-denuncias-api/specs/009-reports-submission-reading/contracts/denuncias-api.md` e `openapi/admin.json`; onde o
backlog do front e esse contrato diferem, vale o contrato. Ficam fora, porque dependem de rotas que a API ainda não tem:
BREP-03 (histórico, CASE-07), BREP-04 (mensagens, MSG-03 e MSG-04), BREP-05 (anexos, ATT-03 e ATT-04, marco Produção) e,
da BREP-06, a volta para a caixa depois de declarar conflito de interesse (BCASE-06, ACL-02).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ver as denúncias que posso tratar (Priority: P1)

Quem trata denúncias (Gestor de compliance, Encarregado de dados ou Analista) abre a "Caixa de denúncias" e vê, numa
tabela, as denúncias que o perfil alcança: protocolo, categoria, tipo de denunciante, status, prioridade, responsável,
recebimento e prazo. As vencidas vêm primeiro e ficam destacadas; quando a denúncia aguarda o denunciante, o prazo da
equipe aparece como suspenso. A lista é longa: a pessoa carrega mais denúncias abaixo das já carregadas.

**Why this priority**: é a porta de entrada de toda a tratativa (BREP-01). Sem ela, a equipe não sabe o que chegou nem o
que está vencendo.

**Independent Test**: com o simulador e com a API real, entrar com um perfil que lê denúncias, abrir a caixa, conferir
as colunas, o destaque das vencidas, o prazo suspenso e "Carregar mais"; entrar como Administrador ou Auditor e conferir
que a caixa não aparece no menu nem abre pelo endereço.

**Acceptance Scenarios**:

1. **Given** uma pessoa com a permissão de listar denúncias, **When** abre a caixa, **Then** vê a tabela com protocolo,
   categoria, tipo de denunciante, status, prioridade (ou "Sem prioridade"), responsável (ou "Sem responsável"), data e
   hora do recebimento e prazo, na ordem da API (vencidas primeiro, depois por prazo, sem prazo no fim).
2. **Given** uma denúncia com o prazo vencido, **When** aparece na caixa, **Then** o prazo vem destacado com texto
   ("Vencida"), não só com cor.
3. **Given** uma denúncia aguardando o denunciante, **When** aparece na caixa, **Then** o prazo aparece como
   "Suspenso (aguardando o denunciante)", sem data (D23); uma denúncia encerrada aparece sem prazo.
4. **Given** mais denúncias do que cabem numa página, **When** escolhe "Carregar mais", **Then** as próximas aparecem
   abaixo, sem repetir nem perder nenhuma, e o botão some quando não há mais.
5. **Given** um Analista, **When** abre a caixa, **Then** vê só as denúncias atribuídas a ele, porque a API aplica o
   escopo; a tela não filtra nada por conta própria.
6. **Given** uma pessoa sem a permissão de listar denúncias (Administrador ou Auditor sem outro perfil), **When**
   procura a caixa no menu ou abre o endereço, **Then** não vê o item no menu e o endereço mostra a tela de acesso
   negado (regra da feature 004).
7. **Given** nenhuma denúncia no escopo, **When** a caixa carrega, **Then** aparece uma mensagem de caixa vazia.

---

### User Story 2 - Filtrar a caixa (Priority: P1)

A pessoa filtra a caixa por status, prioridade, "atribuídas a mim" e "vencidas", combina os filtros e os limpa. Os
filtros ficam no endereço da página, para voltar, recarregar ou compartilhar o mesmo recorte com a equipe.

**Why this priority**: com o volume de um canal real, a caixa sem filtro não serve para o dia a dia (BREP-01).

**Independent Test**: aplicar cada filtro e combinações, conferir que a lista muda, que o endereço reflete os filtros,
que recarregar mantém o recorte e que "Limpar filtros" volta à caixa completa.

**Acceptance Scenarios**:

1. **Given** a caixa, **When** escolhe um status, uma prioridade, "atribuídas a mim" ou "vencidas", **Then** a lista
   mostra só as denúncias que atendem a todos os filtros escolhidos, recomeçando do início.
2. **Given** filtros aplicados, **When** recarrega a página ou volta a ela pelo histórico do navegador, **Then** os
   mesmos filtros continuam aplicados.
3. **Given** filtros sem nenhuma denúncia, **When** a lista carrega, **Then** aparece a mensagem de lista vazia com a
   opção de limpar os filtros.
4. **Given** um endereço com um filtro inválido (valor desconhecido), **When** a página abre, **Then** o filtro inválido
   é ignorado e a caixa abre sem ele, sem mensagem de erro.

---

### User Story 3 - Ler o relato de uma denúncia (Priority: P1)

A pessoa abre uma denúncia da caixa e vê os metadados (protocolo, categoria, tipo de denunciante, status, desfecho,
prioridade, responsável, recebimento, prazo, encerramento) e o relato completo enviado pelo denunciante: descrição,
quando aconteceu, onde, sistemas afetados, tipos de dados, envolvidos, como soube e evidências. A tela informa se a
denúncia tem identificação lacrada, sem mostrá-la. Ao sair da tela, o relato some da memória.

**Why this priority**: ler o relato é o que permite apurar (BREP-02); as abas seguintes (histórico, mensagens, anexos)
dependem de rotas que ainda não existem.

**Independent Test**: abrir uma denúncia pela caixa e pelo endereço direto, conferir metadados e relato (inclusive com
campos opcionais ausentes e textos com marcação, que aparecem como texto), sair e voltar e conferir que o relato é
buscado de novo; abrir com o Encarregado de dados e conferir que não há nenhum botão de ação.

**Acceptance Scenarios**:

1. **Given** uma denúncia no escopo, **When** a pessoa a abre, **Then** vê os metadados e o relato completo, com cada
   campo opcional ausente ou vazio indicado como "Não informado", e textos exibidos como texto (nunca
   interpretados como marcação).
2. **Given** uma denúncia com identificação, **When** o detalhe abre, **Then** aparece a indicação "O denunciante se
   identificou; a identidade fica lacrada", sem nenhum dado da identidade.
3. **Given** o Encarregado de dados, **When** abre qualquer denúncia, **Then** a tela é só de leitura, sem nenhum botão
   de ação (D20).
4. **Given** o detalhe aberto, **When** a pessoa sai da tela (voltar, outro item do menu, encerramento da sessão),
   **Then** o relato deixa de existir na memória da página e só volta se a denúncia for aberta de novo.
5. **Given** a caixa, **When** a pessoa volta do detalhe, **Then** a caixa reabre com os mesmos filtros.

---

### User Story 4 - Denúncia inexistente, fora do alcance ou expurgada (Priority: P2)

Quem abre uma denúncia que não existe, que está fora do seu escopo ou que foi expurgada pela política de retenção vê uma
mensagem clara, sem confirmar a existência de denúncias que não pode ver.

**Why this priority**: protege o sigilo (a mesma resposta para "não existe" e "sem acesso", BREP-06) e explica o caso
da retenção (BREP-02), mas só acontece com endereço digitado, link antigo ou mudança de escopo.

**Independent Test**: abrir pelo endereço uma denúncia inexistente, uma fora do escopo (Analista com denúncia de outra
pessoa) e uma expurgada; conferir as mensagens e que as duas primeiras são idênticas.

**Acceptance Scenarios**:

1. **Given** uma denúncia inexistente ou fora do escopo, **When** a pessoa a abre, **Then** vê exatamente a mesma
   mensagem, "Denúncia não encontrada ou sem acesso", com o caminho de volta para a caixa.
2. **Given** uma denúncia expurgada, **When** a pessoa a abre, **Then** vê "Denúncia expurgada pela política de
   retenção", sem nenhum dado dela.
3. **Given** um endereço com identificador malformado, **When** a página abre, **Then** vê a mesma mensagem de
   "não encontrada ou sem acesso".

---

### Edge Cases

- A sessão expira ou é encerrada com a caixa ou o detalhe abertos: vale o encerramento único da feature 004, e o relato
  some junto com a tela.
- Falha de rede ou erro do servidor ao carregar a caixa ou o detalhe: mensagem padrão com "Tentar de novo"; ao falhar o
  "Carregar mais", as denúncias já carregadas continuam na tela.
- Cofre de chaves indisponível (o relato não pode ser aberto): mensagem padrão de indisponibilidade, sem dado parcial
  do relato.
- A pessoa perde a permissão de listar ou ler enquanto usa a tela: a recusa da API mostra a mensagem de acesso
  negado e a tela fica sem dados; o menu se ajusta na próxima leitura das permissões.
- Filtro "atribuídas a mim" para o Analista: equivale à caixa inteira (o escopo dele já são as atribuídas).
- Denúncia sem categoria ativa (categoria desativada depois do envio): o nome da categoria continua aparecendo, como
  a API envia.
- Relato com o tamanho máximo (10.000 caracteres de descrição, 20 envolvidos): a tela continua legível em 320 px, com
  quebra de linha, sem rolagem horizontal da página.
- Dois cliques seguidos em "Carregar mais": uma única busca da próxima página.
- Cursor da próxima página recusado pela API (expirado ou inválido): a caixa recomeça do início com os mesmos filtros,
  sem perder o recorte.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: A caixa DEVE listar as denúncias que a API devolve para a pessoa, com protocolo, categoria, tipo de
  denunciante, status, prioridade, responsável, data e hora do recebimento e prazo, na ordem da API.
- **FR-002**: A caixa DEVE destacar o prazo vencido com texto e não só com cor, seguindo o indicador de vencida que a API
  envia (o front não calcula prazo).
- **FR-003**: Para denúncias aguardando o denunciante, o prazo DEVE aparecer como suspenso, sem data (D23); para
  denúncias encerradas, sem prazo.
- **FR-004**: A caixa DEVE carregar mais denúncias pelo cursor da API ("Carregar mais"), sem paginação por número, sem
  repetir nem perder itens, e sem disparar duas buscas da mesma página.
- **FR-005**: A caixa DEVE oferecer os filtros de status, prioridade, "atribuídas a mim" e "vencidas", combináveis e com
  "Limpar filtros"; cada mudança recomeça a lista do início.
- **FR-006**: Os filtros DEVEM ficar na query string da página (não são dados sensíveis) e ser restaurados ao
  recarregar ou voltar; valores desconhecidos DEVEM ser ignorados sem erro.
- **FR-007**: O status, a prioridade, o tipo de denunciante, o desfecho e os tipos de dados DEVEM aparecer com rótulos em
  português, e o status com o componente de status do design system (texto e cor).
- **FR-008**: Datas e horas DEVEM aparecer com hora exata, no formato da equipe.
- **FR-009**: O item "Caixa de denúncias" do menu e a rota da caixa DEVEM depender só da permissão de listar denúncias
  informada pela API; a rota do detalhe, da permissão de ler denúncias.
- **FR-010**: O detalhe DEVE mostrar os metadados (protocolo, categoria, tipo de denunciante, status, desfecho,
  prioridade, responsável, recebimento, prazo e encerramento) e o relato (descrição, quando aconteceu, onde, sistemas
  afetados, tipos de dados, envolvidos, como soube e evidências), sempre como texto.
- **FR-011**: O detalhe DEVE indicar se a denúncia tem identificação, sem mostrar nenhum dado da identidade.
- **FR-012**: O detalhe DEVE ser só de leitura nesta feature: nenhum botão de ação para nenhum perfil (o DPO continua
  sem ações quando a tratativa chegar, D20).
- **FR-013**: O relato DEVE existir só na memória da tela do detalhe e ser descartado ao sair dela, inclusive no
  encerramento da sessão.
- **FR-014**: Denúncia inexistente, fora do escopo ou com identificador malformado DEVE mostrar a mesma mensagem
  ("Denúncia não encontrada ou sem acesso"), com caminho de volta para a caixa.
- **FR-015**: Denúncia expurgada DEVE mostrar "Denúncia expurgada pela política de retenção", sem dados dela.
- **FR-016**: Erros de carregamento DEVEM mostrar a mensagem padrão do backoffice e oferecer "Tentar de novo", sem
  perder o que já estava carregado na caixa.
- **FR-017**: Voltar do detalhe para a caixa DEVE manter os filtros aplicados.
- **FR-018**: As telas DEVEM seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade), funcionar em
  320 px e com zoom de 200%, só com teclado, com foco visível e sem violação séria ou crítica na verificação automática
  de acessibilidade, nos temas claro e escuro.
- **FR-019**: Os fluxos principais (caixa com filtros e "Carregar mais", detalhe, não encontrada e expurgada) DEVEM ser
  verificados de ponta a ponta contra o simulador; a caixa e o detalhe, também contra a API real, com uma pessoa de
  perfil que lê denúncias criada pelo próprio teste e desativada no fim.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: o relato completo da denúncia (pode conter dados pessoais de terceiros, de clientes e
  de colaboradores), necessário para apurar; metadados (protocolo, categoria, status, responsável). A identidade do
  denunciante nunca aparece (só a indicação de que existe).
- **Storage and URL**: o relato vive só na memória da tela do detalhe e some ao sair, ao recarregar ou no encerramento
  da sessão; nunca vai para a URL, `localStorage`, `sessionStorage`, IndexedDB, cookies, console, título da página ou
  arquivo. A URL leva só o identificador interno da denúncia (não o protocolo) e os filtros da caixa (status,
  prioridade, "atribuídas a mim", "vencidas"), que não são dados sensíveis. O protocolo aparece na tela, mas não no
  título nem na URL.
- **External requests**: nenhuma. Nenhum asset novo de terceiros.
- **Permissions**: listar exige `reports.list` e ler exige `reports.read`, ambos verificados pela API, que também aplica
  o escopo por perfil (Gestor e DPO todas menos as bloqueadas por conflito; Analista só as atribuídas) e devolve a
  mesma resposta para inexistente e fora do escopo. Cada abertura do detalhe é auditada pela API. O front só reflete as
  permissões do `/me` no menu e nas rotas; não filtra, não esconde nem calcula nada que caiba à API.
- **Accessibility**: tabela com cabeçalhos de coluna e, em telas estreitas, leitura linear sem perder a associação
  entre rótulo e valor; status, prioridade e vencida em texto (WCAG 1.4.1); filtros com rótulos e resultado da
  filtragem anunciado; foco no título ao abrir o detalhe e, ao voltar para a caixa, no link do protocolo de onde a
  pessoa saiu (ou no título da caixa, se a denúncia não estiver mais carregada); "Carregar
  mais" com o foco mantido e a quantidade nova anunciada.

### Key Entities _(include if feature involves data)_

- **Resumo da denúncia** (item da caixa): identificador interno, protocolo, categoria (código e nome), tipo de
  denunciante, status, prioridade (opcional), responsável (opcional), recebimento, prazo (opcional) e se está vencida.
  Nunca traz o relato.
- **Detalhe da denúncia**: o resumo mais se tem identificação, desfecho (opcional), encerramento (opcional) e o relato.
- **Relato**: descrição, quando aconteceu (data ou mês), onde, sistemas afetados, tipos de dados, envolvidos (nome e
  função, até 20) e como soube e evidências, todos opcionais menos a descrição.
- **Página da caixa**: resumos de uma página e o cursor da próxima, mais os filtros aplicados.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Uma pessoa da equipe encontra uma denúncia vencida atribuída a ela e abre o relato em menos de 30
  segundos, partindo da caixa.
- **SC-002**: Em 100% dos testes com mais de uma página, a caixa com filtros e "Carregar mais" mostra todas as denúncias
  do recorte, sem repetição.
- **SC-003**: Em 100% dos casos, o relato não existe mais na página depois de sair do detalhe, e nunca aparece na URL,
  no título, no armazenamento do navegador ou no console.
- **SC-004**: A mensagem de "inexistente" e a de "fora do escopo" são idênticas em 100% dos testes.
- **SC-005**: Nenhuma denúncia vencida ou aguardando o denunciante é apresentada só pela cor: 100% têm o texto
  correspondente.
- **SC-006**: Nenhum teste de ponta a ponta desta feature registra requisição externa, dado sensível em URL,
  armazenamento ou console, ou violação de CSP; caixa e detalhe passam contra o simulador e contra a API real.

## Assumptions

- **Contrato vale sobre o backlog**: os campos, filtros, ordem e erros seguem o contrato da API (feature 009). A
  resposta para inexistente e fora do escopo é 404 (não 403); o 403 da rota fica para quem não tem a permissão, e a
  tela de acesso negado da feature 004 cobre esse caso.
- **Filtro por categoria: pendência dependente da API** (decisão do usuário, opção A): o backlog pede o filtro por
  categoria, mas a única lista de categorias com o identificador usado pelo filtro exige a permissão de gerir
  categorias, só do Administrador, que não lê a caixa; a lista pública não traz o identificador. O filtro fica pendente
  até a API oferecer uma lista de categorias legível com `reports.list` (pedido registrado no backlog da API pelo
  coordenador). A categoria continua visível em cada linha.
- **Filtro por responsável**: só "atribuídas a mim" (o backlog não pede escolher outra pessoa; a lista da equipe é do
  Administrador).
- **Tabela e telas estreitas** (decisão do usuário): tabela de dados numa região rolável rotulada; em telas estreitas
  só a tabela rola na horizontal, nunca a página.
- **Prazo suspenso e sem prazo**: com prazo nulo, a tela mostra "suspenso" quando o status é aguardando o denunciante e
  "sem prazo" em qualquer outro status; não calcula datas nem copia a lista de status encerrados da API.
- **Sem abas vazias**: o detalhe mostra só o relato e os metadados; as abas de anexos, mensagens, notas, histórico e
  identidade do placeholder saem até as features que as implementam.
- **Página da caixa**: tamanho de página decidido no plano dentro do limite do contrato (1 a 100).
- **Testes contra a API real**: a conta de teste (Administradora) não lê denúncias; o teste da equipe passa a criar a
  pessoa com perfil de Gestor, e, depois do primeiro acesso dela, ela abre a caixa e o detalhe de uma denúncia enviada
  pelo portal no mesmo teste, que desativa a pessoa no fim. Equipe e caixa compartilham uma única entrada da
  Administradora; as entradas por execução são contadas e ficam em 8 ou menos por conta a cada 15 minutos.
- **Fora do escopo**: BREP-03, BREP-04, BREP-05, ações de tratativa (07-backoffice-triagem-e-tratativa), revelação de
  identidade (08), conflito de interesse e a volta para a caixa depois dele (BCASE-06).
