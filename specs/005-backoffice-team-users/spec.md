# Feature Specification: Gestão da equipe no backoffice

**Feature Branch**: `main` (sem branch de feature, por decisão do usuário)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Etapa 5 da ordem de implementação do backlog do front (`docs/tarefas/README.md`), "Backoffice, equipe":
BADM-01 a BADM-05 (`docs/tarefas/09-backoffice-usuarios-e-configuracoes.md`). Os IDs, os critérios de aceite dessas
tarefas e as decisões do registro (`canal-denuncias-api/docs/adr/README.md`: D20, D21, D47, D53 a D56 e D59 a D63)
valem como requisitos. Ficam fora, por serem do marco Produção e dependerem de rotas que a API ainda não tem (CAT-02,
CAT-03 e RET-04): BADM-06 (prazos e retenção), BADM-07 (categorias) e BADM-08 (próximos expurgos). As rotas desta
feature (USERS-02 a USERS-06) já existem na API (feature 005 dela), com o contrato em
`canal-denuncias-api/specs/005-team-user-management/contracts/users-api.md`; onde o backlog do front e esse contrato
diferem, vale o contrato.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ver a equipe (Priority: P1)

O Administrador abre "Usuários e perfis" e vê a equipe interna: nome, e-mail, perfis, status, se o segundo fator está
cadastrado, se a pessoa ainda precisa trocar a senha provisória e o último acesso. Filtra por status e por perfil e
carrega mais pessoas quando a lista é longa.

**Why this priority**: é a porta de entrada de todas as outras ações sobre a equipe (BADM-01) e o único jeito de o
Administrador saber quem tem acesso ao canal.

**Independent Test**: com o simulador e com a API real, entrar como Administrador, abrir a tela, conferir as colunas,
filtrar por status e por perfil e carregar a página seguinte; entrar com outro perfil e conferir que a tela não aparece
no menu nem abre pelo endereço.

**Acceptance Scenarios**:

1. **Given** um Administrador autenticado, **When** abre "Usuários e perfis", **Then** vê a lista com nome, e-mail,
   perfis, status, segundo fator (cadastrado ou não), troca de senha pendente e último acesso (ou "nunca entrou").
2. **Given** a lista, **When** escolhe um status ou um perfil, **Then** a lista mostra só as pessoas que atendem aos
   filtros, e os dois filtros podem ser combinados e limpos.
3. **Given** mais pessoas do que cabem numa página, **When** escolhe "Carregar mais", **Then** as próximas aparecem
   abaixo das já carregadas, sem repetir nem perder ninguém, e o botão some quando não há mais.
4. **Given** uma pessoa sem a permissão de gerir a equipe, **When** procura a tela no menu ou abre o endereço, **Then**
   não vê o item no menu e o endereço mostra a tela de acesso negado (regra da feature 004).
5. **Given** nenhuma pessoa com os filtros escolhidos, **When** a lista carrega, **Then** aparece uma mensagem de lista
   vazia com a opção de limpar os filtros.

---

### User Story 2 - Cadastrar uma pessoa da equipe (Priority: P1)

O Administrador cadastra uma pessoa com nome, e-mail e perfis. O sistema gera uma senha provisória, que aparece uma
única vez, com botão de copiar e o aviso para entregá-la por um canal seguro. Ao fechar o aviso, a senha some e não
pode ser vista de novo; no primeiro acesso a pessoa troca a senha e cadastra o segundo fator (feature 004).

**Why this priority**: sem o cadastro, ninguém além do primeiro Administrador entra no backoffice (BADM-02).

**Independent Test**: cadastrar uma pessoa, conferir que a senha provisória aparece uma vez, copiar, fechar e conferir
que ela não reaparece (nem voltando nem recarregando) e que a pessoa entra na lista com troca de senha pendente; com a
API real, entrar com essa pessoa e conferir que o primeiro acesso pede a troca da senha.

**Acceptance Scenarios**:

1. **Given** o formulário de cadastro, **When** o Administrador informa nome, e-mail e ao menos um perfil e confirma,
   **Then** a pessoa é cadastrada e a senha provisória aparece uma única vez, com "Copiar" e o aviso de entrega por
   canal seguro.
2. **Given** a senha provisória na tela, **When** o Administrador fecha o aviso, **Then** a senha é apagada da memória,
   não reaparece em nenhuma tela e a lista mostra a pessoa nova.
