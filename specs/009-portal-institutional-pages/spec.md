# Feature Specification: Páginas institucionais do portal

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Etapa "Portal: páginas institucionais" do backlog do front (`docs/tarefas/04-portal-paginas-institucionais.md`):
PINF-02 (aviso de privacidade), PINF-03 (ajuda e perguntas frequentes) e PINF-04 (página não encontrada e
indisponibilidade). A PINF-01 (início) já foi entregue na feature 002 e serve de referência de voz e de garantias. Não há
rota de API: o conteúdo é estático e vai no app. O texto do aviso de privacidade foi escrito a partir da LGPD e das
decisões do projeto (`canal-denuncias-api/docs/adr/README.md`: D05, D06, D08, D09, D11, D14, D18, D20, D24, D25, D26, D38,
D39, D46, D49, D65, D83, D87) e foi considerado validado pelo DPO (decisão informada pelo usuário em 28/11/2026). Os dados
da empresa e os prazos de retenção, que não são texto do DPO, ficam como espaços reservados visíveis até serem
informados.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ler o aviso de privacidade antes de denunciar (Priority: P1)

Antes de relatar, a pessoa quer saber o que acontece com os dados. Ela abre "Aviso de privacidade" no rodapé de qualquer
tela, ou no botão da revisão do envio, e lê, em português simples: para que os dados servem, com que base legal, o que é
coletado e o que nunca é coletado (cadastro, IP, cookies), como o relato é protegido (cifragem), quem pode ler, por
quanto tempo cada denúncia fica guardada conforme o desfecho e como ela é apagada, que os backups ficam por tempo
indeterminado, que as ações ficam numa trilha de auditoria por 5 anos, como funciona a identificação opcional e lacrada,
quais são os direitos dela (com a ressalva de que o canal não sabe quem ela é) e como falar com o encarregado. A data e a
versão do texto aparecem no topo.

**Why this priority**: a confiança no canal depende de entender o tratamento dos dados (constituição, princípio IV); o
aviso é exigência da LGPD (transparência, art. 6º, VI, e art. 9º) e já é citado na revisão do envio.

**Independent Test**: abrir `/privacidade` e o diálogo da revisão; conferir que todas as seções obrigatórias estão
presentes, que versão e data aparecem, que os espaços reservados são visíveis e identificáveis, e que o conteúdo passa no axe em claro e escuro, a 320 px e com zoom de 200%.

**Acceptance Scenarios**:

1. **Given** qualquer tela do portal, **When** a pessoa usa o link "Aviso de privacidade" do rodapé, **Then** a página do
   aviso abre com o título, a versão, a data e as seções na ordem do índice.
2. **Given** a revisão do envio com um rascunho preenchido, **When** a pessoa abre o aviso pelo botão da revisão, **Then**
   o mesmo texto (com versão e data) aparece num diálogo, e ao fechar o rascunho continua intacto.
3. **Given** o texto marcado como validado, **When** a página ou o diálogo é aberto, **Then** não aparece a marcação
   "Versão para validação do DPO" (ela só aparece se um texto novo voltar a aguardar validação).
4. **Given** um dado da empresa ainda não preenchido (nome do controlador, CNPJ, contato do encarregado), **When** o aviso
   é exibido, **Then** o lugar do dado mostra um espaço reservado legível ("[a preencher: …]"), nunca um valor inventado.
5. **Given** dados da empresa ou prazos ainda não informados, **When** os testes rodam, **Then** um teste lista os campos
   que faltam preencher, sem impedir a entrega; versão ou data vazias fazem a checagem falhar.
6. **Given** a página do aviso, **When** a pessoa navega só pelo teclado ou por leitor de tela, **Then** consegue chegar a
   cada seção pelo índice (o foco vai para o título da seção) e os títulos formam uma hierarquia correta.

---

### User Story 2 - Tirar dúvidas na ajuda (Priority: P2)

A pessoa tem dúvidas antes ou depois de denunciar. Ela abre "Ajuda" no menu e encontra perguntas frequentes em painéis que
abrem e fecham, cada um com uma resposta curta: o que acontece depois do envio, quanto tempo leva, o que fazer se perder a
chave, se a equipe sabe quem ela é, como responder a uma pergunta da equipe, o que fica guardado e o que fazer se o canal
estiver fora do ar. As respostas apontam para as telas certas (fazer uma denúncia, consultar uma denúncia, aviso de
privacidade).

