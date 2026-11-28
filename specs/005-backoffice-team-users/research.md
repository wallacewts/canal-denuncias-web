# Research: Gestão da equipe no backoffice

Feature 005 do front. Contrato da API: `openapi/admin.json` sincronizado do commit `b6a948a` da API (rotas USERS-02 a
USERS-06, com schemas de sucesso e erros) e `canal-denuncias-api/specs/005-team-user-management/contracts/users-api.md`.
Não há `NEEDS CLARIFICATION` no Technical Context.

## R1 · Cliente gerado desde o início, sem tipos escritos à mão

- **Decisão:** um serviço `UsersApi` (`features/users/users.api.ts`) chama as funções geradas
  (`usersControllerList`, `usersControllerCreate`, `usersControllerGet`, `usersControllerUpdateName`,
  `usersControllerChangeStatus`, `usersControllerChangeRoles`, `usersControllerResetMfa`) com o `rootUrl` de
  `AdminApiConfiguration`, como o `AuthApi` da feature 004. Os tipos da tela (`StaffUser`, `StaffUserPage`, `Role`,
  `UserStatus`, `CreatedUser`) são derivados das assinaturas geradas por um utilitário `ApiBody<F>`, que passa a morar
  na lib (`projects/shared/src/api/api-body.ts`, exportado por `@canal/shared/api/admin` e `/public`) e substitui o
  `BodyOf` local do `auth.types.ts`.
- **Sem camada de validação em tempo de execução**: diferente da feature 004 (que convertia horários em `Date` para os
  avisos de expiração), aqui nenhum campo vira cálculo; as datas vão direto para o pipe `staffDateTime`, que aceita
  texto ISO e mostra vazio para valor inválido. O contrato foi validado contra as respostas reais por um e2e da API.
- **Alternativas:** manter a validação manual da 004 (código escrito à mão sem ganho real aqui); usar o serviço `Api`
  genérico gerado (`invoke`), que esconde os tipos de retorno nas chamadas e piora a leitura dos testes.

## R2 · Senha provisória exibida uma única vez

- **Decisão:** depois do 201 do cadastro, a senha vai direto para um diálogo próprio (`TemporaryPasswordDialog`), como
  `data` do `MatDialog`, e não é guardada em nenhum outro lugar (nem na lista, nem num serviço). O diálogo mostra a
  senha em texto selecionável (`user-select: all`), "Copiar" (área de transferência; sem ela, orientação para copiar à
  mão, como nos códigos de recuperação da 004) e o aviso de entrega por canal seguro. Fechar o diálogo (botão, Esc)
  descarta o componente e os dados. O `MatDialog` fecha diálogos ao navegar (`closeOnNavigation`), então o
  encerramento da sessão (`StaffSession.end` → `/login`) também apaga a senha; recarregar perde a memória da página.
- **Sem download** (Assumptions da spec): não fica arquivo com a senha no computador.
- **Teste que falha se quebrar:** unitário (o diálogo não guarda a senha depois de fechado; a lista não recebe a
  senha) e e2e com `privacyGuards.trackSensitive(senha)` (URL, título, armazenamento e console), mais conferência de
  que a senha some do DOM ao fechar e não volta com voltar/recarregar.
- **Alternativas:** tela própria `/usuarios/novo/senha` (a senha ficaria no estado de uma rota, com risco de voltar
  pelo histórico); `ScreenState` na rota da lista (mais vida útil que o necessário).

## R3 · Lista com filtros e "Carregar mais"

- **Decisão:** a página `UsersPage` guarda em signals os filtros (status, perfil), as pessoas carregadas e o cursor
  seguinte. Trocar um filtro zera a lista e pede a primeira página; "Carregar mais" pede `after=nextCursor` e acrescenta.
  Pedidos usam `switchMap` com o par (filtros, cursor), então uma página que chega depois de trocar o filtro é
  descartada. Página de 50 pessoas (`limit=50`; o contrato aceita de 1 a 100).
- **Filtros fora da URL**: ficam só em memória, como o resto do estado da equipe (FR e Privacy da spec). Status e
  perfil não são sensíveis, mas manter a regra simples evita levar outros campos para a URL no futuro.