3. **Given** a senha provisória na tela, **When** o Administrador recarrega a página, volta no navegador ou sai da tela,
   **Then** a senha não reaparece.
4. **Given** o formulário, **When** algum campo está vazio, o e-mail é inválido, o nome passa de 120 caracteres, o
   e-mail passa de 254 ou nenhum perfil foi marcado, **Then** a tela avisa antes do envio, junto do campo.
5. **Given** um e-mail que já pertence a alguém da equipe, **When** o Administrador confirma, **Then** vê a mensagem
   própria de e-mail já cadastrado no campo de e-mail, sem perder o que digitou nos outros campos.
6. **Given** a cópia da senha não ser possível no navegador, **When** o Administrador escolhe "Copiar", **Then** a tela
   orienta a selecionar e copiar a senha manualmente.

---

### User Story 3 - Corrigir o nome e mudar o status (Priority: P1)

O Administrador corrige o nome de uma pessoa e muda o status dela: bloquear (impedimento temporário), desativar
(saída da equipe; ninguém é apagado) ou reativar. Bloquear e desativar pedem confirmação e avisam que as sessões da
pessoa serão encerradas na hora. Ninguém muda o próprio status.

**Why this priority**: tirar o acesso de quem saiu ou de uma conta comprometida é uma ação de segurança imediata
(BADM-03); sem ela, o Administrador teria de pedir ao suporte técnico.

**Independent Test**: bloquear e desativar uma pessoa, conferir a confirmação com o aviso de sessões encerradas e o
novo status na lista; reativar; corrigir o nome; tentar desativar quem tem denúncias atribuídas e conferir a mensagem
com a quantidade; conferir que a própria linha não oferece mudança de status; com a API real, conferir que a sessão da
pessoa bloqueada termina.

**Acceptance Scenarios**:

1. **Given** uma pessoa ativa, **When** o Administrador escolhe bloquear ou desativar, **Then** vê uma confirmação que
   diz o que acontece (bloqueio é temporário; desativação é a saída da equipe) e que as sessões abertas da pessoa
   serão encerradas na hora; só depois de confirmar o status muda.
2. **Given** uma pessoa bloqueada ou desativada, **When** o Administrador escolhe reativar e confirma, **Then** a
   pessoa volta a poder entrar.
3. **Given** a própria linha, **When** o Administrador procura as ações de status, **Then** elas não aparecem para si
   mesmo (D21).
4. **Given** uma pessoa com denúncias atribuídas, **When** o Administrador tenta desativá-la, **Then** vê a mensagem de
   que ela tem N denúncias atribuídas e que elas precisam ser reatribuídas pelo Gestor antes, e o status não muda. O
   bloqueio continua permitido.
5. **Given** o último Administrador ativo, **When** alguém tenta bloqueá-lo ou desativá-lo, **Then** vê a mensagem
   própria de que o sistema não pode ficar sem Administrador ativo, e o status não muda.
6. **Given** uma pessoa, **When** o Administrador corrige o nome (de 1 a 120 caracteres) e salva, **Then** o nome novo
   aparece na lista. O e-mail não é editável.

---

### User Story 4 - Ajustar os perfis (Priority: P2)

O Administrador marca e desmarca os perfis de uma pessoa, vendo a descrição de cada um. Na própria linha, os controles
ficam desabilitados com a explicação de que os próprios perfis só podem ser alterados por outro Administrador.

**Why this priority**: necessário para organizar a equipe e o acesso às denúncias (BADM-04), mas o cadastro já define
os perfis iniciais.

**Independent Test**: mudar os perfis de uma pessoa e conferir a lista; abrir a própria linha e conferir os controles
desabilitados com a explicação; tentar tirar o perfil de Administrador do último Administrador ativo e tirar o de
Analista de quem tem denúncias atribuídas, conferindo as mensagens próprias.

**Acceptance Scenarios**:

1. **Given** a edição de perfis, **When** abre, **Then** cada perfil aparece em caixa de seleção com a descrição do que
   ele permite, e pelo menos um perfil precisa ficar marcado.
2. **Given** a própria linha, **When** o Administrador abre os perfis dele, **Then** os controles aparecem desabilitados
   com a frase "Seus perfis só podem ser alterados por outro administrador" (D21).
3. **Given** outra pessoa com o perfil de Administrador, **When** o Administrador marca também perfis que leem
   denúncias, **Then** a mudança é aceita (o Administrador pode acumular perfis, D21).
