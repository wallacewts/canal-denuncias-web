# Feature Specification: Trilha de auditoria no backoffice (consulta e verificação de integridade)

**Feature Branch**: `main` (sem branch de feature, como nas features anteriores)

**Created**: 2026-11-28

**Status**: Draft

**Input**: Telas de auditoria do backoffice, marco Produção: BAUD-01 (consulta da trilha) e BAUD-02 (verificação de
integridade), de `docs/tarefas/10-backoffice-auditoria.md`. Os critérios de aceite dessas tarefas e as decisões do
registro (`canal-denuncias-api/docs/adr/README.md`: D25, D45 e D56) valem como requisitos. As rotas já existem na API
(feature 003 dela, AUDIT-06 e AUDIT-07), com o contrato em
`canal-denuncias-api/specs/003-audit-trail/contracts/admin-audit-api.md` e `openapi/admin.json`; onde o backlog do front
e esse contrato diferem, vale o contrato (a verificação é `POST /api/admin/v1/audit-logs/verification`, síncrona, sem
corpo). A rota `/auditoria`, o item do menu e a proteção por `audit.read` já existem (feature 004); esta feature troca o
placeholder pela tela.

## Clarifications

### Session 2026-11-28

- Q: O `openapi/admin.json` não declara o corpo das respostas de `GET /audit-logs` e `POST /audit-logs/verification`,
  e as funções geradas descartam o corpo. Esperar a API ou chamar por fora do cliente gerado? → A: esperar a API
  declarar os schemas (`Page<AuditLogView>` e `VerificationResult`, o formato do código dela), sincronizar e gerar; o
  front não escreve tipo de resposta à mão. O implement começa depois do cliente regenerado.
- Premissas confirmadas pelo usuário: ator da equipe pelo UUID; IP e navegador da equipe só nos detalhes, nunca os do
  denunciante; período pelo dia inteiro no fuso do navegador; horário da verificação pelo navegador.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Consultar quem fez o quê e quando (Priority: P1)

O Auditor abre "Trilha de auditoria" e vê, numa tabela, os registros mais recentes primeiro: data e hora exatas (com
segundos), ator ("Denunciante", "Sistema" ou o identificador da pessoa da equipe), ação, tipo e identificador do recurso
e resultado (sucesso, negado, falha). Abre um registro e vê os detalhes: a `metadata` como lista de chave e valor e,
para ações da equipe, o IP e o navegador registrados. Filtra por ator, ação, tipo e identificador do recurso e período, e
carrega mais registros abaixo dos já carregados.

**Why this priority**: é a prestação de contas exigida pela LGPD (BAUD-01, D25): sem a tela, conferir um acesso exige
consultar o banco.

**Independent Test**: com o simulador, entrar como Auditor, abrir a trilha, conferir colunas, rótulos, a ação do
denunciante sem IP nem navegador, a `metadata` em lista, cada filtro e "Carregar mais"; entrar com outro perfil e
conferir que a trilha não aparece no menu nem abre pelo endereço.

**Acceptance Scenarios**:

1. **Given** uma pessoa com a permissão de ler a trilha, **When** abre a tela, **Then** vê a tabela com data e hora
   exatas (dd/MM/aaaa HH:mm:ss, fuso do navegador), ator, ação, recurso (tipo e identificador, ou só o tipo) e resultado,
   na ordem da API (mais recente primeiro).
2. **Given** um registro de ação do denunciante, **When** aparece na tabela ou nos detalhes, **Then** o ator é
   "Denunciante", com data e hora exatas, e nem IP nem navegador aparecem, mesmo que a API devolva algum valor.
3. **Given** um registro de ação do sistema (rotinas automáticas), **When** aparece, **Then** o ator é "Sistema", sem IP
   nem navegador.
4. **Given** um registro com `metadata`, **When** a pessoa abre os detalhes, **Then** vê cada chave com rótulo em
   português (ou o nome da chave, quando não houver rótulo) e o valor: listas separadas por vírgula, verdadeiro e falso
   como "Sim" e "Não", datas no formato exato, objetos aninhados como sublista; registro sem `metadata` mostra "Sem
   detalhes adicionais".
5. **Given** um registro de ação da equipe, **When** a pessoa abre os detalhes, **Then** vê também o identificador da
   pessoa, o IP e o navegador registrados (ou "Não registrado").
6. **Given** os filtros (ator, ação, tipo do recurso, identificador do recurso, período), **When** a pessoa aplica,
   **Then** a lista recomeça com os filtros e "Carregar mais" continua com os mesmos filtros; "Limpar filtros" volta à
   lista sem filtros.
7. **Given** mais registros do que uma página, **When** a pessoa usa "Carregar mais", **Then** os próximos entram abaixo
   dos já carregados, sem repetir; sem próxima página, o botão some.
