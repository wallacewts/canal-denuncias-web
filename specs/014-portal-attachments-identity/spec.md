# Feature Specification: Anexos e identificação opcional no portal

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: quatro itens do portal cuja API já está pronta: PNEW-07 (etapa de anexos no wizard) e PNEW-08 (etapa de
identificação opcional), de `docs/tarefas/01-portal-nova-denuncia.md`; PTRK-03 (complementos com anexos no
acompanhamento), de `docs/tarefas/03-portal-acompanhamento.md`; e o proxy do portal (nginx e proxy de desenvolvimento)
aceitando o tamanho dos anexos. Contratos da API: anexos (feature 013 da API,
`canal-denuncias-api/specs/013-report-attachments/contracts/anexos-api.md`; D94, D97, D98, D99) e identificação (feature
014 da API, `canal-denuncias-api/specs/014-identity-vault/contracts/identidade-api.md`). Os critérios de aceite das
tarefas e as decisões do registro (`canal-denuncias-api/docs/adr/README.md`) valem como requisitos; onde o backlog do
front e o contrato diferem, vale o contrato (o nome é obrigatório quando há identificação).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Anexar evidências ao enviar a denúncia (Priority: P1) 🎯 MVP

No wizard, depois dos envolvidos, a pessoa chega à etapa "Anexos" (opcional). Lê que os metadados (autor, GPS,
aparelho) são removidos no servidor e que é bom conferir o arquivo antes, escolhe até 5 arquivos (PDF, PNG, JPEG ou
texto, até 10 MB cada) e vê a lista com o nome, o tamanho e a opção de remover cada um. Arquivo de tipo ou tamanho fora
do permitido é recusado na hora, com o motivo. A revisão mostra quantos e quais arquivos serão enviados. Depois do envio
da denúncia, a tela do protocolo mostra o protocolo e a chave imediatamente e, abaixo, o andamento de cada anexo
(aguardando, enviando, enviado ou recusado com o motivo). Se algum falhar, a tela diz quais e orienta a enviá-los pelo
acompanhamento.

**Why this priority**: é a única forma de o denunciante entregar prova documental logo no relato (ATT-01/ATT-02); sem
ela, a pessoa precisa voltar depois com protocolo e chave.

**Independent Test**: com o simulador, escolher arquivos válidos e inválidos (tipo, tamanho, quantidade), enviar a
denúncia e conferir, na tela do protocolo, o andamento por arquivo, os anexos recebidos pelo simulador (um por
requisição, com a credencial aberta com o protocolo e a chave recém-criados), as recusas da API com o motivo e o
encerramento da credencial no fim; conferir que nenhum nome de arquivo vai para URL, título, armazenamento ou console.

**Acceptance Scenarios**:

1. **Given** a etapa "Anexos", **When** a pessoa a abre, **Then** vê o aviso de que os metadados são removidos no
   servidor e a sugestão de conferir o arquivo antes, os tipos aceitos, o tamanho máximo e a quantidade máxima, e pode
   seguir sem escolher nada.
2. **Given** arquivos válidos, **When** a pessoa os escolhe, **Then** cada um aparece na lista com o nome, o tamanho e
   o botão "Remover", e a tela anuncia quantos foram adicionados.
3. **Given** um arquivo de outro tipo, vazio ou acima de 10 MB, **When** a pessoa o escolhe, **Then** ele não entra na
   lista e a tela anuncia o motivo (tipo não aceito, arquivo vazio ou acima do tamanho), sem perder os já escolhidos.
4. **Given** 5 arquivos na lista, **When** a pessoa tenta adicionar mais, **Then** os excedentes não entram e a tela
   explica o limite.
5. **Given** arquivos na lista, **When** a pessoa chega à revisão, **Then** vê a quantidade e os nomes dos arquivos e o
   link para editar a etapa.
6. **Given** arquivos escolhidos, **When** a denúncia é enviada com sucesso, **Then** a tela do protocolo mostra o
   protocolo e a chave imediatamente e o andamento de cada anexo; os anexos são enviados um por vez, com a credencial
   aberta pelo próprio portal com o protocolo e a chave recém-criados, e essa credencial é encerrada no fim.
7. **Given** um anexo recusado pela API (tipo detectado não aceito, vírus encontrado, acima do tamanho, limite da
   denúncia, antivírus ou serviço indisponível, muitas tentativas), **When** o envio termina, **Then** a tela do
   protocolo mostra o motivo de cada recusa e orienta a reenviar pelo acompanhamento; os anexos aceitos continuam
   aceitos.
