# Feature Specification: Anexos e identidade do denunciante no backoffice

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: itens do backoffice cuja API já está pronta: BREP-05 (anexos no detalhe da denúncia, de
`docs/tarefas/06-backoffice-caixa-e-detalhe.md`) e BIDV-01 a BIDV-04 (pedido de revelação da identidade, fila do DPO,
decisão e visualização dentro da janela, de `docs/tarefas/08-backoffice-identidade.md`), mais o proxy do backoffice
aceitando o envio de arquivos. Contratos da API: anexos (feature 013 da API,
`canal-denuncias-api/specs/013-report-attachments/contracts/anexos-api.md`) e cofre de identidade (feature 014 da API,
`canal-denuncias-api/specs/014-identity-vault/contracts/identidade-api.md`). Os critérios de aceite das tarefas e as
decisões do registro (`canal-denuncias-api/docs/adr/README.md`: D20, D24, D25, D56, D64, D65) valem como requisitos;
onde o backlog do front e o contrato diferem, vale o contrato (a varredura sempre "limpa", a rota do download por
denúncia, a fila com a justificativa em cada item e sem rota de detalhe do pedido).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ver, baixar e enviar anexos da denúncia (Priority: P1)

Quem lê a denúncia (Gestora, Analista responsável ou DPO) abre a aba "Anexos" do detalhe e vê os arquivos guardados:
nome, tipo, tamanho, quem enviou (o denunciante ou o nome da pessoa da equipe) e quando. Baixa um arquivo para abrir
fora do sistema; o app nunca mostra o conteúdo. Quem trata a denúncia aberta envia um arquivo da equipe (PDF, PNG, JPEG
ou texto, até 10 MB), que passa pelo antivírus antes de entrar na lista.

**Why this priority**: as evidências enviadas pelo denunciante são parte central da apuração; sem a aba, a equipe não
tem como acessá-las.

**Independent Test**: com o simulador, abrir a aba como Gestora, Analista responsável e DPO; conferir a lista, o
download (nome do arquivo, sem abrir no app), o envio (só para quem trata, só em denúncia aberta), as validações antes
do envio e cada recusa da API. Contra a API real, a Gestora envia um PDF e o baixa.

**Acceptance Scenarios**:

1. **Given** quem lê a denúncia, **When** abre a aba "Anexos", **Then** vê os anexos na ordem de envio, cada um com o
   nome, o tipo ("PDF", "Imagem PNG", "Imagem JPEG", "Texto"), o tamanho legível, quem enviou ("Denunciante" ou o nome
   da pessoa da equipe), a data e hora exatas e, quando houver, que veio com uma mensagem; e um aviso de que só ficam
   guardados arquivos aprovados pelo antivírus.
2. **Given** uma denúncia sem anexos, **When** a aba abre, **Then** a tela diz que ainda não há anexos.
3. **Given** um anexo na lista, **When** a pessoa escolhe "Baixar", **Then** o navegador salva o arquivo com o nome da
   lista, sem abrir o conteúdo dentro do app, e o download é anunciado.
4. **Given** quem trata a denúncia aberta, **When** abre a aba, **Then** vê "Enviar arquivo" com os tipos aceitos e o
   tamanho máximo, e o aviso de que o arquivo da equipe fica só para a equipe.
5. **Given** um arquivo de tipo fora da lista, vazio ou acima de 10 MB, **When** a pessoa o escolhe, **Then** a tela
   explica o motivo e não envia.
6. **Given** um arquivo válido, **When** a pessoa envia, **Then** a tela mostra que o arquivo está sendo enviado e
   verificado e, aceito, o arquivo entra no fim da lista com o nome dela e o envio é anunciado.
7. **Given** uma recusa da API (tipo não aceito, ameaça encontrada pelo antivírus, tamanho, limite de anexos, arquivo
   vazio, denúncia encerrada, antivírus fora do ar ou muitos envios ao mesmo tempo), **When** a resposta chega,
   **Then** a tela mostra a mensagem própria daquela recusa, na voz do design system, e a lista continua como estava.