8. **Given** um identificador de ator que não é UUID, um identificador de recurso fora do formato aceito ou um período
   com início depois do fim, **When** a pessoa tenta aplicar, **Then** o campo mostra o erro e nada é enviado.
9. **Given** nenhum registro para os filtros, **When** a lista chega vazia, **Then** a tela mostra o estado vazio com a
   sugestão de mudar os filtros.
10. **Given** uma ação ou um tipo de recurso que o front ainda não conhece (catálogo novo na API), **When** aparece,
    **Then** a tela mostra um texto genérico ("Ação não reconhecida", "Recurso não reconhecido") com o código, sem quebrar.

---

### User Story 2 - Verificar a integridade da cadeia (Priority: P2)

O Auditor usa "Verificar integridade". A tela mostra o progresso enquanto a API percorre a cadeia e, no fim, o resultado:
cadeia íntegra, com a quantidade de registros verificados, ou o primeiro registro divergente em destaque.

**Why this priority**: prova que a trilha não foi adulterada (BAUD-02, AUDIT-07). Depende da tela da consulta.

**Independent Test**: com o simulador, verificar com a cadeia íntegra (quantidade de registros), com a cadeia quebrada
(identificador do primeiro divergente em destaque) e com cadeia ancorada depois de expurgo.

**Acceptance Scenarios**:

1. **Given** a tela da trilha, **When** a pessoa usa "Verificar integridade", **Then** o botão fica indisponível e a
   tela mostra a indicação de progresso, anunciada a leitores de tela, até a resposta.
2. **Given** a cadeia íntegra, **When** a resposta chega, **Then** a tela mostra "Cadeia íntegra" com a quantidade de
   registros verificados (ex.: "1.234 registros verificados") e a data e hora da verificação.
3. **Given** a cadeia quebrada, **When** a resposta chega, **Then** a tela mostra, em destaque de erro, "Cadeia com
   divergência" e o identificador do primeiro registro divergente, com a quantidade de registros verificados antes dele.
4. **Given** uma cadeia que começa depois de um expurgo (âncora), **When** a resposta chega íntegra, **Then** a tela
   informa também que a verificação partiu do registro-âncora indicado.
5. **Given** uma falha da API (5xx ou indisponível), **When** a verificação falha, **Then** a tela mostra a mensagem
   padrão de erro e o botão volta a ficar disponível.

### Edge Cases