8. **Given** que a credencial não pôde ser aberta, **When** os anexos iam ser enviados, **Then** todos aparecem como não
   enviados, com a orientação de enviá-los pelo acompanhamento; o protocolo e a chave continuam na tela.
9. **Given** anexos ainda em envio, **When** a pessoa tenta concluir ou sair da tela do protocolo, **Then** a tela avisa
   que os anexos que faltam não serão enviados antes de deixar sair.

---

### User Story 2 - Identificar-se, se quiser (Priority: P2)

Depois dos anexos, a etapa "Identificação" (opcional) traz marcada a opção "Não quero me identificar". O texto explica
que a identidade fica lacrada, separada do relato, que só é revelada com justificativa e aprovação de outra pessoa e que
toda revelação é auditada. Se a pessoa escolher se identificar, informa o nome (obrigatório) e, se quiser, o cargo e o
contato, cada um com até 200 caracteres. A revisão mostra se a pessoa se identificou (e os dados informados). Se o
serviço de identidade estiver indisponível no envio, nada é gravado e a revisão explica que a pessoa pode tentar de novo
mais tarde ou enviar sem se identificar.

**Why this priority**: identificar-se é opcional e minoritário; o canal funciona sem isso, mas a pessoa que quer
retorno direto precisa do caminho (IDV-01).

**Independent Test**: com o simulador, passar pela etapa sem mexer (o envio não leva identificação), escolher se
identificar e conferir nome obrigatório, limites de 200 e "não só espaços", a revisão e o corpo enviado; simular o 503
`IDENTITY_SERVICE_UNAVAILABLE` e conferir a mensagem e o rascunho intacto.

**Acceptance Scenarios**:

1. **Given** a etapa "Identificação", **When** abre, **Then** "Não quero me identificar" está marcada, os campos não
   aparecem e o texto explica o lacre, a revelação com justificativa e aprovação de outra pessoa e a auditoria.
2. **Given** "Não quero me identificar", **When** a denúncia é enviada, **Then** o corpo não tem nenhum campo de
   identificação.
3. **Given** "Quero me identificar", **When** a pessoa tenta continuar sem nome, só com espaços ou com mais de 200
   caracteres em qualquer campo, **Then** o erro aparece ligado ao campo, é anunciado e a etapa não avança.
4. **Given** nome (e, se quiser, cargo e contato) preenchidos, **When** chega à revisão, **Then** a revisão diz que a
   pessoa se identificou e mostra os dados, com o link para editar; o envio leva só os campos preenchidos.
5. **Given** que a pessoa escolheu se identificar e depois voltou para "Não quero me identificar", **When** envia,
   **Then** nada do que foi digitado é enviado nem fica na memória.
6. **Given** o serviço de identidade indisponível (503 `IDENTITY_SERVICE_UNAVAILABLE`), **When** a pessoa envia,
   **Then** a revisão explica que nada foi enviado e que ela pode tentar de novo mais tarde ou editar a identificação para
   enviar sem se identificar; o rascunho continua intacto.

---

### User Story 3 - Complementar com anexos no acompanhamento (Priority: P2)

No acompanhamento, a pessoa vê os anexos da denúncia: os que enviou (como "anexo-N.ext") e os que a equipe mandou junto
com uma mensagem, cada um com autor ("Você" ou "Equipe de apuração"), data, tipo e tamanho, e pode baixá-los. No
formulário de mensagem, pode anexar arquivos junto com a mensagem ou enviá-los sozinhos, com as mesmas validações e
avisos do wizard. Com mensagem e anexos, a mensagem vai primeiro e os anexos são ligados a ela. Denúncia encerrada não
oferece envio de anexo.

**Why this priority**: o complemento depois do envio é o caminho para responder a uma pergunta da equipe com um
documento e para reenviar o que falhou no wizard.

**Independent Test**: com o simulador, abrir o acompanhamento, conferir a lista e o download, enviar anexo sozinho e com
mensagem (ligado ao id da mensagem), as recusas e a denúncia encerrada; conferir que o anexo sozinho em "Aguardando sua
resposta" não muda o status e que a tela orienta a escrever a mensagem.

**Acceptance Scenarios**:

1. **Given** o acompanhamento aberto, **When** a tela carrega, **Then** a seção "Anexos" lista os anexos em ordem de
   envio, com autor ("Você" ou "Equipe de apuração"), data (sem hora), tipo e tamanho; anexos ligados a uma mensagem
   também aparecem junto dela; sem anexos, a seção diz que ainda não há anexos.