8. **Given** o DPO (ou quem só lê), **When** abre a aba, **Then** lê e baixa, sem "Enviar arquivo" (D20).
9. **Given** uma denúncia encerrada, **When** quem trata abre a aba, **Then** lê e baixa e vê que a denúncia não aceita
   novos arquivos.

---

### User Story 2 - Pedir a revelação e ver a identidade dentro da janela (Priority: P1)

Numa denúncia em que o denunciante se identificou, quem pode pedir a revelação (Gestora ou Analista responsável) abre a
aba "Identidade", escreve a justificativa (50 a 2.000 caracteres), ciente de que o pedido e cada visualização ficam na
trilha de auditoria, e envia. Enquanto o pedido está pendente, a aba mostra o status em vez de um novo formulário.
Depois que o DPO aprova, a mesma pessoa vê "Mostrar identidade" com a contagem regressiva da janela; cada clique busca a
identidade de novo e é auditado. A identidade some da tela e da memória ao fim da janela, ao sair da aba, ao sair do
detalhe e ao encerrar a sessão.

**Why this priority**: é o único caminho legítimo para a equipe conhecer quem se identificou, com quatro olhos e
janela curta (D24); a aba sem o fluxo deixa a identificação do envio sem uso.

**Independent Test**: com o simulador, como Gestora numa denúncia com identificação: pedir com justificativa curta
(recusada pelo campo) e válida; ver o status pendente; numa denúncia com pedido aprovado, mostrar a identidade, ver a
contagem e conferir que ela some ao trocar de aba e ao fim da janela; conferir que nada vai para URL, título,
armazenamento ou console. Contra a API real, a Gestora pede, o DPO aprova e a Gestora vê a identidade.

**Acceptance Scenarios**:

1. **Given** uma denúncia sem identificação, **When** qualquer pessoa abre o detalhe, **Then** não há aba
   "Identidade".
2. **Given** uma denúncia com identificação e quem pode pedir a revelação, **When** abre o detalhe, **Then** vê a aba
   "Identidade"; quem não pode pedir (o DPO) não vê a aba e continua vendo, no relato, o aviso de que a identidade fica
   lacrada.
3. **Given** a aba aberta sem pedido pendente nem aprovado em vigor, **When** a pessoa vê o formulário, **Then** há o
   campo "Justificativa" com contador (50 a 2.000), o aviso de que o pedido e cada visualização ficam registrados na
   trilha de auditoria e de que o DPO decide, e o histórico dos pedidos da denúncia (status e datas).
4. **Given** uma justificativa com menos de 50 caracteres, só espaços ou acima de 2.000, **When** tenta enviar,
   **Then** a tela mostra o erro do campo e não envia.