**Why this priority**: reduz abandono e erros (por exemplo, perder a chave), mas o envio e a consulta já funcionam sem ela.

**Independent Test**: abrir `/ajuda`, abrir e fechar cada pergunta só com o teclado (Tab, Enter e Espaço), conferir que o
estado aberto ou fechado é anunciado e que as respostas cobrem os cinco temas obrigatórios; axe em claro e escuro.

**Acceptance Scenarios**:

1. **Given** a página de ajuda, **When** ela abre, **Then** todas as perguntas aparecem fechadas, cada uma como um botão com
   o texto da pergunta.
2. **Given** uma pergunta fechada com o foco nela, **When** a pessoa aperta Enter ou Espaço, **Then** a resposta aparece
   logo abaixo e o leitor de tela anuncia que o painel está expandido; repetir fecha.
3. **Given** a resposta sobre perder a chave, **When** a pessoa lê, **Then** ela entende que não há recuperação e que pode
   fazer uma nova denúncia, com o link para isso.
4. **Given** a resposta sobre responder à equipe, **When** a pessoa lê, **Then** ela sabe que o status "Aguardando sua
   resposta" indica a pergunta, que precisa consultar com protocolo e chave e que o acesso dura 15 minutos.

---

### User Story 3 - Endereço inexistente mostra uma página clara (Priority: P2)

A pessoa digita ou recebe um endereço que não existe no portal. Em vez de voltar para o início sem explicação, ela vê
"Página não encontrada", com o que aconteceu, o que fazer e links para o início, para fazer uma denúncia e para consultar
uma denúncia. O endereço digitado não é repetido na tela, nem no título.

**Why this priority**: hoje uma rota desconhecida leva ao início em silêncio, o que confunde quem seguiu um link errado.

**Independent Test**: abrir `/qualquer-coisa` e `/nova-denuncia/inexistente`; conferir o título "Página não encontrada",
os links, a ausência do endereço digitado na página e no título, e o axe.

**Acceptance Scenarios**:

1. **Given** um endereço que não corresponde a nenhuma tela, **When** a pessoa o abre, **Then** a página "Página não
   encontrada" aparece com links para o início, para fazer uma denúncia e para consultar uma denúncia, e o título da aba é
   "Página não encontrada | Canal de Denúncias".
2. **Given** um endereço desconhecido que contém um texto qualquer, **When** a página aparece, **Then** esse texto não
   aparece na página, no título nem em nenhuma notificação.
3. **Given** a página não encontrada, **When** a pessoa usa o link para o início, **Then** a página inicial abre normalmente.

---

### User Story 4 - Canal fora do ar sem perder o rascunho (Priority: P1)

A pessoa está no meio de uma denúncia e o servidor do canal fica indisponível. Ao carregar as categorias ou ao enviar, ela
vê uma mensagem própria de indisponibilidade: o canal está fora do ar no momento, o que ela já preencheu continua guardado
na tela e ela pode tentar de novo mais tarde, com um botão para tentar de novo. Nada do rascunho se perde, e a mensagem
não repete nada do relato.

**Why this priority**: perder um relato longo por uma queda do servidor destrói a confiança e pode fazer a pessoa desistir
de denunciar; é a parte da PINF-04 que protege o trabalho de quem relata.

**Independent Test**: com o simulador respondendo indisponível nas categorias e no envio, preencher o rascunho, provocar a
falha, conferir a mensagem de indisponibilidade (uma vez, sem a mensagem genérica de erro inesperado), tentar de novo
depois que o simulador volta e concluir o envio com o mesmo rascunho.

**Acceptance Scenarios**:

1. **Given** o servidor indisponível, **When** a etapa de categoria tenta carregar a lista, **Then** aparece a mensagem de
   indisponibilidade com "Tentar de novo" e "Voltar", e o que foi preenchido na etapa anterior continua guardado.
2. **Given** um rascunho completo na revisão e o servidor indisponível, **When** a pessoa envia, **Then** aparece, em
   alerta, "O canal está indisponível no momento. O seu rascunho continua aqui: tente enviar de novo mais tarde.", sem
   outra mensagem de erro sobreposta, e todos os campos continuam preenchidos.