- **Apresentação**: lista de cartões (`<ul>` com um `<article>` por pessoa e `<dl>` com os campos), que funciona em
  320 px sem rolagem horizontal. Status e segundo fator em `StatusChip` com texto (não só cor). Último acesso pelo
  `staffDateTime` (D25) ou "Nunca entrou".
- **Alternativas:** `mat-table` (rola na horizontal em 320 px e acrescenta CDK Table ao chunk); paginação numerada (o
  contrato é por cursor).

## R4 · Ações por pessoa e proteção da própria linha

- **Decisão:** cada cartão tem um menu "Ações" (`mat-menu`) com: Corrigir nome, Perfis, Bloquear, Desativar, Reativar
  (só os status diferentes do atual) e Redefinir segundo fator (só quando cadastrado). A própria linha (id igual ao do
  `StaffSession.user()`) não tem as ações de status nem a de segundo fator; "Perfis" abre os controles desabilitados com
  a frase da D21. A comparação de identidade só esconde ações: a API recusa com 403 o que vier mesmo assim (princípio
  III).
- **Diálogos**: confirmação pelo `ConfirmDialog` da lib (bloquear, desativar, reativar, redefinir segundo fator), com
  as mensagens de `contracts/users-screens.md`; nome e perfis em diálogos próprios com formulário tipado; cadastro em
  diálogo aberto pelo botão "Cadastrar pessoa" do cabeçalho.
- **Ação em andamento**: um signal `busyId` desabilita as ações da pessoa enquanto a chamada não termina (FR-021).
- **Mudança sem efeito** (FR-020): o diálogo de perfis só habilita "Salvar" quando o conjunto mudou; o menu não oferece
  o status atual.
- **Alternativas:** tela de detalhe por pessoa (`/usuarios/:id`): um passo a mais para cada ação e um id na URL, sem
  necessidade.

## R5 · Recusas da API com código

- **Decisão:** as chamadas declaram em `API_CALLER_HANDLES` os status que a tela trata: 409 em cadastro, status e
  perfis; 404 em todas as ações sobre uma pessoa. Os códigos (`EMAIL_ALREADY_REGISTERED`, `LAST_ACTIVE_ADMIN`,
  `USER_HAS_ASSIGNED_REPORTS`) e `details.assignedReports` são lidos por `errorCodes` e um novo `errorDetail`, que
  passam do `auth.types.ts` para a lib (`@canal/shared/http`, entrada secundária, segura para código sob demanda).
- **Mensagens**: e-mail já cadastrado no campo de e-mail do cadastro; último Administrador e denúncias atribuídas no
  próprio diálogo, com a quantidade ("Ela tem 3 denúncias atribuídas…"); 404 com "Essa pessoa não foi encontrada" e
  recarga da lista.
- **403** (quem age deixou de ser Administrador ativo, ou ação sobre si mesmo que escapou da tela): a tela relê o `/me`
  (`StaffSession.refresh()`, novo, a mesma leitura do "Continuar" da 004) e, sem `users.manage`, vai para
  `/acesso-negado`; com a permissão ainda presente, fica a mensagem padrão de 403 do backoffice. O 403
  `PASSWORD_CHANGE_REQUIRED` continua com a política da 004.
- **Alternativas:** mensagens pelo texto (`message`) da API (pode ser técnico; a lib nunca exibe esse campo).

## R6 · Descrições dos perfis

- **Decisão:** nomes e descrições ficam num mapa da feature (`features/users/roles.ts`), tipado pelo `Role` gerado, a
  partir da matriz do ACL-01 da API:
  - Administrador: gerencia a equipe, os perfis e as categorias e ajusta os prazos; sozinho, não lê denúncias.
  - Gestor de compliance: vê todas as denúncias, faz a triagem, atribui e acompanha o tratamento e os indicadores.
  - Analista: trata as denúncias atribuídas a ele.
  - Encarregado de dados (DPO): lê todas as denúncias, cuida da retenção e da revelação de identidade e vê os
    indicadores.
  - Auditor: vê a trilha de auditoria e os indicadores.
