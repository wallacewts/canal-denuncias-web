# Feature Specification: Painel por perfil e relatórios agregados no backoffice

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-29

**Status**: Draft

**Input**: painel e relatórios do backoffice, BRPT-01 a BRPT-04 de `docs/tarefas/11-backoffice-dashboard-e-relatorios.md`:
painel inicial por perfil, indicadores, série mensal e exportação CSV. Os critérios de aceite dessas tarefas e as
decisões do registro (`canal-denuncias-api/docs/adr/README.md`: D25, D56 e D69) valem como requisitos. O painel
(BRPT-01) usa a caixa que já existe na API (REP-03). Os indicadores, a série e a exportação dependem de REPT-01 a
REPT-03 (`canal-denuncias-api/docs/tarefas/15-reporting.md`), em construção na API ao mesmo tempo que esta spec
(`canal-denuncias-api/specs/020-reporting-indicators/spec.md`): onde o backlog do front e o contrato publicado pela API
(`openapi/admin.json` e a spec da API) diferirem, vale o contrato. A API deixou de fora o percentual dentro do prazo
(não há dado gravado que o sustente): a tela mostra as vencidas e as medianas, e a divergência fica registrada. As
rotas `/painel` e `/relatorios`, os itens do menu e a proteção de `/relatorios` por `dashboard.read` já existem
(feature 004); esta feature troca os dois placeholders pelas telas.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Painel inicial com a própria caixa (Priority: P1)

Quem entra no backoffice cai no "Painel". A Analista vê quantas denúncias estão atribuídas a ela e quantas dessas
estão vencidas. A Gestora vê quantas denúncias aguardam triagem e quantas estão vencidas na caixa (e, como também pode
tratar, as atribuídas a ela). Cada número é um atalho para a caixa já filtrada. Quem pode ver os relatórios encontra
também um atalho para "Relatórios". Quem não tem nada disso no perfil (Administradora, Auditora) vê uma orientação para
usar o menu.

**Why this priority**: é a porta de entrada de cada perfil (BRPT-01, marco MVP) e não depende de nenhuma rota nova da
API; hoje o painel é um placeholder.

**Independent Test**: com o simulador, entrar como Analista, Gestora, DPO, Auditora e Administradora; conferir os
cartões de cada perfil, os números (inclusive o teto "100 ou mais"), os atalhos levando à caixa com os filtros certos,
o carregamento, a falha de um cartão sem derrubar os outros e o axe em claro e escuro.

**Acceptance Scenarios**:

1. **Given** uma pessoa que pode tratar denúncias (`reports.treat`), **When** abre o painel, **Then** vê o cartão
   "Atribuídas a você" com a quantidade de denúncias atribuídas a ela e quantas dessas estão vencidas, e o atalho
   "Ver atribuídas a você" leva à caixa filtrada por "Atribuídas a mim" (o das vencidas, por "Atribuídas a mim" e
   "Vencidas").
2. **Given** uma pessoa que pode triar (`reports.triage`), **When** abre o painel, **Then** vê o cartão "Aguardando
   triagem" (denúncias com status "Recebida") e o cartão "Vencidas" (todas as vencidas da caixa dela), cada um com o
   atalho para a caixa filtrada pelo status "Recebida" ou por "Vencidas".
3. **Given** uma contagem que passa de uma página da caixa (100), **When** o cartão aparece, **Then** mostra "100 ou
   mais", sem inventar o total.
4. **Given** uma contagem zero, **When** o cartão aparece, **Then** mostra "0" com uma frase de que não há nada
   pendente, e o atalho continua disponível.
5. **Given** os números ainda chegando, **When** o painel abre, **Then** cada cartão mostra o carregamento anunciado
   (`role="status"`), e o título da página recebe o foco.
6. **Given** a falha de uma das consultas (5xx, sem conexão), **When** as outras respondem, **Then** só o cartão afetado
   mostra "Não foi possível carregar este número." com "Tentar de novo", e os demais aparecem normalmente.
7. **Given** uma pessoa que pode ver os relatórios (`dashboard.read`), **When** abre o painel, **Then** vê o atalho
   "Ver relatórios" para `/relatorios`.