2. **Given** um anexo na lista, **When** a pessoa escolhe "Baixar", **Then** o arquivo é baixado com o nome mostrado,
   sem abrir outra página e sem o conteúdo passar pela URL.
3. **Given** uma denúncia que aceita respostas, **When** a pessoa escolhe arquivos no formulário, **Then** valem as
   mesmas validações e avisos do wizard (tipos, tamanho, metadados removidos no servidor).
4. **Given** texto e arquivos, **When** envia, **Then** a mensagem é enviada primeiro e cada anexo depois, ligado a ela;
   a mensagem e os anexos aceitos aparecem na tela, e o andamento de cada anexo é mostrado.
5. **Given** só arquivos, **When** envia, **Then** os anexos são enviados sozinhos (sem mensagem) e aparecem na lista.
6. **Given** a denúncia em "Aguardando sua resposta", **When** a pessoa escolhe arquivos sem escrever, **Then** a tela
   avisa que o anexo sozinho não conta como resposta e que é preciso escrever a mensagem para responder à equipe.
7. **Given** recusas da API num anexo (as mesmas do wizard, inclusive o limite de anexos da denúncia com o número máximo
   informado pela API), **When** o envio termina, **Then** cada anexo recusado mostra o motivo e continua na lista para
   tentar de novo ou remover; a mensagem já enviada não é reenviada.
8. **Given** uma denúncia encerrada, **When** a tela carrega, **Then** a lista e o download continuam disponíveis, mas
   não há escolha nem envio de anexo; se a denúncia for encerrada durante o envio (409 `REPORT_CLOSED`), a tela recarrega
   o andamento e esconde o envio.

---

### User Story 4 - O proxy do portal aceita os anexos sem perder as garantias (Priority: P1)

O nginx do portal e o proxy de desenvolvimento aceitam um anexo de até 10 MB (mais a sobrecarga do multipart) na rota
de envio de anexos, sem guardar o corpo em disco antes de repassar, e continuam sem repassar IP nem cookies e sem
registrar acesso. As demais rotas continuam com o limite padrão.

**Why this priority**: sem isso, todo anexo acima de 1 MB é recusado pelo proxy antes de chegar à API.

**Independent Test**: pelo app (nginx de produção), enviar um anexo de exatamente 10 MB e conferir o 201; acima do
limite da API, o 413 com o código da API; acima do limite do proxy, o 413 do proxy tratado com a mesma mensagem; na
rota de anexos, nenhum cabeçalho de IP ou cookie chega à API e nenhum `Set-Cookie` volta.

**Acceptance Scenarios**:

1. **Given** um anexo de 10 MB, **When** é enviado pelo app, **Then** chega à API e é aceito.
2. **Given** um corpo acima do limite do proxy, **When** é enviado, **Then** o proxy recusa com 413 e a tela mostra a
   mesma mensagem de arquivo grande demais.
3. **Given** a rota de anexos, **When** a requisição passa pelo proxy, **Then** não leva `Cookie`, `X-Forwarded-For`,
   `X-Real-IP` nem `Forwarded`, e a resposta não traz `Set-Cookie`.
4. **Given** qualquer outra rota da API, **When** recebe um corpo acima de 1 MB, **Then** o proxy continua recusando.

---

### Edge Cases

- Credencial de acompanhamento já aberta para outra denúncia na mesma aba: os anexos do wizard vão sempre com a
  credencial da denúncia recém-enviada, nunca com a do acompanhamento aberto, e o acompanhamento aberto não é encerrado.
- A credencial do wizard expira (15 minutos) ou recebe 401 no meio dos envios: os anexos restantes aparecem como não
  enviados, com a orientação de usar o acompanhamento; a pessoa não é levada para a consulta.
- Inatividade de 30 minutos na tela do protocolo: o comprovante e o andamento dos anexos são apagados como hoje.
- Recarregar ou fechar a aba com anexos escolhidos: o aviso do navegador já existente vale também para eles (nada é
  salvo no navegador).
- Arquivo com extensão aceita mas conteúdo de outro tipo: o navegador não detecta; a API recusa com 415 e a tela mostra o
  motivo.
- Quantidade configurada na API diferente de 5: a API é a fonte da verdade; o 409 `ATTACHMENT_LIMIT_REACHED` mostra o
  número máximo informado pela API.
