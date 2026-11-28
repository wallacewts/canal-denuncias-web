# Feature Specification: Administração do backoffice (prazos, retenção, categorias, sessões e excesso de tentativas)

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Telas de administração do backoffice do marco Produção, na parte que a API já entrega: BADM-06 (prazos e
retenção) e BADM-07 (categorias), de `docs/tarefas/09-backoffice-usuarios-e-configuracoes.md`; BPRF-03 (sessões
ativas), de `docs/tarefas/12-perfil.md`; BAUTH-08 (aviso de excesso de tentativas), de
`docs/tarefas/05-backoffice-auth.md`. Os critérios de aceite dessas tarefas valem como requisitos. As rotas já existem
na API: catálogo e parâmetros (feature 008 dela, CAT-02 e CAT-03, contrato em
`canal-denuncias-api/specs/008-catalog-settings/contracts/catalog-api.md`), sessões da própria pessoa e limite de
tentativas da entrada (feature 006 dela, AUTH-02 e AUTH-08, contrato em
`canal-denuncias-api/specs/006-staff-sign-in/contracts/auth-api.md`), todas em `openapi/admin.json` (sincronizado no
setup desta feature). Onde o backlog do front e o contrato diferem, vale o contrato. Fica fora a BADM-08 (próximos
expurgos), porque depende da RET-04, que a API ainda não tem.

## Clarifications

### Session 2026-11-28 (depois do analyze do setup)