5. **Given** uma justificativa válida, **When** envia, **Then** o pedido aparece como pendente ("Aguardando a decisão
   do DPO"), o formulário some e o envio é anunciado.
6. **Given** um pedido pendente de outra pessoa, **When** a aba abre, **Then** a tela diz que já há um pedido pendente
   nesta denúncia, sem formulário.
7. **Given** um pedido próprio aprovado e dentro da janela, **When** a aba abre, **Then** vê "Mostrar identidade", o
   tempo restante da janela e o aviso de que cada clique fica registrado na trilha de auditoria; a identidade não é
   buscada antes do clique.
8. **Given** o clique em "Mostrar identidade", **When** a resposta chega, **Then** a tela mostra o nome e, se
   informados, o cargo e o contato, com a contagem regressiva até o fim da janela.
9. **Given** a identidade na tela, **When** a janela termina, a pessoa troca de aba, sai do detalhe ou a sessão
   termina, **Then** a identidade some da tela e da memória; ao fim da janela, a tela anuncia que a janela terminou e o
   pedido passa a aparecer como expirado.
10. **Given** um pedido rejeitado ou expirado, **When** a aba abre, **Then** o histórico mostra o status e o
    formulário volta a aparecer para um novo pedido.
11. **Given** as recusas da API (já há pedido pendente, denúncia sem identificação, pedido não aprovado, janela
    vencida, pedido de outra pessoa, serviço de identidade indisponível), **When** a resposta chega, **Then** a tela
    mostra a mensagem própria, mantém a justificativa escrita quando for o caso e atualiza o status dos pedidos.

---

### User Story 3 - Fila de pedidos e decisão do DPO (Priority: P1)

O DPO abre "Pedidos de identidade" no menu e vê os pedidos de revelação: protocolo, categoria, quem pediu, quando,
status e, ao abrir o pedido, a justificativa e o link para a denúncia (só leitura, D20). Filtra por status. Nos pedidos
que pode decidir, aprova (vendo a duração da janela e confirmando) ou rejeita (confirmando). Quem pediu nunca vê os
botões no próprio pedido.

**Why this priority**: sem a decisão do DPO, nenhum pedido avança; a fila é a única tela do DPO no fluxo.

**Independent Test**: com o simulador, como DPO: abrir a fila pelo menu, filtrar por status, abrir um pedido, aprovar
(com a janela no diálogo) e rejeitar outro; conferir que pedidos já decididos não têm botões, a recusa de pedido já
decidido e "Carregar mais". Como Gestora, conferir que o menu não tem a fila e a rota é negada.

**Acceptance Scenarios**:

1. **Given** quem pode decidir pedidos (DPO), **When** entra no backoffice, **Then** o menu tem "Pedidos de
   identidade"; quem não pode não vê o item, e a rota leva a "Acesso negado".
2. **Given** a fila, **When** abre, **Then** lista os pedidos na ordem da API com protocolo, categoria, quem pediu,
   data do pedido e status; um filtro "Status" (Todos, Pendentes, Aprovados, Rejeitados, Expirados) fica no endereço.
3. **Given** um pedido na lista, **When** o DPO o abre, **Then** vê a justificativa (ou que ela não está mais
   disponível, na denúncia expurgada), quem decidiu e quando (se decidido), até quando vale a janela (se aprovado) e o
   link "Abrir denúncia".
4. **Given** um pedido que o DPO pode decidir, **When** escolhe "Aprovar", **Then** um diálogo mostra a duração da
   janela de visualização ("A pessoa que pediu poderá ver a identidade por 30 minutos a partir de agora") e pede
   confirmação; confirmado, o pedido passa a aprovado com o fim da janela e a decisão é anunciada.
5. **Given** um pedido que o DPO pode decidir, **When** escolhe "Rejeitar" e confirma, **Then** o pedido passa a
   rejeitado e a decisão é anunciada.
6. **Given** um pedido que o DPO não pode decidir (já decidido ou feito pela própria pessoa), **When** a lista
   aparece, **Then** o pedido não tem botões de decisão.
7. **Given** o pedido decidido por outra pessoa enquanto o diálogo estava aberto, **When** confirma, **Then** a tela diz
   que o pedido já foi decidido e atualiza a fila; um 403 (pedido da própria pessoa) diz que ela não pode decidir este
   pedido e esconde os botões.
8. **Given** mais pedidos do que cabem numa página, **When** escolhe "Carregar mais", **Then** os próximos aparecem sem
   repetir nem perder nenhum.

---

### User Story 4 - Proxy do backoffice aceitando os arquivos (Priority: P2)

Em produção e no desenvolvimento, o envio de um arquivo de até 10 MB pela equipe chega à API, que decide o tamanho e
responde com as recusas do contrato; o proxy não corta o envio antes (hoje o limite padrão de 1 MB do nginx recusaria
qualquer arquivo maior).

**Why this priority**: sem isso, o envio da US1 falha em produção para quase todo arquivo real; é configuração, sem
tela.

**Independent Test**: com o build de produção (nginx) e o simulador, enviar um arquivo de pouco mais de 1 MB pela tela
e conferir que ele chega; no proxy de desenvolvimento, conferir o mesmo pelo teste do proxy.

**Acceptance Scenarios**:

1. **Given** o nginx do backoffice, **When** a equipe envia um arquivo de até 10 MB para a rota de anexos, **Then** o
   pedido chega inteiro à API, sem ser guardado em disco pelo proxy antes de seguir, com tempo de resposta suficiente
   para a verificação do antivírus.
2. **Given** um corpo acima do limite do proxy (11 MB), **When** chega ao nginx, **Then** é recusado pelo proxy.
3. **Given** qualquer outra rota da API, **When** recebe um pedido, **Then** continua com o limite padrão.
4. **Given** a CSP do backoffice, **When** a mudança entra, **Then** ela continua igual (nenhum afrouxamento).

### Edge Cases

- A Analista é retirada da denúncia (ou a denúncia é expurgada) com a aba de anexos ou de identidade aberta: a próxima
  leitura ou escrita responde "não encontrada" (ou "expurgada"); a tela mostra a mensagem da feature 007 e descarta
  relato, anexos e identidade.
- Dois cliques seguidos em "Baixar", "Enviar arquivo", "Enviar pedido", "Mostrar identidade", "Aprovar" ou
  "Rejeitar": um único pedido.
- O anexo some entre a lista e o download (404): a tela avisa que não foi possível baixar e recarrega a lista; se a
  denúncia saiu do escopo, a recarga leva à mensagem da feature 007.
- Falha de integridade no download (500): mensagem padrão; nada é salvo.
- Nome de arquivo longo, com acentos ou com marcação: aparece como texto, sem quebrar a lista em 320 px; o nome salvo
  é o da lista.
- O relógio do computador da pessoa está errado: a contagem da janela usa a hora da API (cabeçalho `Date` da resposta),
  não o relógio local puro.
- A janela termina entre o clique e a resposta: a API recusa com janela vencida; a tela diz que a janela terminou e
  atualiza o status.
- A pessoa clica de novo em "Mostrar identidade" com a identidade já na tela: nova busca (nova linha na trilha), com o
  aviso visível antes do clique.
- O DPO aprovou e a lista de parâmetros não pôde ser lida: o diálogo de aprovação diz que a janela segue o parâmetro
  "Janela de revelação de identidade" das configurações, sem inventar um número.
- Pedidos de denúncias em que o DPO tem bloqueio por conflito não aparecem na fila (regra da API).
- Denúncia expurgada com pedido na fila: a justificativa vem vazia; a tela diz que a justificativa não está mais
  disponível.
- Sessão encerrada (inatividade, limite, outra aba) com a identidade na tela: a rota é destruída e a identidade some com
  ela.

## Requirements _(mandatory)_

### Functional Requirements

**Anexos (BREP-05)**

- **FR-001**: O detalhe DEVE ter a aba "Anexos", para todos que leem a denúncia, buscada só quando a aba aparece pela
  primeira vez (cada leitura é auditada).
- **FR-002**: A lista DEVE mostrar, na ordem da API, nome, tipo legível, tamanho legível, quem enviou ("Denunciante" ou
  o nome da pessoa da equipe), a data e hora exatas e se veio com uma mensagem; um aviso fixo DEVE dizer que só ficam
  guardados arquivos aprovados pelo antivírus (o contrato só guarda arquivos limpos; as recusas ficam na trilha).
- **FR-003**: "Baixar" DEVE buscar o arquivo pela API e entregá-lo ao navegador como download, com o nome da lista,
  sem abrir o conteúdo no app, sem prévia e sem link direto para a API.
- **FR-004**: "Enviar arquivo" DEVE aparecer só para quem pode tratar a denúncia e só em denúncia não encerrada; o
  arquivo é recusado antes do envio se o tipo não for PDF, PNG, JPEG ou texto, se estiver vazio ou passar de 10 MB,
  com a mensagem do motivo.
- **FR-005**: O envio aceito DEVE acrescentar o anexo à lista e ser anunciado; durante o envio, a tela DEVE indicar que
  o arquivo está sendo enviado e verificado, e o botão não aceita novo envio.
- **FR-006**: Cada recusa do envio DEVE ter mensagem própria: tipo não aceito (415), ameaça encontrada (422), acima do
  tamanho (413, com o máximo informado pela API), limite de anexos (409, com o máximo informado), arquivo vazio ou
  envio inválido (400), denúncia encerrada (409, com o bloco da tratativa atualizado e sem novo envio), antivírus
  indisponível (503 com código), muitos envios ao mesmo tempo (503 com código); outro 5xx com a mensagem padrão;
  404 e 410 com as mensagens da feature 007 e o descarte dos dados da tela.
- **FR-007**: Os anexos da equipe enviados por esta tela DEVEM ser internos (sem ligação a mensagem), e a tela DEVE
  dizer isso a quem envia.

**Identidade (BIDV-01 e BIDV-04)**

- **FR-008**: O detalhe DEVE ter a aba "Identidade" só quando a denúncia tem identificação e a pessoa pode pedir a
  revelação; os pedidos da denúncia só são buscados quando a aba aparece.
- **FR-009**: O formulário DEVE aceitar justificativa de 50 a 2.000 caracteres, não só espaços, com contador, erro do
  campo e o aviso de que o pedido e cada visualização ficam na trilha de auditoria; DEVE ficar escondido enquanto houver
  pedido pendente (de qualquer pessoa) ou pedido próprio aprovado dentro da janela.
- **FR-010**: A aba DEVE mostrar o status dos pedidos da denúncia (pendente, aprovado com o fim da janela, rejeitado,
  expirado), com datas, distinguindo os pedidos da própria pessoa.
- **FR-011**: "Mostrar identidade" DEVE aparecer só para quem fez o pedido, só com o pedido aprovado e só dentro da
  janela, com o aviso de que cada clique é auditado e a contagem regressiva visível; a identidade só é buscada no
  clique.
- **FR-012**: A identidade DEVE sumir da tela e da memória ao fim da janela, ao trocar de aba, ao sair do detalhe e ao
  encerrar a sessão; nunca DEVE ir para URL, título, armazenamento do navegador, console, log, notificação ou anúncio.
- **FR-013**: A contagem da janela DEVE usar o fim da janela informado pela API e a hora da API, não um prazo calculado
  no front.
- **FR-014**: As recusas DEVEM ter mensagem própria: pedido pendente (409; o status é atualizado), denúncia sem
  identificação (409), justificativa recusada (400; o texto fica), pedido não aprovado ou janela vencida (403; a
  identidade some e o status é atualizado), pedido inexistente ou de outra pessoa (404 do pedido), serviço de
  identidade indisponível (503 com código); 404 e 410 da denúncia com as mensagens da feature 007.

**Fila e decisão do DPO (BIDV-02 e BIDV-03)**

- **FR-015**: A rota "Pedidos de identidade" DEVE existir só para quem pode decidir pedidos (permissão do `/me`), com o
  item no menu; o filtro "Status" DEVE ficar no endereço; a lista segue o cursor da API ("Carregar mais"), com o cursor
  só em memória.
- **FR-016**: Cada pedido DEVE mostrar protocolo, categoria, quem pediu, data do pedido e status, e, ao abrir, a
  justificativa, a decisão (quem e quando), o fim da janela e o link para a denúncia.
- **FR-017**: Os botões "Aprovar" e "Rejeitar" DEVEM aparecer só quando a API diz que o pedido pode ser decidido pela
  pessoa; os dois pedem confirmação, e a aprovação mostra a duração da janela lida dos parâmetros da API.
- **FR-018**: A decisão aceita DEVE atualizar o pedido na lista com a resposta da API (sem nova leitura da fila) e ser
  anunciada; 409 de pedido já decidido DEVE avisar e recarregar a fila; 403 DEVE avisar que a pessoa não pode decidir
  e esconder os botões; 404 e 410 DEVEM avisar e recarregar a fila.

**Proxy, simulador e transversais**

- **FR-019**: O nginx do backoffice DEVE aceitar, só na rota de envio de anexos da equipe, corpos de até 11 MB, sem
  guardar o corpo antes de repassar e com 60 segundos de espera pela resposta; o proxy de desenvolvimento DEVE aceitar o
  mesmo tamanho e tempo; a CSP NÃO DEVE mudar; a decisão DEVE ser registrada.
- **FR-020**: O simulador DEVE ter as rotas novas (três de anexos e seis de identidade) no formato da API, conferidas
  contra `openapi/admin.json`, com cenários para as recusas.
- **FR-021**: Anexos, justificativas e identidade DEVEM existir só na memória dos componentes da rota (detalhe ou fila)
  e ser descartados ao sair, inclusive no encerramento da sessão.
- **FR-022**: Toda tela e diálogo DEVEM seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade): 320 px,
  zoom de 200%, teclado, foco visível e previsível, anúncios das mudanças, sem violação séria ou crítica na verificação
  automática, nos temas claro e escuro.