- 503 `ATTACHMENTS_BUSY` com `Retry-After`: o anexo aparece como recusado com a orientação de tentar de novo em
  instantes (no acompanhamento, ele continua na lista para tentar de novo).
- 413 do proxy (sem corpo da API) e 413 `ATTACHMENT_TOO_LARGE`: a mesma mensagem de tamanho.
- Nome de arquivo com caracteres especiais ou muito longo: aparece como texto (nunca HTML), quebrando a linha.
- Download que falha: mensagem na própria seção, sem sair da tela.
- Identificação preenchida e depois a pessoa escolhe "Não quero me identificar": os campos são apagados da memória.

## Requirements _(mandatory)_

### Functional Requirements

**Anexos no wizard (PNEW-07)**

- **FR-001**: O wizard DEVE ter a etapa opcional "Anexos" depois de "Envolvidos", com o aviso de remoção de metadados no
  servidor, a sugestão de conferir o arquivo, os tipos aceitos (PDF, PNG, JPEG, texto), o tamanho máximo (10 MB) e a
  quantidade máxima (5).
- **FR-002**: A validação no navegador DEVE seguir a da API (ATT-01): tipo pela extensão ou pelo tipo informado pelo
  navegador, arquivo não vazio, até 10 MB (10.485.760 bytes) e até 5 arquivos; recusas anunciadas, com o motivo, sem
  perder os já escolhidos. A API continua a fonte da verdade (tipo detectado pelo conteúdo e quantidade configurável).
- **FR-003**: Os arquivos escolhidos DEVEM ficar só na memória do fluxo de envio (como o rascunho), entrar no aviso de
  saída e de recarga e ser descartados ao sair do fluxo, ao concluir e por inatividade.
- **FR-004**: A revisão DEVE mostrar a quantidade e os nomes dos arquivos, com o link para editar a etapa.
- **FR-005**: Depois do 201 do envio, o portal DEVE abrir o acesso com o protocolo e a chave recebidos, enviar os
  anexos um por requisição com essa credencial, mostrar na tela do protocolo o andamento de cada anexo e encerrar a
  credencial no servidor ao terminar; o protocolo e a chave aparecem antes e independentemente do envio dos anexos.
- **FR-006**: A credencial do wizard NÃO DEVE substituir nem encerrar a credencial de um acompanhamento aberto na mesma
  aba, NÃO DEVE acionar o encerramento do acompanhamento (ida para a consulta) e DEVE existir só na memória do fluxo.
- **FR-007**: Recusas do envio de anexo DEVEM ter texto próprio por motivo: tipo não aceito (415), vírus encontrado
  (422), tamanho (413, da API ou do proxy), arquivo vazio ou envio inválido (400), limite da denúncia (409 com o máximo da
  API), denúncia encerrada (409), muitas tentativas (429, com a espera do `Retry-After`), recebimento ocupado (503
  `ATTACHMENTS_BUSY`), antivírus indisponível (503 `ANTIVIRUS_UNAVAILABLE`) e serviço indisponível (503 sem código e
  demais falhas); nenhuma usa o texto da API.
- **FR-008**: Se algum anexo não for enviado, a tela do protocolo DEVE dizer quais e orientar a reenviá-los pelo
  acompanhamento; sair ou concluir com anexos ainda em envio DEVE avisar antes.

**Identificação opcional (PNEW-08)**

- **FR-009**: O wizard DEVE ter a etapa opcional "Identificação" depois de "Anexos", com "Não quero me identificar"
  marcada por padrão e o texto sobre o lacre, a revelação com justificativa e aprovação de outra pessoa e a auditoria.
- **FR-010**: Ao escolher se identificar, nome DEVE ser obrigatório e cargo e contato opcionais, cada um de 1 a 200
  caracteres e não só espaços, com erros ligados aos campos e anunciados.
- **FR-011**: O envio DEVE levar `identity` só quando a pessoa escolheu se identificar, só com os campos preenchidos, e
  nunca um objeto vazio; voltar para "Não quero me identificar" DEVE apagar o que foi digitado.
- **FR-012**: A revisão DEVE mostrar se a pessoa se identificou (e os dados informados), com o link para editar.
- **FR-013**: O 503 `IDENTITY_SERVICE_UNAVAILABLE` DEVE ter mensagem própria na revisão (nada foi enviado; tentar de novo
  mais tarde ou editar a identificação para enviar sem se identificar), com o rascunho intacto; o 503 sem código continua
  com a mensagem de canal indisponível.

**Anexos no acompanhamento (PTRK-03)**