4. **Given** o último Administrador ativo, **When** alguém tenta tirar dele o perfil de Administrador, **Then** vê a
   mensagem própria de que o sistema não pode ficar sem Administrador ativo, e os perfis não mudam.
5. **Given** uma pessoa com denúncias atribuídas, **When** o Administrador tenta tirar dela o perfil de Analista,
   **Then** vê a mensagem com a quantidade de denúncias atribuídas, e os perfis não mudam.

---

### User Story 5 - Redefinir o segundo fator (Priority: P2)

Quando alguém perde o celular ou os códigos de recuperação, o Administrador redefine o segundo fator da pessoa, depois
de uma confirmação que explica que ela vai cadastrar o autenticador de novo no próximo login.

**Why this priority**: é o único caminho para recuperar o acesso de quem perdeu o segundo fator (BADM-05); acontece
pouco, mas sem ele a pessoa fica sem acesso.

**Independent Test**: redefinir o segundo fator de uma pessoa, conferir a confirmação e, na lista, que ela passa a
aparecer sem segundo fator; conferir que a própria linha não oferece a ação; com a API real, entrar com a pessoa e
conferir que o cadastro do autenticador é pedido de novo.

**Acceptance Scenarios**:

1. **Given** uma pessoa com segundo fator, **When** o Administrador escolhe redefinir, **Then** vê uma confirmação
   dizendo que a pessoa vai cadastrar o autenticador de novo no próximo login e que os códigos de recuperação antigos
   deixam de valer; só depois de confirmar a ação acontece.
2. **Given** a redefinição feita, **When** a lista atualiza, **Then** a pessoa aparece sem segundo fator.
3. **Given** a própria linha, **When** o Administrador procura a ação, **Then** ela não aparece para si mesmo.

---

### Edge Cases

- **Perfil retirado durante o uso**: se quem está na tela deixa de ser Administrador ativo (outro Administrador tirou
  o perfil), a próxima ação recebe recusa da API; a tela mostra acesso negado, e o menu se ajusta na próxima leitura
  das permissões (regra da feature 004).
- **Pessoa alterada por outro Administrador ao mesmo tempo**: a ação usa o estado devolvido pela API, que vale como
  verdade; a linha é atualizada com ele.
- **Mudança sem efeito**: escolher o status atual ou o mesmo conjunto de perfis não muda nada; a tela não pede
  confirmação de algo que não muda e não mostra mensagem de sucesso.
- **Pessoa que não existe mais na lista** (id inválido ou removida da visão): mensagem de não encontrada e a lista
  recarrega.
- **Senha provisória e saída da sessão**: se a sessão expira ou a pessoa sai com a senha provisória na tela, a senha
  some junto com os demais dados (encerramento da feature 004).
- **Erro de rede ou do servidor** em qualquer ação: mensagem padrão do backoffice; o formulário mantém o que foi
  digitado (exceto a senha provisória, que só existe depois do sucesso).
- **Carregar mais com filtros trocados no meio**: trocar um filtro recomeça a lista do início; uma página que chega
  depois da troca é descartada.
- **Lista longa em tela estreita**: a lista continua usável em 320 px e com zoom de 200%, sem rolagem horizontal da
  página.

## Requirements _(mandatory)_

### Functional Requirements

**Lista da equipe (BADM-01)**

- **FR-001**: A tela "Usuários e perfis" DEVE ficar disponível só para quem tem a permissão efetiva de gerir a equipe
  devolvida pela API no perfil da sessão; o menu e a rota usam essa permissão (feature 004), e a API continua sendo a
  autoridade.
- **FR-002**: A lista DEVE mostrar, para cada pessoa, nome, e-mail, perfis (com o nome em português), status, se o
  segundo fator está cadastrado, se a troca da senha provisória está pendente e o último acesso (data e hora no formato
  da equipe, ou "nunca entrou").
- **FR-003**: A lista DEVE permitir filtrar por status (ativo, bloqueado, desativado) e por perfil, combináveis, e
  limpar os filtros.
- **FR-004**: A lista DEVE carregar por páginas, com "Carregar mais" seguindo o cursor devolvido pela API, sem repetir
  nem perder pessoas; trocar um filtro recomeça do início e descarta páginas atrasadas.

**Cadastro (BADM-02)**

- **FR-005**: O cadastro DEVE pedir nome (1 a 120 caracteres), e-mail (até 254, formato válido) e ao menos um perfil
  (até os 5 existentes), validando antes do envio.