- **FR-023**: Os fluxos DEVEM ser verificados de ponta a ponta contra o simulador; contra a API real, reaproveitando a
  Gestora já criada pelo teste da equipe e um DPO criado no mesmo fluxo, sem nenhuma entrada a mais da Administradora.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: nome, cargo e contato de quem denunciou (o dado mais sensível do sistema), só para quem
  pediu, só dentro da janela; justificativas dos pedidos (só na fila do DPO); nomes dos arquivos e nomes de pessoas da
  equipe; o conteúdo dos anexos nunca aparece no app (só download).
- **Storage and URL**: identidade, justificativas e lista de anexos vivem só em sinais dos componentes da rota e somem
  ao sair, ao recarregar e no encerramento da sessão; a identidade também some ao trocar de aba e ao fim da janela. O
  arquivo baixado vira um `Blob` local liberado logo depois do clique. Nada disso vai para URL, título,
  `localStorage`, `sessionStorage`, IndexedDB, cookies, console, notificação, anúncio ou arquivo além do próprio
  download. O filtro da fila leva só o status (não é dado sensível); ids de pedido e de anexo nunca vão para a URL; o
  link "Abrir denúncia" usa o id interno, como a caixa.
- **External requests**: nenhuma. Nenhum asset novo de terceiros; o download é feito por requisição à API na mesma
  origem (`connect-src 'self'`), sem abrir nova janela.