- **FR-014**: O acompanhamento DEVE listar os anexos da API (do denunciante e os da equipe ligados a mensagens da
  equipe), em ordem de envio, com autor ("Você" ou "Equipe de apuração"), data sem hora, tipo e tamanho, e mostrar junto
  de cada mensagem os anexos ligados a ela; falha da lista NÃO DEVE esconder o andamento nem as mensagens.
- **FR-015**: "Baixar" DEVE buscar o conteúdo pela API e salvar o arquivo no navegador com o nome mostrado, sem nova
  página e sem o conteúdo na URL; falha do download DEVE ter mensagem na própria seção.
- **FR-016**: O formulário de mensagem DEVE aceitar anexos com as mesmas validações e avisos do wizard; com texto, a
  mensagem vai primeiro e cada anexo depois, ligado ao id da mensagem; sem texto, os anexos vão sozinhos.
- **FR-017**: Em "Aguardando sua resposta", a tela DEVE avisar que o anexo sozinho não conta como resposta.
- **FR-018**: Recusas DEVEM usar os mesmos textos do wizard (FR-007); o anexo recusado continua no formulário para tentar
  de novo ou remover; a mensagem já enviada não é reenviada (a nova tentativa usa o mesmo id de mensagem).
- **FR-019**: Denúncia encerrada (`canReply` falso) NÃO DEVE oferecer escolha nem envio de anexo; o 409 `REPORT_CLOSED`
  no envio de anexo DEVE recarregar o andamento, como no envio de mensagem.
- **FR-020**: Respostas da lista, do envio e do download que chegarem depois do encerramento do acesso DEVEM ser
  descartadas, como as do andamento.

**Proxy, simulador e transversais**

- **FR-021**: O nginx do portal DEVE aceitar até 11 MB, sem guardar o corpo antes de repassar e com 60 s de espera da
  resposta, só na rota de envio de anexos, repetindo as garantias do proxy (sem IP, sem cookies nos dois sentidos, sem
  registro de acesso); o proxy de desenvolvimento DEVE aceitar o mesmo tamanho, com as mesmas garantias. A CSP não muda.
- **FR-022**: O simulador DEVE ter as rotas de anexos do denunciante no formato da API (envio multipart com detecção do
  tipo pelo conteúdo, recusas com os códigos, lista e download), conferidas contra `openapi/public.json`, e cenários para
  as recusas que o navegador não provoca sozinho.
- **FR-023**: Nomes de arquivo, conteúdo de anexo e dados de identificação NÃO DEVEM ir para URL, título, armazenamento
  do navegador, console, notificação ou log.
- **FR-024**: O aviso de privacidade e a ajuda DEVEM deixar de dizer que identificação e anexos estão disponíveis "quando
  disponível".
- **FR-025**: Toda tela nova DEVE seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade): 320 px, zoom
  de 200%, teclado, foco visível, anúncios das mudanças, sem violação séria ou crítica na verificação automática, nos
  temas claro e escuro.
- **FR-026**: Os fluxos DEVEM ser verificados de ponta a ponta contra o simulador; contra a API real, o envio com um
  anexo e com identificação e o anexo enviado pelo acompanhamento, dentro dos testes reais já existentes (sem abrir mais
  acessos do que o limite da API permite).

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: nomes e tamanhos dos arquivos escolhidos (o nome pode identificar quem denuncia), o
  conteúdo dos anexos (só no download), nome, cargo e contato de quem se identifica.
- **Storage and URL**: arquivos, nomes e identificação vivem só na memória do fluxo de envio (rota-pai do wizard) ou da
  tela do acompanhamento e somem ao sair, ao recarregar, ao concluir, por inatividade e no encerramento do acesso; nunca
  vão para URL, título, `localStorage`, `sessionStorage`, IndexedDB, cookies, console, notificação ou log. O download usa
  `Blob` e âncora com `download`, liberado em seguida; o nome salvo é o da API (`anexo-N.ext` para os do denunciante),
  nunca o nome original. A API não guarda o nome original dos arquivos do denunciante.
- **External requests**: nenhuma. A CSP (`connect-src 'self'`) não muda; o envio e o download vão pelo proxy `/api`.
- **Permissions**: o envio, a lista e o download usam a credencial do denunciante (Bearer só nas rotas `/me/`); a do
  wizard é aberta pelo próprio portal com o protocolo e a chave recém-criados e encerrada no fim. A API decide tipo,
  vírus, tamanho, quantidade e se a denúncia aceita anexo (`canReply`); o front só reflete.
