# Research: Caixa e detalhe de denúncias no backoffice

Decisões da Phase 0. Fontes: spec da feature, `docs/tarefas/06-backoffice-caixa-e-detalhe.md`, contrato da API
(`canal-denuncias-api/specs/009-reports-submission-reading/contracts/denuncias-api.md` e `openapi/admin.json`, já
sincronizado no front pela T047 da feature 002), `docs/design-system/` e o código das features 004 e 005.

## R1. Cliente gerado e tipos da tela

- **Decision**: nova entrada `@canal/shared/api/admin/reports` com as duas funções geradas
  (`reports-admin-controller-list` e `reports-admin-controller-detail`), importadas do arquivo de cada rota, como
  `@canal/shared/api/admin/users`. Tipos da tela derivados com `ApiBody<F>` e `$Params` em
  `features/reports/reports.types.ts` (`ReportSummary`, `ReportPage`, `ReportDetail`, `ReportContent`, `ReportStatus`,
  `Priority`, `ReporterType`, `Outcome`, `ReportFilters`). Nenhum formato de resposta escrito à mão.
- **Rationale**: princípio V e regra do `AGENTS.md`; a entrada por área evita levar funções ao bundle inicial (R10 da
  feature 005: cada função gerada tem `fn.PATH = ...`, que impede o tree shaking).
- **Alternatives considered**: reexportar `functions.ts` (levaria todas as rotas administrativas ao chunk que a importar);
  chamar `HttpClient` com caminho escrito à mão (contra o princípio V).

## R2. Filtros na query string, cursor em memória

- **Decision**: os filtros `status`, `priority`, `assignedTo=me` e `overdue=true` ficam na query string da caixa
  (BREP-01 permite: não são sensíveis). A tela lê os parâmetros da rota, valida cada um contra as listas do contrato
  (listas de valores conferidas pelo compilador, como `DATA_TYPES` do portal) e ignora o que não reconhece; mudar um
  filtro navega para a mesma rota com os novos parâmetros (uma entrada no histórico por mudança), e a lista recomeça.
  O cursor fica só em memória: recarregar recomeça do início com os mesmos filtros.
- **Rationale**: FR-006 e FR-017 (voltar do detalhe mantém o recorte, recarregar também). O cursor é opaco e pode
  expirar; na URL ele geraria links que quebram.
- **Alternatives considered**: filtros em memória como na equipe (feature 005; perde o recorte ao voltar do detalhe);
  `replaceUrl` em cada mudança (o botão voltar do navegador não desfaria um filtro, o que surpreende).

## R3. Filtro por categoria fora desta feature (decisão do usuário: opção A)

- **Decision**: sem filtro por categoria. A categoria aparece em cada linha. Registrar no backlog do front (BREP-01) a
  pendência e propor à API uma lista de categorias (id e nome, ativas e inativas) legível com `reports.list`.
- **Rationale**: `GET /api/admin/v1/categories` exige `categories.manage` (só ADMIN, que recebe 403 na caixa), e
  `GET /api/public/v1/categories` não traz o `id` que o filtro `categoryId` espera, nem as inativas. Montar as opções
  com as categorias das linhas já carregadas mostraria um filtro incompleto (só o que coube na primeira página).
- **Alternatives considered**: opções a partir das linhas carregadas (incompleto e enganoso); mapear o `code` público
  para o `id` (impossível sem o `id`); pedir a rota à API antes desta feature (atrasa o resto; é pergunta ao usuário).

## R4. Tabela da caixa

- **Decision**: tabela HTML nativa (`<table>` com `<caption>` e `<th scope="col">`), estilizada com os tokens do design
  system, dentro de um contêiner com rolagem horizontal própria (`role="region"`, rotulado, com `tabindex="0"`) para
  telas estreitas. O protocolo de cada linha é o link para o detalhe (o resto da linha não é clicável). Um padrão
  novo "Tabela de dados" entra em `docs/design-system/` na mesma mudança.
- **Rationale**: o backlog pede tabela e as 8 colunas são comparadas entre linhas (prazo, prioridade, responsável);
  tabela de dados é exceção prevista no critério de refluxo (WCAG 1.4.10), e a página continua sem rolagem horizontal.
  A tabela nativa não traz dependência nova ao chunk (o `MatTable` soma dezenas de kB e não é necessário sem ordenação
  nem paginação no cliente).