- **Permissions**: anexos — leitura e download com `reports.read` (inclui o DPO), envio com `reports.treat` (a API exige
  `treatAny` e o escopo); identidade — aba, pedido, pedidos da denúncia e visualização com `identity.request` (Gestora e
  Analista responsável; a API garante quatro olhos e "só quem pediu"); fila e decisão com `identity.approve` (DPO);
  parâmetros (janela) com a leitura dos parâmetros já permitida ao DPO. A API garante tudo; o front só reflete as
  permissões do `/me`, o `hasIdentity`, o `closedAt` e o `canDecide`, e traduz os códigos de erro (D56).
- **Proxy**: o aumento do limite de corpo vale só para a rota de envio de anexos do backoffice; o portal não muda nesta
  feature; a CSP e os cabeçalhos de segurança não mudam.
- **Accessibility**: listas com rótulo; campos com rótulo, contador e erro anunciado; botões com nome que diz o arquivo
  ("Baixar relatorio.pdf"); download, envio, pedido, decisão e fim da janela anunciados (`role="status"`), sem citar a
  identidade nem a justificativa; recusas em `role="alert"`; contagem regressiva com `role="timer"` (sem anúncio a cada
  segundo); diálogos de confirmação com o texto da consequência.

### Key Entities _(include if feature involves data)_