- **FR-006**: A senha provisória devolvida pela API DEVE aparecer uma única vez, num aviso com "Copiar" e a orientação
  de entregá-la por canal seguro; ao fechar o aviso, sair da tela, recarregar ou encerrar a sessão, ela DEVE ser
  apagada da memória e não pode reaparecer.
- **FR-007**: E-mail já cadastrado DEVE mostrar mensagem própria no campo de e-mail, mantendo os outros campos.
- **FR-008**: Quando a cópia não for possível, a tela DEVE orientar a copiar manualmente; a senha não pode ser baixada
  em arquivo.

**Nome e status (BADM-03)**

- **FR-009**: O Administrador DEVE poder corrigir o nome de qualquer pessoa da equipe, inclusive o próprio; o e-mail
  não é editável.
- **FR-010**: O Administrador DEVE poder bloquear, desativar e reativar outra pessoa. Bloquear e desativar DEVEM pedir
  confirmação com o aviso de que as sessões abertas da pessoa serão encerradas na hora.
- **FR-011**: A própria linha NÃO DEVE oferecer mudança de status (D21).
- **FR-012**: A recusa por denúncias atribuídas ao desativar DEVE mostrar a quantidade informada pela API e a
  orientação de pedir a reatribuição ao Gestor.
- **FR-013**: A recusa por último Administrador ativo DEVE ter mensagem própria, em status e em perfis.

**Perfis (BADM-04)**

- **FR-014**: A edição de perfis DEVE mostrar cada perfil em caixa de seleção com a descrição do que ele permite e
  exigir ao menos um perfil marcado.
- **FR-015**: Na própria linha, os controles de perfis DEVEM aparecer desabilitados com a frase "Seus perfis só podem
  ser alterados por outro administrador" (D21).
- **FR-016**: O Administrador DEVE poder acumular perfis que leem denúncias (D21).
- **FR-017**: A recusa por denúncias atribuídas ao tirar o perfil de Analista DEVE mostrar a quantidade informada pela
  API.

**Segundo fator (BADM-05)**

- **FR-018**: O Administrador DEVE poder redefinir o segundo fator de outra pessoa, depois de uma confirmação que
  explica que ela vai cadastrar o autenticador de novo no próximo login e que os códigos antigos deixam de valer.
- **FR-019**: A própria linha NÃO DEVE oferecer a redefinição do segundo fator.

**Comum**

- **FR-020**: Toda ação DEVE atualizar a linha com o estado devolvido pela API e anunciar o resultado de forma
  acessível; ações sem efeito (mesmo status, mesmos perfis) não pedem confirmação nem mostram sucesso.
- **FR-021**: Ações que mudam status, perfis ou segundo fator DEVEM ficar indisponíveis enquanto a anterior não
  terminar, para não enviar duas vezes.
- **FR-022**: As telas DEVEM funcionar em 320 px e com zoom de 200%, só com teclado, com foco visível e sem violação
  séria ou crítica na verificação automática de acessibilidade.
- **FR-023**: Os fluxos principais (lista, cadastro com senha provisória, status, perfis e segundo fator) DEVEM ser
  verificados de ponta a ponta contra o simulador e contra a API real.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: nome, e-mail, perfis, status e último acesso da equipe (necessários para gerir o
  acesso) e a senha provisória da pessoa recém-cadastrada, exibida uma única vez para ser entregue por canal seguro.
  Nenhum dado de denúncia aparece nesta feature; a quantidade de denúncias atribuídas é só um número.
- **Storage and URL**: a senha provisória fica só na memória da tela do aviso e some ao fechar, sair, recarregar ou
  encerrar a sessão; nunca vai para a URL, `localStorage`, `sessionStorage`, IndexedDB, cookies, console ou arquivo.
  Filtros e cursor da lista não levam e-mail nem nome na URL. Os dados da equipe vivem só na tela e somem no
  encerramento da sessão (feature 004).
- **External requests**: nenhuma. Nenhum asset novo de terceiros.
- **Permissions**: todas as ações são protegidas pela API com a permissão de gerir a equipe, só do Administrador
  (D54, D55, negação por padrão); a API também recusa mudar o próprio status, perfis ou segundo fator (D21) e deixar o
  sistema sem Administrador ativo. O front só reflete: esconde o item do menu, a rota e as ações sobre si mesmo, e
  trata as recusas com mensagens próprias. Bloquear ou desativar encerra as sessões da pessoa no servidor; a proteção
  contra escrita de outra origem é a da API (D63).