3. **Given** a falha anterior, **When** o servidor volta e a pessoa envia de novo, **Then** o envio é concluído com o mesmo
   rascunho e a tela do protocolo aparece.
4. **Given** uma falha de servidor que não é indisponibilidade (erro interno), **When** a pessoa envia, **Then** o
   comportamento atual continua (mensagem genérica de envio e a mensagem padrão de erro inesperado).

---

### Edge Cases

- **Endereço desconhecido dentro do fluxo de envio** (`/nova-denuncia/xyz`): mostra a página não encontrada; o fluxo de
  envio não é montado, então não há rascunho a perder nem confirmação de saída.
- **Endereço desconhecido com algo que parece protocolo ou chave**: nada do endereço é exibido, registrado ou anunciado.
- **Recarregar a página não encontrada**: continua mostrando a mesma página (o servidor entrega o app para qualquer
  caminho).
- **Sem nenhuma conexão** (o navegador não alcança o servidor): continua com a mensagem de conexão atual ("Não foi
  possível falar com o servidor. Verifique sua conexão e tente de novo."); a mensagem de indisponibilidade é para quando o
  servidor responde que o canal está fora do ar.
- **Indisponibilidade na consulta e no acompanhamento**: fica com o comportamento atual (mensagem padrão do tratamento de
  erros); não há rascunho a perder nessas telas.
- **Diálogo do aviso na revisão com texto longo**: o conteúdo rola dentro do diálogo; o botão "Fechar" continua visível e o
  foco volta para o botão que abriu.
- **Aviso exibido em tela estreita (320 px) ou com zoom de 200%**: o índice e as seções quebram linha, sem rolagem
  horizontal.
- **Texto do aviso alterado depois da validação**: a versão e a data mudam juntas; se o texto novo ainda não foi aprovado,
  o estado volta a "para validação" e a marcação reaparece até a aprovação.
- **Prazos de retenção alterados no backoffice**: o aviso mostra os prazos do arquivo de conteúdo, que precisa ser
  atualizado junto (ver Assumptions).

## Requirements _(mandatory)_

### Functional Requirements

**Aviso de privacidade (PINF-02)**

- **FR-001**: O aviso DEVE ter, nesta ordem: finalidade; base legal; dados coletados e dados que o canal não coleta (sem
  cadastro, sem IP, sem cookies, sem ferramentas de terceiros); como os dados são protegidos (cifragem); quem acessa;
  prazos de retenção por desfecho e expurgo; backups; trilha de auditoria; identificação opcional e lacrada; dados de
  pessoas citadas no relato; direitos do titular, com a ressalva do anonimato; controlador e contato do encarregado;
  mudanças neste aviso.
- **FR-002**: O aviso DEVE mostrar a versão e a data do texto no topo, nos dois lugares em que aparece (página e diálogo da
  revisão).
- **FR-003**: O texto entregue DEVE estar no estado "validado" (validação informada pelo usuário em 28/11/2026). Se o
  estado voltar a "para validação", o aviso DEVE mostrar, antes das seções, a marcação "Versão para validação do DPO" com
  uma frase explicando que o texto ainda pode mudar.
- **FR-004**: Os dados da empresa (nome do controlador, CNPJ, endereço, nome e canal de contato do encarregado) e os prazos
  de retenção DEVEM vir de um único arquivo de conteúdo, com espaços reservados explícitos ("[a preencher: …]") enquanto não
  forem informados. Nenhum dado da empresa pode ser inventado.
- **FR-005**: Uma checagem automatizada DEVE falhar se a versão ou a data estiverem vazias ou se um prazo preenchido estiver
  fora de 30 a 3.650 dias. Os campos ainda não preenchidos (dados da empresa e prazos) DEVEM ser listados por um teste,
  sem falhar a checagem nem o build, e ficam como pendência no documento de validação, no backlog e no README.
- **FR-006**: O aviso DEVE ter um índice com um botão para cada seção, navegável por teclado, que rola até o título da
  seção e põe o foco nele; os títulos de seção ficam em hierarquia correta (h1 da página, h2 das seções).
- **FR-007**: O link "Aviso de privacidade" DEVE continuar no rodapé de todas as telas do portal e o botão "Ler o aviso de
  privacidade" na revisão do envio, abrindo o mesmo conteúdo.
- **FR-008**: O texto DEVE descrever com fidelidade as decisões do projeto: relato e identidade cifrados (D08, D09, D24);
  só o resumo da chave guardado (D05); sem IP nem cookies no portal (D38, D39, D46); sem telemetria (D18); quem lê (equipe
  atribuída, gestão, DPO só leitura, conflito de interesse; D10, D20); prazos por desfecho contados do encerramento e
  expurgo por destruição das chaves, mantendo só dados estatísticos (D14, D65, D83); backups por tempo indeterminado (D26);
  trilha de auditoria com data e hora das ações, sem IP do denunciante, por 5 anos (D25, D46, D49); a equipe vê a data e a
  hora exatas das mensagens (D87); contato só pelo acompanhamento, sem e-mail (D06).

**Ajuda e perguntas frequentes (PINF-03)**

- **FR-009**: A ajuda DEVE responder, no mínimo: o que acontece depois do envio; quanto tempo leva; o que fazer se perder a
  chave; se a equipe sabe quem eu sou; como responder a uma pergunta da equipe.
- **FR-010**: A ajuda DEVE responder também: o que fica guardado sobre mim; o que fazer se o canal estiver fora do ar.
- **FR-011**: As perguntas DEVEM ficar em painéis de acordeão acessíveis por teclado: cada pergunta é um botão com estado
  expandido ou recolhido anunciado, a resposta ligada ao botão, e todas começam fechadas; várias podem ficar abertas.
- **FR-012**: As respostas DEVEM levar às telas citadas por links internos (fazer uma denúncia, consultar uma denúncia,
  aviso de privacidade) e nunca citar números que a empresa configura (prazo de apuração) como se fossem fixos.
- **FR-013**: O conteúdo da ajuda DEVE ficar num arquivo de conteúdo separado da tela, como o do aviso.

**Página não encontrada e indisponibilidade (PINF-04)**

- **FR-014**: Todo endereço que não corresponde a uma tela do portal DEVE mostrar a página "Página não encontrada", com o
  título da aba "Página não encontrada | Canal de Denúncias", texto dizendo o que aconteceu e o que fazer, e links para o
  início, para fazer uma denúncia e para consultar uma denúncia.
- **FR-015**: A página não encontrada NÃO DEVE exibir, anunciar nem colocar no título o endereço digitado.
- **FR-016**: Na etapa de categoria, quando o servidor responde que o canal está indisponível, a tela DEVE mostrar a mensagem
  de indisponibilidade, com "Tentar de novo" e "Voltar", sem perder o que já foi preenchido.
- **FR-017**: Na revisão, quando o envio falha porque o canal está indisponível, a tela DEVE mostrar a mensagem de
  indisponibilidade em alerta, uma única vez (sem a mensagem padrão de erro inesperado sobreposta), manter todo o rascunho e
  permitir enviar de novo.
- **FR-018**: "Indisponível" DEVE ser a resposta do servidor de que o canal ou a API estão fora do ar (gateway sem resposta,
  serviço indisponível ou tempo esgotado no proxy). Falta de conexão e erro interno continuam com as mensagens atuais.
- **FR-019**: As três telas DEVEM seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade), e o design
  system DEVE registrar os padrões novos (aviso com versão e marcação de validação, acordeão da ajuda, página não
  encontrada, mensagem de indisponibilidade) na mesma mudança.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: nenhum dado de denúncia nas telas novas. A mensagem de indisponibilidade não repete nada
  do relato. A página não encontrada não exibe o endereço digitado (a pessoa pode ter colado protocolo ou chave na barra
  de endereço por engano).
