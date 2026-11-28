# Research: Administração do backoffice

Decisões da feature 010. Fontes: `openapi/admin.json` (sincronizado no commit `03d67ca`, feito no setup desta feature),
`canal-denuncias-api/specs/008-catalog-settings/contracts/catalog-api.md`,
`canal-denuncias-api/src/modules/catalog/settings-catalog.ts`,
`canal-denuncias-api/specs/006-staff-sign-in/contracts/auth-api.md`, `src/infra/throttle/auth-throttle.guard.ts` e
`src/modules/auth/own-sessions.service.ts` da API, e o código atual do backoffice.

## R1. Cliente gerado: duas entradas novas por área

- **Decisão**: `@canal/shared/api/admin/settings` (arquivo `projects/shared/src/api/admin-settings.ts`) com
  `settings-controller-list`, `settings-controller-update`, `categories-admin-controller-list`, `-create` e `-update`;
  `@canal/shared/api/admin/sessions` (`admin-sessions.ts`) com `me-security-controller-list-sessions` e
  `-revoke-session`. Caminhos novos no `tsconfig.json` (edição pontual: o arquivo é compartilhado com a feature 008).
- **Motivo**: segue o padrão das entradas por área (feature 005, R10): as funções ficam fora do bundle inicial. As
  sessões não vão em `admin/auth`, que é do bundle inicial (guards e `StaffSession`); a tela de perfil é carregada sob
  demanda.
- **Alternativas**: uma entrada só (`admin/admin`) misturaria catálogo e perfil; importar de `functions.ts` levaria
  todas as funções para o chunk.

## R2. Rota e menu por "qualquer uma das permissões"

- **Decisão**: `data.ability` passa a aceitar também uma lista (`readonly string[]`), lida como "qualquer uma". Uma
  função pequena `routeAllowed(data, session)` em `features/auth/auth.guards.ts` é usada pelo `permissionGuard` e pelo
  filtro do menu do `Shell`; `/configuracoes` declara `['settings.sla', 'retention.manage', 'categories.manage']`.
  `StaffSession` ganha `canAny(abilities)`.
- **Motivo**: hoje a rota exige `settings.sla` e o DPO (que só tem `retention.manage`) não chegaria à retenção. O
  `Shell` mostra o item quando `ability` não é string; sem a mudança, uma lista mostraria o item a todos.
- **Alternativas**: três rotas separadas (`/configuracoes/prazos`, `/retencao`, `/categorias`) evitariam a lista, mas
  criariam três itens de menu para uma tela que o backlog trata como uma só ("Configurações"); um guard específico
  duplicaria a lógica do menu.
- **Coordenação**: `app.routes.ts`, `layout/shell.ts` e `auth.guards.ts` são tocados também pela feature 008: edição
  pontual, relendo o arquivo logo antes.

## R3. Uma tela com seções por permissão

- **Decisão**: `SettingsPage` substitui o placeholder com até três seções: "Prazos de atendimento" e "Retenção" (quem
  tem `settings.sla` ou `retention.manage`, lidas de um único `GET /settings`) e "Categorias" (`categories.manage`,
  `GET /categories`). Cada seção carrega sozinha, com o próprio estado de carregamento e erro ("Tentar de novo").
- **Grupos**: a tela agrupa pelo prefixo da chave (`retention.` → Retenção; o resto → Atendimento). Não é regra de
  negócio (quem edita vem de `editable`), só organização visual, e a ordem dentro do grupo é a da API.
- **Motivo**: o backlog descreve uma tela ("Configurações"); a API já devolve todas as chaves com `editable`, então a
  Administradora vê a retenção só para leitura e o DPO vê os prazos de atendimento só para leitura, sem o front copiar
  a matriz de perfis (princípio III).
- **Alternativas**: abas (Material tabs) para três seções curtas acrescentariam navegação sem ganho; esconder as chaves
  não editáveis tiraria contexto útil (o DPO entende o SLA ao ajustar a retenção).

## R4. Edição de parâmetro: um formulário por linha