- **Anexo**: id, nome, tipo, tamanho em bytes, quem enviou (denunciante ou pessoa da equipe com id e nome), mensagem
  ligada (opcional), resultado da varredura (sempre limpo), data e hora exatas.
- **Pedido de revelação (visão de quem pede)**: id, status efetivo (pendente, aprovado, rejeitado, expirado), se é da
  própria pessoa, criado em, decidido em, fim da janela.
- **Pedido de revelação (visão do DPO)**: o mesmo, mais denúncia (id, protocolo, categoria), quem pediu, justificativa,
  quem decidiu e se a pessoa pode decidir.
- **Identidade revelada**: nome, cargo e contato opcionais, fim da janela; existe só na tela, só durante a janela.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Quem trata a denúncia baixa um anexo do denunciante em até 2 cliques a partir do detalhe e envia um
  arquivo da equipe em menos de 1 minuto, sem recarregar a página.
- **SC-002**: Em 100% dos testes, o DPO não tem "Enviar arquivo", nem aba "Identidade", nem botões de decisão em
  pedidos que não pode decidir; quem pede nunca vê os botões de decisão.
- **SC-003**: Em 100% dos testes, a identidade revelada não aparece na URL, no título, no armazenamento do navegador, no
  console, em anúncio ou em notificação, e some da tela em até 1 segundo depois do fim da janela ou da troca de aba.