- **Alternatives considered**: cartões como na equipe (perde a comparação entre linhas que o backlog pede); `MatTable`
  (peso sem ganho); duas marcações (tabela e cartões) por largura (duplica o DOM e os testes).

## R5. Relato só na memória da tela

- **Decision**: `ReportDetailState extends ScreenState<ReportDetail>` (lib), fornecido no componente da rota do detalhe;
  a tela busca o detalhe a cada abertura (sem cache entre telas) e o estado é destruído com a rota. O encerramento da
  sessão (`StaffSession.end()`) navega para o login, destruindo o `Shell` e o detalhe. O título da página é fixo
  ("Denúncia | Backoffice"), sem protocolo.
- **Rationale**: FR-013 e BREP-02 ("ao sair, o relato é apagado"); padrão D35 do front já usado no portal.
- **Alternatives considered**: guardar o detalhe num serviço `providedIn: 'root'` para voltar mais rápido (o relato
  sobreviveria à tela); `@ngrx/signals` (o comentário do `ScreenState` previa para a caixa, mas cada tela tem uma única
  fonte assíncrona e nenhuma regra compartilhada entre componentes: o critério de adoção não é atingido).

## R6. Erros tratados pela tela

- **Decision**:
  - Caixa: `400` no "Carregar mais" (cursor recusado) é tratado pela tela (`API_CALLER_HANDLES`): recomeça do início com
    os mesmos filtros, com aviso anunciado. Outros erros seguem o `errorInterceptor` (mensagem padrão) e a tela mostra
    "Tentar de novo", mantendo os itens já carregados.
  - Detalhe: `404` e `400` (id malformado) mostram "Denúncia não encontrada ou sem acesso"; `410` (`REPORT_SHREDDED`)
    mostra "Denúncia expurgada pela política de retenção"; os três sem snackbar (`API_CALLER_HANDLES`). `503` e `500`
    seguem o `errorInterceptor`, com "Tentar de novo" e nenhum dado parcial.
  - `403` (permissão perdida durante o uso): o `errorInterceptor` já mostra a mensagem de acesso negado; a tela mostra
    o estado de erro sem dados. A tela de acesso negado da feature 004 continua sendo a das rotas (guard).
- **Rationale**: FR-014 a FR-016; BREP-06 pede a mesma mensagem para inexistente e sem acesso (a API já devolve 404
  para os dois, D-matriz da 009). O código de erro é lido com `errorCodes` (D56), nunca o `message`.
- **Alternatives considered**: redirecionar 404 para a caixa com snackbar (o link quebrado some sem explicação).

## R7. Rótulos e status

- **Decision**: `features/reports/report-labels.ts` com `Record<Enum, string>` para status, prioridade, tipo de
  denunciante, desfecho e tipos de dados (o compilador reprova valor novo do contrato sem rótulo). Status no
  `StatusChip`: `RECEIVED`, `IN_TRIAGE` e `UNDER_INVESTIGATION` em `info`; `AWAITING_REPORTER` em `warning`;
  `CONCLUDED` em `success`; `INVALID` e `ARCHIVED` em `neutral`. Vencida: texto "Vencida" com o tom `danger` ao lado da
  data do prazo. Prazo suspenso: texto "Suspenso (aguardando o denunciante)" quando o status é `AWAITING_REPORTER`;
  "—" com rótulo acessível "Sem prazo" quando `dueAt` é nulo e o status é qualquer outro (sem copiar a lista de status
  encerrados da API). A tela não calcula prazo nem vencimento: usa `dueAt` e `overdue` da API.
- **Rationale**: FR-002, FR-003, FR-007; D23; princípio III (o front só traduz o que a API envia). Os rótulos de status
  seguem os do portal (`tracking-labels.ts`) onde o termo é o mesmo, na voz da equipe.
- **Alternatives considered**: rótulos vindos da API (a API não envia rótulos); decidir "suspenso" por `dueAt === null`
  (não distingue suspenso de encerrado).

## R8. Datas

- **Decision**: `staffDateTime` (lib, `DateFormats`) para recebimento, prazo e encerramento, com hora exata; "quando
  aconteceu" do relato (`AAAA-MM-DD` ou `AAAA-MM`) formatado como no portal (dia/mês/ano ou "mês de ano").