- O "Meu perfil" da 004 passa a usar o mesmo mapa (hoje tem os nomes repetidos).
- **Fronteira** (princípio III): as descrições só explicam; o que cada perfil pode fazer continua decidido pela API.

## R7 · Simulador das rotas de equipe

- **Decisão:** novo módulo `tools/mock-api/users.mjs`, sobre o mesmo estado de contas do `auth.mjs` (as contas de
  entrada são as pessoas da equipe). Rotas e regras de `contracts/mock-users-api.md`: lista com filtros e cursor,
  cadastro com senha provisória `SIMULADA`, nome, status (403 para si mesmo, `LAST_ACTIVE_ADMIN`,
  `USER_HAS_ASSIGNED_REPORTS` só para `DISABLED`), perfis (os mesmos 409, o de denúncias ao tirar `ANALYST`), redefinição
  do segundo fator e as sessões da pessoa encerradas ao sair de `ACTIVE` ou ao redefinir o segundo fator. Permissão
  `users.manage` conferida pela sessão (403 sem ela). Contas novas de cenário: uma Analista com denúncias atribuídas e
  pessoas suficientes para mais de uma página.
- **Erros no formato da API** (D56): `code` e `details` no topo do corpo.
- **Alternativas:** simular só com `page.route` nos e2e (não roda com `npm run dev:mock-api` nem cobre a regra das
  sessões).

## R8 · e2e contra a API real

- **Decisão:** `e2e/backoffice-api/users.spec.ts`, no `npm run e2e:api` (HTTPS, cookie real). Precisa de uma conta de
  Administrador com segundo fator utilizável, informada só por variável de ambiente (`E2E_API_EMAIL`,
  `E2E_API_PASSWORD`, `E2E_API_TOTP_SECRET`), carregada no mesmo comando a partir do arquivo local do usuário, fora
  do repositório: `source ~/.e2e-canal && npm run e2e:api`. O arquivo nunca é lido, impresso ou copiado. Os testes rodam em série com uma
  única entrada (o mesmo código TOTP não vale duas vezes na janela de 30 s): a página autenticada é reaproveitada.
- **Pessoas criadas pelos testes**: e-mail com marcador único por execução (`e2e-equipe-<timestamp>@exemplo.test`),
  sem segredo; no fim, ficam desativadas (ninguém é apagado). A senha provisória delas é marcada como sensível para as
  guardas e nunca aparece em log.
- **Cobertura real**: lista e filtros, cadastro com a senha provisória uma vez, nome, perfis, bloqueio com a sessão da
  pessoa recusada logo depois (segundo contexto do navegador entra com a senha provisória e recebe 401 na ação
  seguinte), reativação, redefinição do segundo fator e desativação. `LAST_ACTIVE_ADMIN` e `USER_HAS_ASSIGNED_REPORTS`
  ficam no simulador: dependem de estado que o teste não monta na API real (outros Administradores ativos; denúncias
  atribuídas, que só existem com a triagem).
- **Sem a conta**: os testes com usuário são pulados, como na 004.

## R9 · Encaixe com a sessão da feature 004

- **Decisão:** a rota `/usuarios` já tem `data.ability: 'users.manage'` e `permissionGuard`. Os dados da equipe ficam
  no componente da rota e somem no encerramento da sessão (a navegação para `/login` destrói a página). Respostas que
  chegam depois do encerramento são descartadas pelo `isCurrent` do `StaffSession`. Ao corrigir o próprio nome, a tela
  relê o `/me` para o "Meu perfil" e o cabeçalho mostrarem o nome novo.

## R10 · Impacto no bundle

- **Decisão:** tudo da feature fica no chunk sob demanda da rota `/usuarios` (funções geradas de usuários, diálogos,
  `mat-menu`, `mat-checkbox`, `mat-select`). O bundle inicial do backoffice não deve crescer além do `refresh()` do
  `StaffSession` e da mudança de `errorCodes` para a lib (centenas de bytes); medido na verificação final contra os
  388,04 kB atuais. Portal sem mudança esperada (a lib ganha só funções puras que o portal não chama).