- **Storage and URL**: nada é guardado no navegador. O índice do aviso não muda a URL (botões que rolam até a seção). O rascunho continua só em memória, na rota-pai do fluxo.
- **External requests**: nenhuma. O conteúdo é estático, no app, carregado sob demanda com cada tela; nenhum asset novo.
  O texto é exibido por interpolação, nunca como HTML montado de texto (CSP com Trusted Types).
- **Permissions**: N/A. São telas públicas sem chamada nova à API; as chamadas existentes (categorias e envio) continuam
  com as mesmas regras.
- **Accessibility**: um único h1 por tela (`PageHeader`); índice do aviso navegável por teclado; acordeão com
  `aria-expanded` e resposta ligada ao botão; mensagem de indisponibilidade em `role="alert"` na revisão; axe (WCAG 2.1 AA
  e 2.2 AA) em claro e escuro, 320 px e zoom de 200% nas três telas e no diálogo.

### Key Entities

- **Conteúdo do aviso de privacidade**: versão, data, estado (para validação ou validado), dados da empresa (controlador,
  CNPJ, endereço, encarregado e contato), prazos de retenção por desfecho (inválida, improcedente, procedente ou
  parcialmente procedente) e seções (título, parágrafos e listas).
- **Pergunta frequente**: pergunta, resposta em parágrafos e links internos opcionais.
- **Espaço reservado**: marcação visível de um dado que a empresa precisa informar, com o nome do dado.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: 100% das seções exigidas pela PINF-02 (finalidade, base legal, dados coletados, quem acessa, prazos por
  desfecho, backups, direitos do titular e contato do encarregado) estão presentes no aviso, conferidas por teste.