- **Rationale**: BREP-01 ("datas com hora exata") e o design system.

## R9. Tamanho da página e "Carregar mais"

- **Decision**: `limit=50` (contrato aceita 1 a 100, padrão 20), como a equipe. Uma busca por vez (`exhaustMap` no
  "Carregar mais"; `switchMap` na troca de filtros, descartando página antiga). Ao carregar mais, o foco fica no botão
  (ou vai para a primeira linha nova quando o botão some) e a quantidade nova é anunciada.
- **Rationale**: FR-004 e o padrão da feature 005.

## R10. Simulador

- **Decision**: `tools/mock-api/reports.mjs` com as duas rotas, ligado ao estado de autenticação (`auth.mjs`): ~60
  denúncias fictícias com sentinela `SIMULADA` (vencidas, aguardando o denunciante, encerradas, sem prioridade, sem
  responsável, uma expurgada, uma com identificação, uma com relato máximo); escopo como a API (Gestor e DPO todas,
  Analista só as atribuídas, ADMIN e AUDITOR 403); filtros, ordem e cursor `SIMULADA.<id>`; 404 igual para inexistente e
  fora do escopo; 410 `REPORT_SHREDDED`; cenários `reports: default | empty | error` e `reportDetail: ok | error |
unavailable`. Novas contas `gestora` (COMPLIANCE_MANAGER) e `dpo` (DPO); a `analista-com-denuncias` passa a ter as
  três denúncias atribuídas de verdade. `tools/mock-api/reports-contract.test.mjs` confere as respostas contra
  `openapi/admin.json`, como o teste de contrato do envio (T049 da feature 002), reaproveitando o validador.
- **Rationale**: e2e determinístico de todos os estados; o teste de contrato impede o simulador de divergir da API.
- **Alternatives considered**: só a API real (não monta vencida, expurgada nem Analista com atribuição, que dependem de
  rotas de tratativa que ainda não existem).

## R11. e2e contra a API real (com a correção A1 do analyze)

- **Decision**: a caixa e o detalhe entram no teste da equipe contra a API real (`e2e/backoffice-api/users.spec.ts`),
  que já tem uma única entrada da Administradora e um único primeiro acesso da pessoa criada. A pessoa passa a ser
  cadastrada como Gestora de compliance (o resto do teste não depende do perfil Analista); depois do primeiro acesso,
  num passo novo, o teste envia uma denúncia pela rota pública do portal (`http://portal:8080/api/public/v1/reports`,
  relato fictício, protocolo marcado como sensível) e a Gestora abre a caixa, filtra por "Recebida", acha o protocolo
  (com "Carregar mais" se preciso), abre o detalhe e confere o relato. A desativação no fim (também em falha) continua.
  As entradas por execução de `npm run e2e:api` são contadas por conta e registradas em `docs/validacoes/caixa-detalhe.md`:
  limite de 8 por conta a cada 15 minutos.
- **Rationale**: FR-019; a conta de teste é Administradora e não lê denúncias. Juntar os dois fluxos não acrescenta
  nenhuma entrada da Administradora (decisão do usuário).
- **Alternatives considered**: um teste separado com outra entrada da Administradora (estoura o orçamento de
  entradas); conta fixa de Gestor (mais um segredo para guardar).

## R12. Bundle e placeholder

- **Decision**: caixa e detalhe continuam em `loadComponent` (bundle inicial do backoffice inalterado); as abas do
  placeholder do detalhe (`MatTabsModule`) saem, porque só o relato existe nesta feature. Medir e registrar em
  `docs/validacoes/bundle.md`.
- **Rationale**: princípio VII; spec ("sem abas vazias").

## R13. DPO somente leitura

- **Decision**: nesta feature nenhuma tela tem ação; o teste do detalhe confere, com o DPO e com o Gestor, que não há
  botão além de "Voltar para a caixa" e "Tentar de novo". Quando a tratativa chegar (feature seguinte), as ações
  dependerão de `reports.triage` e `reports.treat` do `/me` (o DPO não as tem, D20).
- **Rationale**: FR-012; princípio III (o front reflete as permissões da API, não o nome do perfil).