8. **Given** uma pessoa sem `reports.treat`, `reports.triage` nem `dashboard.read` (Administradora, por exemplo),
   **When** abre o painel, **Then** vê uma orientação em texto para usar o menu, sem cartões vazios e sem chamar a
   caixa da API.

---

### User Story 2 - Indicadores do período (Priority: P2)

A Gestora, o DPO ou a Auditora abre "Relatórios", escolhe o período e vê os indicadores agregados: o total, os totais
por status, categoria, tipo de denunciante e desfecho, a quantidade vencida e os tempos medianos até a triagem e até o
encerramento. Grupos pequenos aparecem como "Menos de 3", e a tela nunca faz contas sobre eles.

**Why this priority**: é a visão de gestão e de prestação de contas do canal (BRPT-02, REPT-01); a série e a exportação
dependem do período escolhido aqui.

**Independent Test**: com o simulador, entrar como Gestora, DPO e Auditora, abrir os relatórios, conferir o período
padrão, cada bloco de totais com rótulos em português, a célula suprimida, a troca de período (na URL), a validação do
período, o estado vazio e a falha; entrar como Analista e Administradora e conferir que a tela não aparece no menu nem
abre pelo endereço.

**Acceptance Scenarios**:

1. **Given** uma pessoa com `dashboard.read`, **When** abre "Relatórios" sem período na URL, **Then** a tela consulta o
   período padrão (os últimos 30 dias, até hoje) e mostra os indicadores.
2. **Given** os indicadores, **When** aparecem, **Then** cada agrupamento (status, categoria, tipo de denunciante,
   desfecho) é uma tabela com rótulo em português e quantidade, na ordem da API; status e tipos conhecidos usam os
   mesmos rótulos da caixa; código desconhecido aparece com texto genérico e o código.
3. **Given** um grupo suprimido pela API (`"<3"`), **When** aparece, **Then** a célula mostra "Menos de 3" (com o
   mesmo texto para leitores de tela), e a tela não soma, não subtrai e não calcula percentuais que revelem o valor.
4. **Given** o total, a quantidade vencida e as medianas que a API devolve, **When** aparecem, **Then** ficam num
   bloco de destaques em texto ("12 vencidas", "Mediana até a triagem: 2 dias e 4 horas", com a amostra), e a mediana
   nula (amostra menor que 3) aparece como "Sem dados suficientes no período".
5. **Given** as datas inicial e final, **When** a pessoa aplica um período válido, **Then** a URL guarda o período e a
   tela consulta de novo; voltar e recarregar repetem a consulta do mesmo período.
6. **Given** data vazia ou inválida, início depois do fim ou período maior que 366 dias (limite da API), **When** a
   pessoa tenta aplicar, **Then** o campo mostra o erro e nada é enviado.
7. **Given** um período sem nenhuma denúncia, **When** a resposta chega, **Then** a tela mostra o estado vazio com a
   sugestão de mudar o período.
8. **Given** uma falha da API, **When** a consulta falha, **Then** a tela mostra a mensagem padrão no lugar dos
   indicadores, com "Tentar de novo".

---

### User Story 3 - Série mensal em gráfico e tabela (Priority: P3)

Na mesma tela, abaixo dos indicadores, a pessoa vê a série dos últimos 12 meses: denúncias recebidas e encerradas por
mês, num gráfico de barras e numa tabela com os mesmos números.

**Why this priority**: mostra a tendência do canal (BRPT-03, REPT-02); depende da tela de relatórios.

**Independent Test**: com o simulador, conferir o gráfico (uma barra por série e mês, legenda em texto, título e
descrição para leitores de tela), a tabela com os mesmos números, meses suprimidos, meses zerados, a falha da série
sem derrubar os indicadores, e a CSP com Trusted Types sem violação.

**Acceptance Scenarios**:

1. **Given** a série dos 12 meses, **When** aparece, **Then** o gráfico mostra, por mês, uma barra de recebidas e uma
   de encerradas, com eixo de meses ("dez/2025"), legenda em texto e o valor de cada barra em texto.