- **Anonymity**: a equipe aparece só como "Equipe de apuração" nos anexos dela; a etapa de identificação começa em "Não
  quero me identificar" e explica o lacre; o proxy da rota de anexos continua sem IP e sem cookies e sem registro de
  acesso.
- **Accessibility**: escolha de arquivos por botão com rótulo (teclado), lista de arquivos com remover por teclado e foco
  previsível, recusas e andamento anunciados (`role="status"`/`role="alert"`), etapa de identificação com grupo de opções
  e campos com rótulo, contador e erro anunciado.

### Key Entities _(include if feature involves data)_

- **Arquivo escolhido**: o arquivo do navegador (nome, tamanho, tipo informado), só em memória até o envio.
- **Andamento do anexo**: arquivo, situação (aguardando, enviando, enviado, recusado) e motivo da recusa.
- **Anexo da denúncia** (da API): id opaco, nome (`anexo-N.ext` para o denunciante), tipo, tamanho, autor, id da
  mensagem ligada (ou nenhum) e data.
- **Identificação**: escolha (anônima ou identificada), nome, cargo e contato.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A pessoa anexa até 5 arquivos e envia a denúncia em menos de 1 minuto a mais do que o envio sem anexos
  (sem contar o tempo de envio dos arquivos), e vê o protocolo e a chave antes de os anexos terminarem.
- **SC-002**: Em 100% dos testes, nenhum nome de arquivo, conteúdo de anexo, dado de identificação ou credencial aparece
  na URL, no título, no armazenamento do navegador ou no console.
- **SC-003**: Em 100% dos testes de envio anônimo, o corpo do envio não tem identificação.
- **SC-004**: Toda recusa de anexo prevista no contrato tem texto próprio, verificado em teste.
- **SC-005**: Um anexo de 10 MB passa pelo proxy do portal e é aceito; as outras rotas continuam com o limite padrão.
- **SC-006**: O bundle inicial do portal não cresce mais que 2 kB (código novo sob demanda) e fica abaixo do aviso de
  440 kB.
- **SC-007**: Os fluxos passam contra o simulador; contra a API real, o envio com anexo e identificação e o anexo pelo
  acompanhamento passam.

## Assumptions

- **Contrato vale sobre o backlog**: nome obrigatório na identificação (IDV-01); anexos um por requisição; lista e
  download do denunciante (D98, D99); o anexo sozinho não muda o status (Q5 da feature 013 da API).
- **Credencial do wizard**: o backlog (PNEW-07) e a API preveem que o portal abre o acesso com o protocolo e a chave
  recém-criados; isso gasta uma das 10 aberturas por protocolo a cada 15 minutos (sobram 9 para a consulta). A credencial
  é encerrada no servidor no fim, para não ficar uma credencial válida sem uso.
- **Quantidade máxima**: a rota pública não informa o parâmetro `attachments.reporterMaxFiles`; o wizard limita a 5 (o
  padrão da API e o número do backlog) e o 409 `ATTACHMENT_LIMIT_REACHED` (com o máximo da API) é a fonte da verdade.
  No acompanhamento, o navegador limita a 5 arquivos por envio e o total da denúncia fica com a API.
- **Andamento por arquivo**: a situação de cada arquivo (aguardando, enviando, enviado, recusado) com um indicador de
  atividade, sem porcentagem de bytes (o cliente gerado entrega só a resposta final).
- **Lista e download no acompanhamento**: entram com o PTRK-03 (D98: o denunciante vê os próprios anexos e os da equipe
  ligados a mensagens da equipe); sem eles, o anexo da equipe ficaria inacessível e a pessoa não veria o que enviou. A
  lista é buscada ao abrir o acompanhamento e depois de cada envio (cada leitura entra na trilha da API como
  `ATTACHMENTS_VIEWED`).
- **Identidade indisponível**: a tela não troca a escolha sozinha; a pessoa decide editar a identificação.
- **Ordem das etapas**: tipo, categoria, relato, envolvidos, anexos, identificação, revisão (7 etapas no indicador).
- **e2e real**: os testes reais existentes do envio e do acompanhamento ganham o anexo e a identificação, sem novas
  denúncias além das que já criam; exige a API com o antivírus e o storage de anexos no ar.
- **Fora do escopo**: anexos e revelação de identidade no backoffice (outra feature), porcentagem de bytes no envio,
  pré-visualização do arquivo, remoção de metadados no navegador e busca periódica de anexos novos.