- **SC-002**: As 3 telas e o diálogo do aviso passam no teste automatizado de acessibilidade, com zero violações, em claro e
  escuro, a 320 px e com zoom de 200%.
- **SC-003**: Uma pessoa abre e fecha todas as perguntas da ajuda só com o teclado, sem mouse.
- **SC-004**: Em 100% das falhas de indisponibilidade simuladas na etapa de categoria e no envio, o rascunho continua
  completo e o envio é concluído ao tentar de novo depois que o servidor volta.
- **SC-005**: Nenhum endereço desconhecido leva ao início em silêncio; o texto do endereço nunca aparece na tela, no título
  ou em notificação.
- **SC-006**: O bundle inicial do portal não cresce mais do que 2 kB (continua abaixo do aviso de 440 kB) e as telas novas
  carregam sob demanda.
- **SC-007**: Nenhum dado da empresa aparece inventado: todo dado não informado aparece como espaço reservado, e a lista
  dos campos pendentes é conhecida (teste e documento de validação).

## Assumptions

- **Validação do texto**: o usuário informou em 28/11/2026 que o texto pode ser considerado validado pelo DPO, inclusive
  os trechos de base legal, compartilhamento, backups, trilha de 5 anos e direitos das pessoas citadas. A decisão fica em
  `docs/validacoes/aviso-de-privacidade.md`. Continuam pendentes só os dados da empresa e os prazos, registrados no mesmo
  documento, no backlog e no README.
- **Dados da empresa**: o canal atende uma única empresa (D02). Os dados do controlador e do encarregado ficam num arquivo
  de conteúdo versionado no repositório, preenchido por quem publica, com instruções em `quickstart.md`. Não vêm da API
  (não há rota) nem do `config.json` (ver plano).
- **Prazos de retenção**: são configuráveis no backoffice (30 a 3.650 dias por desfecho, D65; valores iniciais 180, 365 e
  1.825 dias). O aviso mostra os prazos do arquivo de conteúdo, que precisa ser atualizado sempre que os prazos mudarem
  (mudança só vale para denúncias encerradas depois, D65). Enquanto não houver rota pública de parâmetros, essa
  sincronização é manual e fica registrada como risco.
- **Identificação opcional e anexos**: o aviso descreve o tratamento dos dois com a ressalva "quando disponível", porque
  ainda não estão no formulário (decisão do usuário em 28/11/2026).
- **Indisponibilidade**: a PINF-04 fala de "rascunho em memória", que só existe no envio; a consulta e o acompanhamento
  (área de outra feature em andamento) ficam com o comportamento atual.
- **Status HTTP da página não encontrada**: o servidor entrega o app com 200 para qualquer caminho; a página não
  encontrada é do app. Não há indexação a proteger (portal sem SEO), então isso não muda.
- **Fora do escopo**: página não encontrada do backoffice; tradução para outros idiomas; impressão ou PDF do aviso; histórico
  de versões anteriores do aviso na tela.