- **Decisão**: cada parâmetro editável é uma linha com campo numérico (`type="number"`, `inputmode="numeric"`), sufixo
  da unidade, dica com os limites e botão "Salvar" próprio. Validadores `required`, inteiro, `min` e `max` da resposta.
  "Salvar" fica indisponível enquanto o valor é igual ao salvo, inválido ou em envio. Sucesso: substitui a linha pela
  resposta (valor, `updatedAt`, `editable`) e anuncia "Prazo salvo." numa região `role="status"` da página (padrão
  das telas do backoffice; implement).
- **Erros**: 400 → erro no campo "Valor não aceito. Use um valor de {min} a {max} {unidade}." (o corpo da API não tem
  código próprio); 403 e 404 → mensagem "Este prazo mudou ou você não pode mais alterá-lo." e recarga da lista.
  Os três ficam em `API_CALLER_HANDLES` dessa chamada.
- **Unidades**: `HOURS` → horas, `DAYS` → dias, `MINUTES` → minutos (singular quando 1). Número formatado em pt-BR
  ("3.650").
- **Nomes**: mapa `SETTING_LABELS` com os 7 nomes e uma frase de ajuda cada (por exemplo, "Prazo de triagem: tempo para
  a denúncia recebida entrar em triagem."); chave desconhecida mostra a própria chave, sem ajuda.
- **Motivo**: salvar por parâmetro bate com a rota (`PUT /settings/:key`), evita lote parcial e deixa o erro no campo
  certo.
- **Alternativas**: um formulário único com "Salvar tudo" faria N chamadas e precisaria explicar falha parcial.

## R5. Texto da retenção

- **Decisão**: aviso fixo no topo da seção Retenção, no mesmo formato do aviso fixo do `InternalNotes` (faixa em
  negrito com borda `var(--canal-border)` sobre `mat-sys-surface-container`, sem `role="alert"`; o `Notification` do
  design system é o snackbar e não serve para texto permanente): "Mudar um prazo de retenção vale só para denúncias encerradas depois da mudança. As datas de expurgo já
  calculadas não mudam. Os backups são mantidos por tempo indeterminado e não são alcançados pelo expurgo."
- **Motivo**: o ponto em aberto do backlog (CAT-03, item 9 do `docs/tarefas/README.md`) foi decidido na API (FR-016:
  só encerramentos futuros); D26 cobre os backups.
- **Alternativa rejeitada**: diálogo de confirmação ao reduzir a retenção; não está nos critérios e o efeito já é
  limitado a encerramentos futuros (princípio VIII).

## R6. Categorias: tabela, dois diálogos e ordem como número

- **Decisão**: tabela (padrão `DataTable`) com Ordem, Código, Nome, Descrição, Situação e Ações ("Editar",
  "Desativar"/"Reativar"); botão "Nova categoria" acima. `CategoryDialog` serve para criar e editar (no modo edição o
  código aparece só para leitura e só os campos alterados vão no `PATCH`; descrição apagada vai como `null`). Desativar
  usa o `ConfirmDialog` da lib; reativar envia direto. Depois de qualquer escrita aceita, a lista é lida de novo.
- **Validação**: código `^[A-Z][A-Z0-9_]{1,39}$` com mensagem "Use de 2 a 40 letras maiúsculas, números ou _,
  começando por letra."; nome obrigatório até 80; descrição até 500; ordem inteira de 0 a 1.000.000 (limite do corpo
  no OpenAPI). Contadores nos campos de texto, sem `maxlength` (design system).
- **Erros**: 409 `CATEGORY_CODE_TAKEN` → erro no campo de código ("Este código já está em uso."), diálogo aberto; 404
  → "Esta categoria não foi encontrada." e recarga; 400 → "Alguns dados não foram aceitos. Revise os campos
  destacados e tente de novo." no diálogo.
- **Ordem**: editada como número no diálogo. A API não tem reordenação em lote; "subir/descer" exigiria duas gravações
  não atômicas (estado intermediário com ordem repetida se a segunda falhar).
- **Alternativas**: arrastar e soltar (CDK drag-drop) traria o problema das duas gravações e mais trabalho de
  acessibilidade; edição em linha na tabela complica o teclado a 320 px.

## R7. Sessões no "Meu perfil"

- **Decisão**: componente `OwnSessionsSection` em `features/profile/`, incluído na `ProfilePage` entre "Seus dados" e
  "Trocar senha". Lista em tabela (cartões abaixo de 600 px, como a caixa) com Criada em, Último uso, IP, Navegador e
  Ações; a atual tem "Esta sessão" em texto e o botão "Sair desta sessão"; as outras, "Encerrar sessão".