- Sessão expirada ou 401 durante a consulta ou a verificação: o `StaffSession` encerra a sessão, como em todas as telas.
- 403 da API (permissão retirada depois da entrada): a mensagem padrão de acesso negado; a tela não decide sozinha.
- 400 de filtro (o front valida antes, mas a API decide): mensagem genérica no lugar da lista ("Não foi possível
  aplicar os filtros. Confira os valores e tente de novo."), sem ecoar o valor, com "Limpar filtros". 400 do cursor
  em "Carregar mais" (cursor recusado): a lista recomeça do início com os mesmos filtros, como na caixa (feature 007).
- Falha ao carregar mais: a lista já carregada fica e a mensagem aparece junto do botão, que pode ser usado de novo.
- Troca de filtros enquanto uma página ainda carrega: a resposta antiga é descartada.
- Verificação demorada (a API é síncrona; até cerca de 1 minuto em 100 mil registros): o progresso continua; sair da
  tela descarta a resposta.
- Cada consulta e cada verificação geram um registro na própria trilha (`AUDIT_LOG_VIEWED`, `AUDIT_CHAIN_VERIFIED`); a
  tela não recarrega sozinha por isso.
- Endereço com filtro inválido na query string (editado à mão): o filtro inválido é ignorado e não é enviado.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: A tela da trilha DEVE aparecer no menu e abrir só para quem tem a permissão `audit.read` no `/me` (o
  Auditor, D25), pela proteção de rota que já existe; a API decide de fato.
- **FR-002**: A tela DEVE listar os registros na ordem da API, em páginas, com "Carregar mais" por cursor; o cursor fica
  só em memória.
- **FR-003**: Cada linha DEVE mostrar data e hora exatas com segundos, ator, ação, recurso e resultado, todos por rótulo
  em português para os códigos conhecidos (ator, ação, tipo de recurso e resultado), com texto genérico e o código para
  um valor desconhecido.
- **FR-004**: Ações do denunciante DEVEM aparecer como "Denunciante" e ações do sistema como "Sistema", sem IP e sem
  navegador em nenhum lugar da tela, mesmo que a API devolva esses campos.
- **FR-005**: Os detalhes de um registro DEVEM mostrar a `metadata` como lista de chave e valor (FR do Acceptance 4),
  sem interpretar HTML e sem esconder chaves.
- **FR-006**: Os detalhes de uma ação da equipe DEVEM mostrar o identificador da pessoa, o IP e o navegador registrados.
- **FR-007**: A tela DEVE filtrar por ator (UUID), ação (lista fechada), tipo de recurso (lista fechada), identificador
  do recurso (formato da API) e período (data inicial e final, no dia inteiro do fuso do navegador), validando antes de
  enviar.
- **FR-008**: Os filtros DEVEM ficar na query string (não são dados sensíveis, como na caixa da feature 007), para que
  voltar e recarregar mantenham a consulta.
- **FR-009**: "Verificar integridade" DEVE mostrar o progresso, impedir uma segunda verificação simultânea e mostrar o
  resultado (íntegra com a quantidade, ou o primeiro divergente em destaque, e a âncora quando houver).
- **FR-010**: Erros DEVEM seguir o padrão do app: códigos lidos pelo `code` (nunca o `message` da API), 401 e 403 pelo
  tratamento global, 400 e falha de "Carregar mais" tratados na tela.
- **FR-011**: A tela DEVE seguir o design system (Tabela de dados da feature 007, estado vazio, carregamento, status,
  tokens e voz), com axe sem violações em claro e escuro.
- **FR-012**: A consulta e a verificação DEVEM usar o cliente gerado do OpenAPI da API, com os tipos de tela
  derivados dele (nenhum tipo de resposta escrito à mão).

### Privacy & Security _(mandatory)_

- **Sensitive data on screen**: identificadores (UUID da pessoa da equipe, do recurso), códigos de ação e de recurso,
  datas, resultado e a `metadata` (só UUIDs, enums, inteiros, booleanos e datas, D45: a trilha nunca guarda texto
  livre). Para ações da equipe, o IP e o navegador registrados, necessários para a prestação de contas. Do denunciante,
  só o tipo de ator e a data e hora (D25): IP e navegador nunca aparecem.
- **Storage and URL**: os registros e o resultado da verificação vivem só na memória da tela e somem ao sair. A URL leva
  só os filtros (UUID do ator, códigos, identificador do recurso e datas), que não são dados sensíveis e não identificam
  o denunciante. Nada em `localStorage`, `sessionStorage`, IndexedDB, cookies, console ou título.
- **External requests**: nenhuma. Nenhum asset novo.
- **Permissions**: ler e verificar exigem `audit.read` (só o AUDITOR, D25), verificado pela API (403 para os demais,
  com `ACCESS_DENIED` gravado). O front só reflete a permissão no menu e na rota.
- **Accessibility**: tabela com cabeçalhos, filtros com rótulos e erros anunciados, progresso da verificação com
  `role="status"`, resultado anunciado, foco visível, "Carregar mais" sem perder o foco; axe WCAG 2.2 AA em claro e
  escuro.

### Key Entities

- **Registro da trilha**: id numérico (texto), data e hora, tipo de ator (equipe, denunciante, sistema), pessoa da
  equipe (UUID ou nada), ação (catálogo fechado), tipo de recurso (catálogo fechado), identificador do recurso (ou nada),
  resultado (sucesso, negado, falha), IP e navegador (ou nada), `metadata` (objeto sem texto livre, ou nada).
- **Página**: itens e o cursor da próxima página (ou nada).
- **Resultado da verificação**: íntegra ou não, quantidade verificada, primeiro divergente (ou nada), registro-âncora
  (ou nada).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: O Auditor encontra os registros de um recurso pelo identificador em menos de 30 segundos a partir da
  abertura da tela.
- **SC-002**: Nenhuma ação do denunciante mostra IP ou navegador, em 100% dos registros (conferido por teste).
- **SC-003**: Todo código de ator, ação, recurso e resultado do catálogo atual tem rótulo em português (conferido por
  teste exaustivo sobre o catálogo).
- **SC-004**: O resultado da verificação aparece com a quantidade de registros ou o primeiro divergente em 100% das
  verificações concluídas, e o progresso fica visível do início ao fim.
- **SC-005**: A tela passa no axe (WCAG 2.2 AA) em claro e escuro e na checagem de estilos sem valores soltos.

## Assumptions

- O ator da equipe aparece pelo identificador (UUID): o Auditor não tem a permissão de listar a equipe
  (`users.manage`), e a API não devolve nome na trilha. Um nome exigiria mudança na API (fora do escopo).
- IP e navegador das ações da equipe aparecem nos detalhes do registro, não na tabela: o backlog só proíbe para o
  denunciante, e o proxy do backoffice repassa o IP justamente para a auditoria da equipe.
- O período usa o dia inteiro no fuso do navegador (de 00:00:00 do início a 23:59:59.999 do fim), enviado em ISO 8601
  com fuso.
- A página usa o tamanho padrão da API (50). O primeiro divergente é mostrado pelo identificador; a API não filtra por
  id, então não há link para o registro.
- A data e hora da verificação é a do navegador no momento da resposta (a API não devolve horário).
- A conta de teste do e2e real é Administradora, sem `audit.read`; o e2e real da trilha usa a pessoa com perfil Auditor
  que o teste da equipe (`e2e/backoffice-api/users.spec.ts`) já cria, sem nova entrada da Administradora.