- **SC-004**: O fluxo completo de revelação (pedido, aprovação pelo DPO e visualização) passa contra o simulador e
  contra a API real, sem entrada nova da conta de teste.
- **SC-005**: Um arquivo de 10 MB enviado pelo backoffice de produção chega à API (nenhuma recusa do proxy abaixo de 11
  MB), e a CSP continua idêntica.
- **SC-006**: Toda recusa do envio de anexo e do fluxo de identidade tem mensagem própria testada; nenhuma mostra o
  texto da API.

## Assumptions

- **Contrato vale sobre o backlog**: a varredura aparece como aviso fixo (só arquivos limpos são guardados), e o
  critério "resultado da varredura" da BREP-05 é ajustado no backlog; o download usa a rota por denúncia; a fila traz a
  justificativa em cada item e não há rota de detalhe do pedido ("abrir o pedido" expande o item na própria fila).
- **Anexos da equipe internos**: o envio pela aba "Anexos" não liga o arquivo a uma mensagem (o anexo fica só para a
  equipe). Ligar o arquivo a uma mensagem da equipe, que o tornaria visível ao denunciante, exigiria escolher a
  mensagem (e ler a conversa marca as mensagens do denunciante como lidas) ou anexar no envio da mensagem; fica fora
  desta feature e registrado como pendência.
- **Validação antes do envio**: tipo pela extensão e pelo tipo informado pelo navegador (PDF, PNG, JPEG, TXT), arquivo
  não vazio e até 10 MB (o padrão da API); a decisão final é da API (que confere o conteúdo), com as recusas
  traduzidas.
- **Aba "Identidade" só para quem pode pedir**: o DPO decide pela fila e nunca vê a identidade; para ele, o aviso de
  identidade lacrada no relato continua. Auditora e Administradora não leem denúncias.
- **Status do pedido**: o pendente pode ser de outra pessoa (a API aceita um pendente por denúncia); o pedido aprovado
  de outra pessoa aparece no histórico sem "Mostrar identidade".
- **Fila**: sem filtro, todos os status, na ordem da API; o filtro "Status" usa os status efetivos do contrato.
  Depois da decisão, o pedido é atualizado com a resposta (a fila não é relida, para não gerar outra linha de
  "pedidos vistos" na trilha); "quem decidiu" passa a ser a própria pessoa.
- **Janela no diálogo de aprovação**: lida dos parâmetros da API (`identityReveal.windowMinutes`) quando o diálogo
  abre; sem a leitura, o diálogo cita o parâmetro sem número.
- **Proxy**: `client_max_body_size 11m`, `proxy_request_buffering off` e `proxy_read_timeout 60s` só na rota de envio de
  anexos do backoffice (proposta da API); o proxy de desenvolvimento ganha o mesmo tempo de espera e nenhum limite menor
  que 11 MB.
- **e2e real**: no teste da equipe, a mesma Gestora envia um PDF e o baixa numa denúncia com identificação enviada pela
  rota pública do portal, pede a revelação; um DPO criado pela Administradora no mesmo teste (primeiro acesso num
  terceiro contexto) aprova pela fila; a Gestora vê a identidade e a vê sumir ao trocar de aba. O DPO fica desativado no
  fim, como a pessoa do teste.
- **Fora do escopo**: anexos no portal e identificação no envio (outra feature do front), anexos ligados a mensagem da
  equipe, prévia de arquivo no app, notificação de pedido novo ao DPO, expurgo e retenção.