2. **Given** o gráfico, **When** um leitor de tela chega a ele, **Then** ouve o título e um resumo ("Recebidas e
   encerradas por mês, de dez/2025 a nov/2026; os números estão na tabela a seguir"), e a tabela ao lado tem os mesmos
   números, mês a mês.
3. **Given** um mês suprimido (`"<3"`), **When** aparece, **Then** a barra não é desenhada com um valor inventado: o
   mês mostra "Menos de 3" no lugar do valor, no gráfico e na tabela.
4. **Given** a série falhando e os indicadores respondendo, **When** a tela carrega, **Then** só o bloco da série
   mostra a mensagem padrão com "Tentar de novo".
5. **Given** a série, **When** a pessoa troca o período dos indicadores, **Then** a série não muda (ela é sempre dos
   últimos 12 meses, como o contrato da API).

---

### User Story 4 - Exportar o período em CSV (Priority: P4)

A pessoa exporta os agregados do período escolhido num arquivo CSV, para guardar ou anexar a uma prestação de contas.

**Why this priority**: evolução (BRPT-04, REPT-03); depende do período escolhido na tela.

**Independent Test**: com o simulador, exportar o período aplicado, conferir o nome do arquivo e o conteúdo (o mesmo
corpo da API), que o período não vai em nenhuma URL do navegador além da chamada à API, o botão indisponível durante a
exportação, a falha e a recusa de período.

**Acceptance Scenarios**:

1. **Given** um período aplicado, **When** a pessoa usa "Exportar CSV", **Then** o navegador baixa o arquivo com o
   corpo devolvido pela API e o nome `indicadores-AAAA-MM-DD-a-AAAA-MM-DD.csv` (o período aplicado, o mesmo nome que a
   API sugere).
2. **Given** a exportação em andamento, **When** a pessoa espera, **Then** o botão fica indisponível com o texto
   "Exportando…" anunciado, e uma segunda exportação simultânea não acontece.
3. **Given** a exportação concluída, **When** o arquivo é baixado, **Then** a tela anuncia "Arquivo exportado." uma
   vez.
4. **Given** uma falha da API ou a recusa do período, **When** a exportação falha, **Then** a tela mostra a mensagem do
   caso perto do botão (período recusado: "O período não foi aceito. Revise as datas e tente de novo."; demais: a
   padrão) e o botão volta a ficar disponível.
5. **Given** o período editado e ainda não aplicado, **When** a pessoa exporta, **Then** a exportação usa o período
   aplicado (o mesmo dos indicadores na tela), nunca o rascunho dos campos.

### Edge Cases

- Sessão expirada ou 401 durante qualquer consulta: o `StaffSession` encerra a sessão, como em todas as telas.
- 403 da API (permissão retirada depois da entrada): a mensagem padrão de acesso negado; a tela não decide sozinha.
- Período editado à mão na URL com data inválida, invertida ou fora do limite: o período inválido é ignorado e a tela
  usa o padrão, sem erro.
- Troca de período enquanto uma consulta ainda responde: a resposta antiga é descartada.
- Sair da tela durante a exportação: o download não acontece depois de sair.
- Cada consulta dos indicadores e cada exportação geram um registro na trilha (`REPORTING_VIEWED`,
  `REPORTING_EXPORTED`); a tela não recarrega sozinha nem consulta de novo sem ação da pessoa (exceto a carga inicial).
- Cada abertura do painel lê a caixa uma vez por cartão (até 3 leituras, cada uma registrada pela API como leitura da
  caixa); o painel não recarrega sozinho.
- Pessoa com `reports.treat` e `reports.triage` (Gestora): o painel mostra os três cartões; atribuídas e vencidas da
  caixa podem se sobrepor, e cada número é só o que a caixa devolve para aquele filtro.
- Painel com muitos cartões em 320 px e zoom de 200%: os cartões quebram em coluna, sem rolagem horizontal; o gráfico
  e as tabelas largas rolam dentro da própria região, nunca a página.
- Valor numérico em formato inesperado na resposta (nem número nem `"<3"`): a célula mostra "Indisponível", sem
  quebrar a tela.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: O painel DEVE escolher os cartões só pelas permissões (`abilities`) do `/me`: `reports.treat` → "Atribuídas
  a você" (com as vencidas dessas); `reports.triage` → "Aguardando triagem" e "Vencidas"; `dashboard.read` → atalho
  "Ver relatórios". Sem nenhuma delas, uma orientação em texto, sem chamar a API.
- **FR-002**: Os números do painel DEVEM vir da caixa da API (REP-03) com os mesmos filtros dos atalhos, usando o campo
  `overdue` da própria API para as vencidas (o front não calcula prazo nem escopo), até o teto de uma página (100);
  acima disso, "100 ou mais".
- **FR-003**: Cada atalho do painel DEVE abrir a caixa com os filtros na query string que a caixa já entende (status,
  "Atribuídas a mim" e "Vencidas").
- **FR-004**: A tela de relatórios DEVE continuar no menu e abrir só para quem tem `dashboard.read` (Gestora, DPO e
  Auditora), pela proteção de rota que já existe; a API decide de fato.
- **FR-005**: A tela DEVE ter seleção de período (data inicial e final), com padrão dos últimos 30 dias, validada antes
  de enviar (datas válidas, início ≤ fim, no máximo 366 dias), guardada na query string.
- **FR-006**: A tela DEVE mostrar o total, os totais por status, categoria, tipo de denunciante e desfecho, a quantidade
  vencida e as medianas até a triagem e até o encerramento (com a amostra), cada agrupamento em tabela com rótulo em
  português, na ordem da API.
- **FR-007**: Valores suprimidos (`"<3"`) DEVEM aparecer como "Menos de 3". A tela NÃO DEVE somar, subtrair, cruzar nem
  calcular percentuais sobre os agregados: mostra só os números que a API devolve.
- **FR-008**: A série mensal DEVE aparecer num gráfico de barras compatível com a CSP estrita e os Trusted Types (sem
  biblioteca externa, sem estilo inline sem nonce), com título e descrição acessíveis, e numa tabela com os mesmos
  números ao lado.
- **FR-009**: A exportação DEVE baixar o CSV da API para o período aplicado por `Blob` (`downloadFile` da lib), sem dado
  na URL do navegador, com o botão indisponível durante a exportação.
- **FR-010**: Erros DEVEM seguir o padrão do app: códigos lidos pelo `code` (nunca o `message` da API), 401 e 403 pelo
  tratamento global, 400 e falhas de bloco tratados na tela; a falha de um bloco não derruba os outros.
- **FR-011**: As telas DEVEM seguir o design system (Tabela de dados, cartões, estado vazio, carregamento, tokens e
  voz), com axe sem violações em claro e escuro, e funcionar a 320 px e com zoom de 200%.
- **FR-012**: Indicadores, série e exportação DEVEM usar o cliente gerado do OpenAPI da API, com os tipos de tela
  derivados dele (nenhum tipo de resposta escrito à mão).
- **FR-013**: O código das telas DEVE carregar sob demanda (`loadComponent`), com as funções geradas numa entrada
  própria do cliente, sem crescer o bundle inicial do backoffice.
- **FR-014**: O simulador da API DEVE ter as rotas novas, com cenários de falha, supressão e vazio, conferidas contra o
  `openapi/admin.json` por teste de contrato.

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: só quantidades agregadas (por status, categoria, tipo de denunciante, desfecho e mês),
  medianas de tempo e o período. Nenhum protocolo, relato, nome ou identificador de denúncia nos relatórios. O painel
  mostra só quantidades da caixa da própria pessoa (a lista da caixa traz metadados de cada denúncia, mas a tela só
  conta e descarta). Grupos com menos de 3 denúncias ficam como "Menos de 3", sem forma de recuperar o número.
- **Storage and URL**: indicadores, série e o CSV vivem só na memória da tela e somem ao sair; o arquivo baixado é o
  único dado que sai da tela, por ação explícita da pessoa. A URL leva só o período (datas), que não identifica
  ninguém; os atalhos do painel levam só os filtros da caixa. Nada em `localStorage`, `sessionStorage`, IndexedDB,
  cookies, console ou título.
- **External requests**: nenhuma. Nenhuma dependência nova; o gráfico é desenhado pelo próprio app.
- **Permissions**: relatórios e exportação exigem `dashboard.read` (Gestora, DPO, Auditora), verificados pela API (403
  para os demais); o painel usa `reports.treat`, `reports.triage` e `dashboard.read` só para escolher os cartões, e a
  caixa aplica o escopo de cada perfil na API. Consultas e exportações ficam na trilha da API.
- **Accessibility**: cartões com título e número em texto, atalhos como links com nome claro, carregamento com
  `role="status"`, tabelas com cabeçalhos e legenda, gráfico com `role="img"`, título e descrição e a tabela dos mesmos
  números, período com rótulos e erros anunciados, exportação anunciada; axe WCAG 2.2 AA em claro e escuro.

### Key Entities

- **Cartão do painel**: título, quantidade (número ou "100 ou mais"), complemento opcional (vencidas dessas), atalho
  com os filtros da caixa e estado (carregando, pronto, falha).
- **Período**: data inicial e final (dias), aplicado ou em edição.
- **Resumo de indicadores** (REPT-01): período, total, agrupamentos com código (ou categoria) e quantidade (número ou
  `"<3"`), quantidade vencida e medianas com a amostra (mediana nula com amostra menor que 3).
- **Série mensal** (REPT-02): mês, recebidas e encerradas (número ou `"<3"`).
- **Exportação** (REPT-03): arquivo CSV do período, só agregados.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A Analista e a Gestora chegam à caixa filtrada do que precisa de atenção com um clique a partir do painel.
- **SC-002**: A tela nunca mostra um número que não esteja na resposta da API (conferido por teste: célula "Menos de 3"
  e nenhum total, diferença ou percentual calculado no front).
- **SC-003**: Todo status, tipo de denunciante e desfecho do contrato atual tem rótulo em português (teste exaustivo).
- **SC-004**: O gráfico e a tabela mostram os mesmos números em 100% dos meses (conferido por teste).
- **SC-005**: As telas passam no axe (WCAG 2.2 AA) em claro e escuro, na checagem de estilos sem valores soltos e na
  CSP com Trusted Types sem violação; o bundle inicial do backoffice não cresce.

## Assumptions

- A caixa da API não devolve total; o painel conta uma página de até 100 itens por consulta e mostra "100 ou mais"
  quando há próxima página. As vencidas das atribuídas saem da mesma página (a API ordena as vencidas primeiro), sem
  consulta extra; são exatas enquanto não passarem de 100. É o que o backlog pede ("com dados da própria caixa",
  enquanto os indicadores não existem).
- "Aguardando triagem" é o status "Recebida", o mesmo da primeira seção da fila de triagem (feature 008).
- Os cartões seguem as permissões, não o nome do perfil: a Gestora também trata denúncias e vê "Atribuídas a você". O
  DPO não tem `reports.treat` nem `reports.triage`: vê só o atalho dos relatórios (o backlog só define Analista e
  Gestor).
- O painel não mostra indicadores do REPT-01 (eles ficam na tela de relatórios, com o período).
- O gráfico é desenhado pelo app em SVG com cores do tema, sem biblioteca: o backlog pedia "biblioteca empacotada no
  bundle e compatível com a CSP"; um SVG próprio cumpre o mesmo objetivo sem dependência nova (constituição VIII) e a
  escolha fica registrada no plano e no design system.
- Pela spec da API (020): período por datas `AAAA-MM-DD` no fuso `America/Sao_Paulo`, no máximo 366 dias, padrão dos
  últimos 30 dias; série de 1 a 24 meses (a tela pede 12); contagem `0` ou ≥ 3 como número e 1 ou 2 como `"<3"`;
  medianas em segundos, nulas com amostra menor que 3. Os nomes exatos dos campos vêm do `openapi/admin.json`; o plano
  se ajusta a ele. O percentual dentro do prazo do backlog do front não existe no contrato e a tela não o calcula.
- A API aceita o risco residual de diferenciação (total menos a soma dos grupos visíveis): a tela mostra o total que a
  API devolve, mas nunca faz essa conta.
- O nome do arquivo exportado é montado pelo front com o período aplicado (não lê o `Content-Disposition`).
- A conta de teste do e2e real é Administradora, sem `dashboard.read`; o e2e real usa a pessoa com perfis de Gestora,
  Analista e Auditora que o teste da equipe (`e2e/backoffice-api/users.spec.ts`) já cria, sem nova entrada da
  Administradora.