- Q: A BAUTH-08 substitui a decisão da feature 004 de dar ao 429 da senha a mesma mensagem da senha errada? → A: sim.
  Na etapa da senha e na do código, o 429 mostra a espera do `Retry-After` em minutos e desabilita o botão até lá. O
  limite da API conta igual para qualquer e-mail (IP e HMAC do e-mail normalizado, exista a conta ou não), então a
  mensagem não revela a existência da conta. O bloqueio por falhas (401 genérico na senha, 423 no código) continua sem
  espera; o texto do 423 passa à voz do design system ("Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente
  de novo.").
- Q: Ordem das categorias, navegador da sessão e parâmetros não editáveis? → A: ordem como número no diálogo; user agent
  cru; quem não edita vê o parâmetro só para leitura, pelo `editable`.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ajustar prazos de atendimento (Priority: P1)

A Administradora abre "Configurações" e vê os prazos de atendimento: prazo de triagem (horas), prazo de apuração
(dias), prazo de resposta do denunciante (dias) e janela de revelação de identidade (minutos). Cada um mostra o valor
atual, a unidade, os limites aceitos e quando foi alterado pela última vez. Ela muda um valor, a tela confere os limites
antes de enviar e, aceito, mostra o valor salvo.

**Why this priority**: os prazos alimentam o SLA de toda a caixa (vencimentos, avisos e o prazo do denunciante). Sem a
tela, mudar um prazo exige mexer no banco.

**Independent Test**: com o simulador, entrar como Administradora, mudar o prazo de triagem dentro do limite e
conferir o valor salvo e a data de alteração; tentar um valor fora do limite e conferir o erro no campo, sem chamada à
API; entrar como DPO e conferir que os prazos de atendimento aparecem só para leitura.

**Acceptance Scenarios**:

1. **Given** uma pessoa com permissão de editar prazos de atendimento, **When** abre "Configurações", **Then** vê os
   quatro prazos de atendimento com nome, valor, unidade por extenso (horas, dias ou minutos), limites ("de 1 a 720
   horas") e a data da última alteração.
2. **Given** um valor fora dos limites, vazio ou não inteiro, **When** a pessoa tenta salvar, **Then** o campo mostra o
   erro com a unidade ("Use um valor de 1 a 720 horas.") e nada é enviado.
3. **Given** um valor válido e diferente do atual, **When** a pessoa salva, **Then** a tela envia só aquele parâmetro,
   mostra o valor e a data devolvidos pela API e anuncia "Prazo salvo.".
4. **Given** um valor igual ao atual, **When** a pessoa olha o parâmetro, **Then** o botão de salvar daquele parâmetro
   fica indisponível (nada a salvar).
5. **Given** que a API recusa o valor (400), **When** a resposta chega, **Then** o campo mantém o que foi digitado e
   mostra que o valor não foi aceito, com os limites.
6. **Given** que a pessoa perdeu a permissão daquela chave (403) ou a chave não existe mais (404), **When** a resposta
   chega, **Then** a tela avisa, recarrega a lista e mostra o parâmetro conforme a API devolver.
7. **Given** um parâmetro que a API marca como não editável para a pessoa, **When** a tela carrega, **Then** ele aparece
   só para leitura, sem campo nem botão.

---

### User Story 2 - Ajustar prazos de retenção (Priority: P1)

O DPO abre "Configurações" e vê os prazos de retenção por desfecho (denúncia inválida, improcedente e procedente, em
dias). A tela explica que a mudança só vale para denúncias encerradas depois dela (as datas de expurgo já calculadas não
mudam) e que os backups são mantidos por tempo indeterminado e não são alcançados pelo expurgo. Ele muda um prazo
dentro dos limites e salva.

**Why this priority**: a retenção é obrigação da LGPD e responsabilidade do DPO; hoje não há como ele ajustar sem acesso
ao banco.

**Independent Test**: com o simulador, entrar como DPO, mudar a retenção de denúncias inválidas e conferir o valor
salvo; conferir o texto sobre o efeito da mudança e sobre os backups; entrar como Administradora e conferir a
retenção só para leitura.

**Acceptance Scenarios**:

1. **Given** uma pessoa com permissão de editar retenção, **When** abre "Configurações", **Then** vê os três prazos de
   retenção com nome, valor em dias, limites ("de 30 a 3.650 dias") e data da última alteração, com os mesmos
   comportamentos de validação, envio e erro da US1.
2. **Given** a seção de retenção, **When** ela é exibida (editável ou não), **Then** traz o aviso: a mudança vale só
   para denúncias encerradas depois dela, as datas de expurgo já calculadas não mudam, e os backups são mantidos por
   tempo indeterminado, fora do alcance do expurgo.

---

### User Story 3 - Gerenciar categorias (Priority: P2)

A Administradora vê, em "Configurações", todas as categorias (ativas e inativas), na ordem de exibição, com código,
nome, descrição, ordem e situação. Ela cria uma categoria (código, nome, descrição opcional e ordem), edita nome,
descrição e ordem de uma existente, e ativa ou desativa uma categoria. A tela explica que a categoria desativada some
do formulário público, mas continua nas denúncias antigas, e que o código não pode ser alterado depois de criado.

**Why this priority**: as categorias do formulário público são raramente alteradas; o seed da API já traz as
categorias iniciais. Vem depois dos prazos.

**Independent Test**: com o simulador, entrar como Administradora, criar uma categoria, conferir que ela aparece na
lista e na lista pública, mudar a ordem, desativar e conferir que some da lista pública mas continua na
administrativa; tentar um código repetido e conferir o erro no campo; entrar como DPO e conferir que a seção não
aparece.

**Acceptance Scenarios**:

1. **Given** uma pessoa com permissão de gerenciar categorias, **When** abre "Configurações", **Then** vê a lista de
   todas as categorias na ordem devolvida pela API, com código, nome, descrição (ou "Sem descrição"), ordem e
   situação (Ativa ou Inativa, em texto).
2. **Given** o diálogo "Nova categoria", **When** a pessoa preenche código (letras maiúsculas, dígitos e sublinhado,
   começando por letra, de 2 a 40), nome (até 80), descrição opcional (até 500) e ordem (de 0 a 1.000.000), **Then** a
   tela valida antes de enviar, com contador nos campos de texto, e cria a categoria ativa.
3. **Given** um código que já existe (409 `CATEGORY_CODE_TAKEN`), **When** a resposta chega, **Then** o diálogo fica
   aberto com o que foi digitado e o campo de código diz que o código já está em uso.
4. **Given** uma categoria existente, **When** a pessoa edita, **Then** o diálogo mostra o código só para leitura e
   permite mudar nome, descrição (inclusive apagá-la) e ordem; só os campos alterados são enviados.
5. **Given** uma categoria ativa, **When** a pessoa a desativa, **Then** um diálogo confirma que ela some do formulário
   público e continua nas denúncias antigas; aceito, a linha mostra "Inativa". Reativar não pede confirmação.
6. **Given** uma mudança de ordem aceita, **When** a resposta chega, **Then** a lista é recarregada da API e mostra a
   nova ordem (desempate pelo código, como a API).
7. **Given** que a categoria não existe mais (404), **When** a resposta chega, **Then** a tela avisa e recarrega a
   lista.

---

### User Story 4 - Ver e encerrar as próprias sessões (Priority: P2)

Qualquer pessoa da equipe abre "Meu perfil" e vê as próprias sessões abertas: quando cada uma foi criada, o último uso,
o IP e o navegador, com a sessão atual marcada como "Esta sessão". Ela encerra uma sessão que não reconhece, depois de
confirmar. Encerrar a sessão atual é o mesmo que "Sair".

**Why this priority**: controle de segurança da própria conta (perceber e encerrar um acesso esquecido ou indevido);
útil, mas não bloqueia a operação.

**Independent Test**: com o simulador, abrir duas sessões da mesma conta (dois contextos do navegador), conferir as
duas na lista com a atual marcada, encerrar a outra com confirmação e conferir que ela sai da lista e que o outro
contexto vai para o login na próxima ação; encerrar a atual e conferir que a pessoa sai do backoffice.

**Acceptance Scenarios**:

1. **Given** uma pessoa com sessão verificada, **When** abre "Meu perfil", **Then** vê a lista de sessões vivas, na
   ordem da API (mais recente primeiro), com criação e último uso em data e hora, IP ("Não informado" quando ausente) e
   navegador ("Não informado" quando ausente), e a atual marcada em texto.
2. **Given** uma sessão que não é a atual, **When** a pessoa clica em "Encerrar sessão", **Then** um diálogo pede
   confirmação ("Encerrar sessão" / "Manter"); aceito, a sessão sai da lista e a mudança é anunciada.
3. **Given** a sessão atual, **When** a pessoa clica em "Sair desta sessão", **Then** a tela pede confirmação e faz o
   mesmo que o "Sair" do menu (BAUTH-07): pede a saída à API e limpa a memória mesmo se a chamada falhar, levando ao
   login com "Você saiu do backoffice.".
4. **Given** que a sessão já tinha sido encerrada (404), **When** a resposta chega, **Then** a tela diz que a sessão já
   estava encerrada e recarrega a lista.
5. **Given** uma falha ao carregar a lista, **When** a resposta chega, **Then** a seção mostra o erro com "Tentar de
   novo", sem esconder os dados e a troca de senha da página.

---

### User Story 5 - Aviso de excesso de tentativas na entrada (Priority: P3)

Quem tenta entrar muitas vezes em pouco tempo (senha ou código do autenticador) recebe uma mensagem dizendo quanto
tempo esperar, e o botão fica indisponível até lá.

**Why this priority**: hoje o excesso de tentativas aparece como "E-mail ou senha inválidos." (senha) ou com a mensagem
genérica (código), o que leva a pessoa a insistir e prolongar o bloqueio. Pequeno e independente.

**Independent Test**: com o simulador no cenário de excesso de tentativas, tentar entrar e conferir a mensagem com a
espera em minutos e o botão indisponível; avançar o relógio e conferir que o botão volta; repetir na etapa do código.

**Acceptance Scenarios**:

1. **Given** a etapa da senha, **When** a API responde 429 `TOO_MANY_ATTEMPTS` com `Retry-After` em segundos, **Then**
   a tela mostra "Muitas tentativas em pouco tempo. Aguarde N minutos e tente de novo." (minutos arredondados para
   cima, mínimo 1) em `role="alert"` e desabilita "Entrar" até o fim da espera.
2. **Given** a etapa do código do autenticador, **When** a API responde 429 com `Retry-After`, **Then** a tela faz o
   mesmo com o botão de confirmar o código.
3. **Given** um 429 sem `Retry-After` ou com valor que não seja um número de segundos, **When** a resposta chega,
   **Then** a mensagem diz "Aguarde alguns minutos e tente de novo.", sem repetir o valor recebido, e o botão continua
   disponível.
4. **Given** que a espera terminou, **When** o tempo passa, **Then** o botão volta a ficar disponível e a mensagem de
   espera some; a pessoa não precisa recarregar a página.
5. **Given** um 401 da etapa da senha (credencial errada, conta bloqueada ou desativada), **When** a resposta chega,
   **Then** continua a mesma mensagem genérica de hoje, sem revelar se o e-mail existe.

---

### Edge Cases

- A API acrescenta uma chave de parâmetro que a tela não conhece: ela aparece com a própria chave como nome, com valor,
  unidade e limites devolvidos pela API (a tela não esconde nem quebra).
- A lista de parâmetros vem vazia ou a pessoa não tem nenhuma das permissões de parâmetros: a seção de prazos não
  aparece (a de categorias continua, se a pessoa puder gerenciá-las).
- Duas pessoas editam o mesmo parâmetro: vale a última gravação (a API não tem controle de concorrência); a tela mostra
  o que a API devolveu.
- Categoria com a mesma ordem de outra: a API desempata pelo código; a tela só exibe a ordem devolvida.
- Mudança de ordem que precisa trocar duas categorias de lugar: são duas edições separadas, uma por categoria.
- Sessão encerrada em outra aba enquanto a lista estava aberta: o encerramento recebe 404 e a lista é recarregada.
- A própria sessão é encerrada por outra pessoa (por exemplo, a Administradora desativa a conta): a próxima chamada
  recebe 401 e o fluxo de sessão encerrada de sempre leva ao login.
- `Retry-After` muito grande (horas): a mensagem diz os minutos arredondados para cima; o botão volta só quando a espera
  termina, mesmo se a pessoa ficar na página.
- A pessoa sai da tela de entrada durante a espera e volta: a espera não é guardada (nada em armazenamento do
  navegador); a próxima tentativa recebe outro 429 com a nova espera.
- Navegador sem informação de user agent: "Não informado".

## Requirements _(mandatory)_

### Functional Requirements

**Configurações (BADM-06 e BADM-07)**

- **FR-001**: A rota "Configurações" e o item do menu DEVEM aparecer para quem tem ao menos uma das permissões
  `settings.sla`, `retention.manage` ou `categories.manage`, vindas do `/me`; sem nenhuma delas, o endereço mostra
  acesso negado.
- **FR-002**: A tela DEVE mostrar a seção de prazos de atendimento e a de retenção a quem tem `settings.sla` ou
  `retention.manage`, com os parâmetros lidos da API, e a seção de categorias só a quem tem `categories.manage`.
- **FR-003**: Cada parâmetro DEVE mostrar nome em português, valor, unidade por extenso, limites e data da última
  alteração; a unidade e os limites vêm da resposta da API, nunca de valores escritos no front.
- **FR-004**: A tela DEVE decidir se um parâmetro é editável só pelo campo `editable` da API, sem copiar a regra de
  qual perfil edita cada chave.
- **FR-005**: A tela DEVE validar o valor (inteiro, obrigatório, dentro de `min` e `max`) antes de enviar e mostrar o
  erro com a unidade; cada parâmetro é salvo sozinho.
- **FR-006**: A seção de retenção DEVE informar que a mudança vale só para encerramentos futuros (as datas de expurgo
  já calculadas não mudam, FR-016 da API) e que os backups são mantidos por tempo indeterminado, fora do alcance do
  expurgo (D26).
- **FR-007**: A seção de categorias DEVE listar todas as categorias na ordem da API, criar, editar nome, descrição e
  ordem, e ativar ou desativar, com validação antes do envio igual às regras do contrato (código
  `^[A-Z][A-Z0-9_]{1,39}$`, nome de 1 a 80, descrição até 500, ordem de 0 a 1.000.000), sem o atributo `maxlength`.
- **FR-008**: O código da categoria DEVE ser só leitura na edição; a tela NÃO DEVE oferecer exclusão de categoria.
- **FR-009**: Desativar uma categoria DEVE pedir confirmação explicando que ela some do formulário público e continua
  nas denúncias antigas.
- **FR-010**: Depois de criar ou editar uma categoria, a lista DEVE ser recarregada da API (a ordem é da API).

**Sessões (BPRF-03)**

- **FR-011**: "Meu perfil" DEVE ter a seção "Sessões abertas" com as sessões vivas da própria pessoa: criação, último
  uso, IP, navegador e a marca da atual, todos vindos da API.
- **FR-012**: Encerrar outra sessão DEVE pedir confirmação e usar o encerramento por id; o identificador exibido nunca
  é o valor do cookie (é o id público da API) e não aparece na tela.
- **FR-013**: Encerrar a sessão atual DEVE passar pelo mesmo caminho do "Sair" (saída na API e `StaffSession.end`),
  nunca só pelo encerramento por id.

**Excesso de tentativas (BAUTH-08)**

- **FR-014**: As etapas da senha e do código do autenticador DEVEM tratar o 429 `TOO_MANY_ATTEMPTS` com a mensagem de
  muitas tentativas e a espera do `Retry-After` em minutos arredondados para cima, e desabilitar o botão de envio até o
  fim da espera; sem espera válida, texto padrão e botão disponível.
- **FR-015**: A espera DEVE ficar só em memória da tela (nunca em armazenamento do navegador ou na URL) e terminar sem
  recarregar a página.

**Comuns**

- **FR-016**: Erros sem tratamento próprio DEVEM seguir a base de erros do backoffice; a tela nunca mostra o `message`
  da API.
- **FR-017**: Toda tela e diálogo novos DEVEM seguir `docs/design-system/` (tokens, componentes, voz e acessibilidade),
  funcionar só com teclado, a 320 px e com zoom de 200%, e passar no axe em claro e escuro.
- **FR-018**: O simulador da API DEVE ganhar as rotas de parâmetros, categorias administrativas e sessões da própria
  pessoa, e o `Retry-After` no 429 da entrada, no formato do contrato, conferidos contra `openapi/admin.json`.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: parâmetros e categorias não são dados pessoais. As sessões mostram IP e navegador da
  própria pessoa (necessários para ela reconhecer um acesso), nunca de outras pessoas; o id da sessão não aparece.
- **Storage and URL**: nada vai para URL, `localStorage`, `sessionStorage`, IndexedDB ou cookie; a espera do 429 e a
  lista de sessões vivem só no componente. Nenhum filtro ou estado novo na query string.
- **External requests**: nenhuma; nenhum asset novo.
- **Permissions**: `settings.sla` e `retention.manage` (leitura e escrita dos parâmetros, com `editable` por chave),
  `categories.manage` (categorias), sessão verificada (sessões próprias). A API confere cada rota; a tela só reflete.
- **Accessibility**: rótulos com unidade, erros de campo anunciados e ligados ao campo, mensagens de salvamento e de
  encerramento em região `status`, o 429 em `role="alert"`, situação da categoria e "Esta sessão" em texto (não só
  cor), tabelas com cabeçalho, diálogos com foco inicial e retorno do foco.

### Key Entities _(include if feature involves data)_

- **Parâmetro**: chave do catálogo, valor inteiro, unidade (horas, dias, minutos), limites, se a pessoa pode editar e
  data da última alteração. Dois grupos na tela: atendimento (`sla.*`, `reporter.*`, `identityReveal.*`) e retenção
  (`retention.*`).
- **Categoria**: id, código imutável, nome, descrição opcional, ativa e ordem de exibição. Nunca é excluída.
- **Sessão própria**: id público, criação, último uso, IP e navegador (opcionais) e se é a atual.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A Administradora muda um prazo de atendimento e o DPO muda um prazo de retenção em menos de 1 minuto cada,
  sem ajuda.
- **SC-002**: 100% dos valores fora do limite são recusados na tela, antes de qualquer chamada à API, com a unidade na
  mensagem.
- **SC-003**: A Administradora cria, reordena e desativa uma categoria, e a mudança aparece no formulário público na
  próxima leitura (até 60 segundos, pelo cache da lista pública).
- **SC-004**: Uma pessoa encerra uma sessão de outro navegador em até 3 ações (abrir o perfil, encerrar, confirmar), e
  o outro navegador vai para o login na próxima ação.
- **SC-005**: Em 100% dos 429 da entrada com `Retry-After`, a mensagem mostra a espera e o botão fica indisponível até
  ela terminar.
- **SC-006**: Todas as telas novas passam no axe (WCAG 2.2 AA) em claro e escuro, sem rolagem horizontal a 320 px.

## Assumptions

- O seed da API traz as 7 chaves de parâmetros e as categorias iniciais; a tela não cria chave.
- Os nomes dos parâmetros em português ficam no front (a API devolve só a chave); chave desconhecida aparece pela
  própria chave.
- A ordem das categorias é editada como número no diálogo de edição; a API não tem operação de reordenar em lote, então
  arrastar ou "subir/descer" exigiria duas gravações não atômicas.
- O navegador aparece como o texto do user agent devolvido pela API, sem interpretação (nenhuma biblioteca nova para
  isso).
- "Encerrar todas as sessões" (`DELETE /me/sessions`) fica fora: não está nos critérios da BPRF-03.
- **Muda uma decisão da feature 004 (decidido pelo usuário, 2026-11-28, ver Clarifications):** o 429 da etapa da
  senha deixa de ter a mesma mensagem da senha errada e passa a mostrar a espera (BAUTH-08).
- O 423 `MFA_LOCKED` (bloqueio temporário do segundo fator) continua sem espera (a API não manda `Retry-After` nele);
  só o texto passa à voz do design system.
- O e2e contra a API real das telas novas entra no teste da equipe já existente, quando a conta de teste puder;
  não é preciso rodá-lo no setup.