- **Accessibility**: confirmações em diálogo com foco no título e retorno do foco ao botão de origem; aviso da senha
  provisória com a senha legível por leitor de tela e o resultado da cópia anunciado; controles desabilitados com a
  explicação ligada a eles (não só a cor); lista com cabeçalhos e status em texto; mensagens de erro ligadas aos campos.

### Key Entities _(include if feature involves data)_

- **Pessoa da equipe**: nome, e-mail, perfis (Administrador, Gestor de compliance, Analista, Encarregado de dados,
  Auditor), status (ativo, bloqueado, desativado), segundo fator cadastrado ou não, troca de senha pendente, último
  acesso, criação e última alteração. Nunca é apagada, só desativada.
- **Senha provisória**: texto gerado pela API no cadastro, entregue uma única vez; não existe depois de fechado o aviso.
- **Página da lista**: pessoas de uma página e o cursor da próxima, mais os filtros de status e perfil.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Um Administrador cadastra uma pessoa e copia a senha provisória em menos de 1 minuto, sem ajuda.
- **SC-002**: Em 100% dos casos, a senha provisória não reaparece depois de fechado o aviso, inclusive ao voltar,
  recarregar ou sair, e nunca aparece na URL, no armazenamento do navegador ou no console.
- **SC-003**: Em 100% das recusas da API (último Administrador ativo, denúncias atribuídas, e-mail já cadastrado,
  ação sobre si mesmo), a tela mostra a mensagem própria e o dado não muda.
- **SC-004**: Depois de bloquear ou desativar uma pessoa, a próxima ação dela no backoffice já é recusada e ela volta ao
  login.
- **SC-005**: Nenhuma ação sobre o próprio status, perfis ou segundo fator está disponível na própria linha.
- **SC-006**: A lista com filtros e "Carregar mais" mostra todas as pessoas que atendem aos filtros, sem repetição, em
  100% dos testes com mais de uma página.
- **SC-007**: Nenhum teste de ponta a ponta desta feature registra requisição externa, dado sensível em URL,
  armazenamento ou console, ou violação de CSP; os fluxos principais passam contra o simulador e contra a API real.

## Assumptions

- **Contrato vale sobre o backlog**: as diferenças entre o BADM e o contrato da API seguem o contrato: a proteção de si
  mesmo vale para status, perfis e segundo fator (o backlog só citava desativar e perfis); a recusa por denúncias
  atribuídas também acontece ao tirar o perfil de Analista; o e-mail não é editável; a regra de USERS-04 está fechada
  (desativar quem tem denúncias atribuídas é recusado com a quantidade; bloquear é permitido).
- **Reativar**: incluído, porque o contrato aceita qualquer status e, sem ele, um bloqueio não teria volta pela tela. A
  reativação também pede confirmação, sem o aviso de sessões.
- **Descrições dos perfis**: textos curtos derivados da matriz de acesso da API (ACL-01): Administrador gere equipe e
  configurações; Gestor de compliance tria, atribui e acompanha todas as denúncias; Analista trata as denúncias
  atribuídas; Encarregado de dados lê denúncias e cuida da retenção; Auditor lê a trilha de auditoria e os relatórios.
  Conferidos com a API no plano.
- **E-mail no cadastro**: a tela exige formato de e-mail, além do tamanho; a API só limita o tamanho. A validação da
  tela só melhora a experiência e é mais estrita que a da API (um e-mail fora do formato é recusado antes do envio).
- **Senha provisória sem download**: só cópia e leitura na tela, para não deixar arquivo com a senha no computador.
- **Detalhe por pessoa**: as ações ficam na própria lista (sem uma tela de detalhe separada); a rota de leitura de uma
  pessoa da API pode ser usada para atualizar a linha.
- **Sessões encerradas do lado da pessoa afetada**: o encerramento é feito pela API; do lado dela, vale o tratamento de
  401 da feature 004.
- **Testes contra a API real**: precisam de uma conta de Administrador de teste com segundo fator utilizável (segredo
  conhecido só por variável de ambiente, nunca em arquivo); as pessoas criadas pelos testes ficam desativadas no fim,
  porque ninguém é apagado.
- **Contrato publicado**: as rotas já existem na API; o front usa o contrato publicado desde o início, sem respostas
  descritas à mão (a forma de fazer isso é decidida no plano).
- **Fora do escopo**: BADM-06 a BADM-08 (Produção), sessões ativas de outras pessoas, apagar pessoas e alterar
  e-mail.