- **Encerrar outra**: `ConfirmDialog` ("Encerrar esta sessão? Quem estiver usando esse navegador vai precisar entrar de
  novo." / "Encerrar sessão" / "Manter"); 204 → remove a linha e anuncia "Sessão encerrada."; 404 → "Essa sessão já
  estava encerrada." e recarga.
- **Encerrar a atual**: `ConfirmDialog` ("Sair do backoffice?" / "Sair" / "Ficar") e depois o mesmo caminho do "Sair"
  do `Shell` (`AuthApi.signOut()` + `StaffSession.end('signed-out')`, também no erro). O `DELETE /me/sessions/:id` na
  atual não apaga o cookie (a API só o apaga no `sign-out` e no `DELETE /me/sessions`), por isso não é usado.
- **Extração**: o "Sair" do `Shell` vira um método `signOut()` do `StaffSession` (ou função de `features/auth`) para os
  dois lugares usarem o mesmo código. Edição pontual no `Shell`.
- **Navegador**: o user agent cru, com `overflow-wrap: anywhere`; sem biblioteca de interpretação (princípio VIII).
- **Datas**: `staffDateTime` (data e hora exatas do backoffice).
- **Recarga**: a lista carrega ao abrir o perfil e depois de cada encerramento; não há atualização periódica.
- **Troca de senha**: depois da troca aceita (a API encerra as outras sessões), a seção recarrega a lista.

## R8. Excesso de tentativas (429) na entrada

- **Decisão**: função pura `tooManyAttempts(retryAfter: string | null): { message: string; waitMs: number | null }` em
  `features/auth/too-many-attempts.ts` do backoffice, com a mesma regra da do portal (`Retry-After` em segundos,
  minutos arredondados para cima, mínimo 1; valor que não seja inteiro não negativo → texto padrão e sem espera). A
  `LoginPage` e a `MfaChallengePage` guardam `blockedUntil` num signal e um `setTimeout` limpa a espera no fim (o
  componente cancela o timer ao ser destruído). O botão fica `disabled` enquanto houver espera; a mensagem fica em
  `role="alert"`.
- **Desafio**: o `challenge` passa a pôr 429 em `API_CALLER_HANDLES` (hoje vai para a base de erros, com a mensagem
  genérica). Na entrada, o 429 continua tratado pela tela, mas deixa de usar "E-mail ou senha inválidos.".
- **Privacidade**: o limite da API conta tentativas por IP e pelo HMAC do e-mail normalizado (`throttle.module.ts`),
  para qualquer e-mail, existente ou não, com a mesma mensagem (`auth-throttle.guard.ts`); mostrar "muitas tentativas"
  não revela se a conta existe. O bloqueio por falhas da conta continua como 401 genérico.
- **Decisão anterior**: a feature 004 (spec, Clarifications e Assumptions) deu ao 429 da senha a mesma mensagem da
  senha errada, por decisão do usuário. A BAUTH-08 substitui isso só para o 429; o usuário confirmou a mudança
  (2026-11-28). Os testes que fixam a mensagem igual para 401 e 429
  (`login-page.spec.ts` e `e2e/backoffice/sign-in.spec.ts`, caso `rateLimited`) mudam junto.
- **Não reaproveitar o do portal**: mover `too-many-attempts.ts` do portal para a lib mexeria no acompanhamento, que a
  feature de mensagens do portal está alterando agora. Fica a duplicação de uma função de 10 linhas, com teste próprio;
  a unificação na lib pode vir depois (registrada como dívida no plano).
- **423 do código**: continua sem espera (a API não manda `Retry-After` no `MFA_LOCKED`); o texto passa a "Muitas
  tentativas em pouco tempo. Aguarde alguns minutos e tente de novo." (voz do design system, achado A5).
- **Relógio**: `Retry-After` é relativo (segundos), então a correção de relógio pelo `Date` da API não se aplica.
- **Alternativas**: contagem regressiva visível a cada segundo seria ruído para leitor de tela; a mensagem com os
  minutos basta (critério da BAUTH-08).

## R9. Simulador

- **Decisão**: módulo novo `tools/mock-api/settings.mjs` com `GET /settings`, `PUT /settings/:key` (catálogo com
  as 7 chaves, limites e `editable` pelas habilidades da conta: `settings.sla` para `sla.*`, `reporter.*`,
  `identityReveal.*`; `retention.manage` para `retention.*`), `GET/POST /categories` e `PATCH /categories/:id`
  (validação do contrato, 409 `CATEGORY_CODE_TAKEN`, 400 para `code` no PATCH). A lista pública
  (`/api/public/v1/categories` em `server.mjs`) passa a ler as categorias ativas do mesmo estado, na ordem. Sessões
  próprias (`GET /me/sessions`, `DELETE /me/sessions/:id`) entram no `auth.mjs`, que já guarda `sessions` com
  `createdAt` e `lastActiveAt`; o id público é um hash do sid (nunca o sid). O 429 do `sign-in` e do `challenge`
  ganha `Retry-After` (cenário `signIn: 'rate-limited'` e `challenge: 'rate-limited'`, já existentes).
- **Cenários novos**: `settings: 'error'` (500 na lista) e `sessions: 'error'`; `rateLimitRetryAfter` opcional
  (segundos, padrão 840; `'none'` para o 429 sem cabeçalho).
- **Teste de contrato**: `tools/mock-api/settings-contract.test.mjs` confere respostas do simulador contra os schemas de
  `openapi/admin.json` (como `reports-contract.test.mjs`), incluindo sessões.
- **Estado por teste**: tudo dentro do `session.auth`/estado separado por `x-mock-session`, como os outros módulos.

## R10. Testes

- **Unitários (Vitest)**: rótulos e unidades; validadores; `SettingsApi`/`CategoriesApi`/`SessionsApi` (corpo enviado,
  handles); seções e diálogos (validação, só campos alterados no PATCH, 409 no campo, recarga em 404); `routeAllowed`;
  `tooManyAttempts`; login e código com 429 (botão desabilitado, volta com `vi.advanceTimersByTime`).
- **e2e (simulador)**: `e2e/backoffice/settings.spec.ts` (Administradora e DPO: editar, limites, só leitura, aviso de
  retenção, categorias: criar, código repetido, editar ordem, desativar e conferir a lista pública), sessões em
  `e2e/backoffice/profile.spec.ts` (dois contextos, encerrar a outra, sair pela atual) e o 429 em
  `e2e/backoffice/sign-in.spec.ts` (mensagem, botão, `page.clock` para a espera). `routes.ts`: `/configuracoes` deixa
  de ser placeholder (a11y e layout já percorrem as rotas). Acesso negado para quem não tem as três permissões em
  `guards.spec.ts`.
- **e2e real**: um passo no `e2e/backoffice-api/users.spec.ts` com a Administradora já logada: ler parâmetros e
  categorias e listar as próprias sessões, sem gravar (não altera o catálogo do ambiente real). Roda só no fim da
  implementação, pela trava do e2e.
- **Privacidade**: os e2e usam `privacyGuards`; nenhuma regra nova de armazenamento (a espera do 429 fica em memória;
  teste unitário confere que nada vai para a URL).

## R11. Design system e documentação

- Sem componente visual novo: tabela (`DataTable`), confirmação (`ConfirmDialog`), aviso fixo (formato do
  `InternalNotes`), anúncios (`Notification`/`NotificationService`), `EmptyState`, `LoadingState`, `FormFieldError`. Se a linha de parâmetro precisar de um padrão próprio, ele entra em
  `docs/design-system/components/` na mesma mudança.
- Atualizar `docs/tarefas/09-*.md`, `12-perfil.md`, `05-backoffice-auth.md` (critérios), o ponto em aberto 9 do
  `docs/tarefas/README.md` (efeito da retenção decidido pela API), `AGENTS.md` e `README.md` (telas, simulador).

## R12. Estado do Spec Kit compartilhado

- `.specify/feature.json` e o bloco do `CLAUDE.md` apontam para a feature 008, que outro agente está implementando.
  Esta feature não os altera no setup nem no implement (decisão do usuário) (os scripts do Spec Kit gravariam o `feature.json`); os artefatos foram criados à
  mão em `specs/010-backoffice-admin-settings/`. O implement roda à mão, apontando para a pasta da 010; a T001 só é
  feita no fim e só se a 008 já tiver terminado (senão fica registrada como pendente).
