# Research: Painel por perfil e relatórios agregados no backoffice

Decisões técnicas da feature 017. Fontes: `docs/tarefas/11-backoffice-dashboard-e-relatorios.md`,
`canal-denuncias-api/docs/tarefas/15-reporting.md`, `canal-denuncias-api/src/modules/access-control/abilities.ts`
(`dashboard.read` para COMPLIANCE_MANAGER, DPO e AUDITOR), `openapi/admin.json` (REP-03: `limit` de 1 a 100,
`status`, `assignedTo=me`, `overdue`, sem total), a spec da API em construção
(`canal-denuncias-api/specs/020-reporting-indicators`) e as features 007, 008, 011 e 015 do front.

## R1. Painel: cartões por permissão

- **Decision**: `dashboard-cards.ts` exporta `cardsFor(can)`, função pura que devolve a lista de cartões a partir de
  `StaffSession.can`: `reports.treat` → `assigned` ("Atribuídas a você", filtro `assignedTo=me`, com o complemento das
  vencidas dessa mesma página); `reports.triage` → `awaitingTriage` (`status=RECEIVED`) e `overdue` (`overdue=true`);
  `dashboard.read` → atalho "Ver relatórios" (sem número). Sem cartão nenhum, a página mostra a orientação para usar o
  menu e não chama a API.
- **Rationale**: o `AGENTS.md` manda decidir menu e telas só pelas `abilities` do `/me`; nomes de perfil não aparecem
  no front. As permissões batem com o backlog (Analista tem `reports.treat`; Gestora tem `reports.triage` e
  `reports.treat`). "Aguardando triagem" = `RECEIVED`, a primeira seção da fila de triagem (feature 008).
- **Alternatives considered**: decidir pelo perfil (`roles`) — copiaria a matriz da API; cartão "Vencidas" para o DPO
  (`reports.list`) — fora do backlog; indicadores do REPT-01 no painel — ficam na tela de relatórios, com período.

## R2. Painel: contagem com uma página da caixa

- **Decision**: `DashboardApi.page(filters)` chama `reportsAdminControllerList` (entrada `@canal/shared/api/admin/reports`,
  já existente) com `limit: 100` e os filtros do cartão. `countOf(page)` devolve `{ count: items.length, more:
nextCursor !== null }` e `overdueOf(page)` conta `items.filter(i => i.overdue)` (com `more` quando todos os 100 são
  vencidos e há próxima página). O texto é `"100 ou mais"` quando `more`, senão o número (pt-BR). Cada cartão tem o
  próprio estado (`loading | ready | error`) e o próprio "Tentar de novo"; a falha de um não afeta os outros. A
  chamada passa `API_CALLER_HANDLES` vazio (5xx e rede seguem o `errorInterceptor`, que mostra a mensagem global) e o
  cartão mostra a frase local.
- **Rationale**: a caixa não devolve total; o backlog pede "dados da própria caixa" enquanto os indicadores não
  existem. A API ordena vencidas primeiro, então as vencidas das atribuídas saem da mesma página sem consulta extra.
  O front não calcula prazo: usa o `overdue` da resposta. Os itens só são contados e descartados (nada de protocolo
  na tela). O painel não muda `ReportsApi` (página de 50, usada pela caixa).
- **Alternatives considered**: percorrer todas as páginas (custo sem limite, várias leituras auditadas); pedir um
  endpoint de contagem à API (fora do escopo; os indicadores REPT-01 cobrem a visão agregada).

## R3. Cliente gerado: entrada `admin/reporting` e tipos derivados

- **Decision**: as três funções geradas do REPT-01 a 03 entram em `@canal/shared/api/admin/reporting`
  (`projects/shared/src/api/admin-reporting.ts` e caminho no `tsconfig.json`). Os tipos de tela ficam em
  `features/reporting/reporting.types.ts`, derivados por `ApiBody<typeof …>` e pelos `$Params` gerados. O CSV chega
  como o corpo da função gerada (`Blob` ou `string`, conforme o tipo de conteúdo declarado); o serviço entrega sempre
  um `Blob` (`new Blob([texto], { type: 'text/csv;charset=utf-8' })` quando vier texto).
- **Rationale**: princípio V e `AGENTS.md` (nenhum tipo de resposta à mão); entrada por área mantém as funções fora
  do bundle inicial (como `admin/audit` na 011).
- **Alternatives considered**: `HttpClient` direto com tipo à mão (proibido); barril `@canal/shared/api/admin`.
- **Já fixado pela spec da API (020)**: `from`/`to` como `AAAA-MM-DD` no fuso de São Paulo (máximo 366 dias, padrão
  30 dias); `months` de 1 a 24 (padrão 12); contagem `number | "<3"`; medianas em segundos com amostra, nulas com
  amostra menor que 3; CSV `text/csv; charset=utf-8` com BOM, cabeçalho `date,metric,group,count`; sem percentual
  dentro do prazo. **Pendente do `openapi/admin.json`**: nomes exatos dos campos e o tipo gerado do corpo do CSV. O
  implement das US2 a US4 começa com `api-sync` + `api:generate` e ajusta este item, o data-model e os contratos.

## R4. Período

- **Decision**: `reporting-period.ts` com `periodFromParams`, `periodToParams`, `defaultPeriod(today)`,
  `validatePeriod` e `toApiParams`. URL: `from` e `to` como `AAAA-MM-DD`. Padrão: de hoje − 29 dias até hoje (30
  dias), com "hoje" calculado no fuso `America/Sao_Paulo` (D69: datas e exportações da API nesse fuso), por
  `Intl.DateTimeFormat`. Validação: datas reais, início ≤ fim e no máximo 366 dias (limite da API; data futura é aceita pela API e
  pela tela).
  Período inválido na URL → padrão, sem erro. O formulário é um Reactive Form tipado com dois `input type="date"`
  (`matInput`) e "Aplicar período"; aplicar navega com a query string (o `queryParamMap` dispara a consulta).
- **Rationale**: FR-005; datas não são sensíveis; voltar e recarregar repetem a consulta; o fuso fixo evita que duas
  pessoas em fusos diferentes vejam "últimos 30 dias" diferentes do que a API agrega.
- **Alternatives considered**: datepicker do Material (mais código; o nativo basta, como na trilha); período só em
  memória (perde a consulta ao voltar); fuso do navegador (a trilha usa, mas lá o filtro é sobre instantes, aqui a API
  agrega por dia no fuso do canal).

## R5. Valores suprimidos e nenhuma conta no front

- **Decision**: `reporting-values.ts` exporta `countText(value)`: número → `toLocaleString('pt-BR')`; `"<3"` → "Menos
  de 3"; qualquer outra coisa → "Indisponível". Nenhuma função soma, subtrai ou divide valores de agregados; totais e
  percentuais só aparecem se vierem da API. Rótulos de agrupamento usam os `Record` da caixa (`STATUS_LABELS`,
  `REPORTER_TYPE_LABELS`, `OUTCOME_LABELS`) por uma função com fallback ("Valor não reconhecido (CÓDIGO)"); categoria
  pelo nome que a API mandar.
- **Rationale**: REPT-01 exige supressão de grupos com menos de 3 (pode identificar alguém numa empresa só); um total
  calculado no front, menos a soma dos outros grupos, revelaria o valor. Teste unitário prova que a tela não mostra
  nenhum número que não esteja na resposta.
- **Alternatives considered**: mostrar "<3" cru (ruim para leitor de tela); esconder a linha (perde a informação de
  que existe o grupo).

## R6. Gráfico da série mensal: SVG próprio

- **Decision**: `MonthlyChart` desenha um gráfico de barras agrupadas em SVG no próprio template: `viewBox` fixo,
  escala linear calculada do maior valor numérico da série (suprimidos ficam fora da escala e não têm barra; o mês
  mostra "<3", explicado na legenda, no lugar do valor; a tabela diz "Menos de 3"), atributos geométricos por binding `[attr.x]`, `[attr.y]`, `[attr.height]`, e
  cor por classe com `fill: var(--mat-sys-primary)` (recebidas) e `var(--mat-sys-tertiary)` (encerradas). Legenda em
  HTML com amostra e texto; valor de cada barra em texto acima dela; eixo de meses com rótulo curto
  (`dez/2025`). O `svg` tem `role="img"`, `aria-labelledby` para título e descrição (resumo do período e aviso de que
  a tabela traz os números). Ao lado (abaixo em telas estreitas), uma `table` no padrão Tabela de dados com mês,
  recebidas e encerradas. O gráfico fica numa região que rola na horizontal em telas estreitas, nunca a página.
- **Rationale**: BRPT-03 pede compatibilidade com CSP estrita e Trusted Types e empacotamento no bundle. Bibliotecas
  comuns (Chart.js, ECharts) injetam estilo inline ou usam canvas sem texto acessível e somam dezenas de kB; o
  princípio VIII só aceita dependência nova com trabalho substancial, e 12 meses × 2 séries é um SVG de poucas linhas.
  Atributos SVG e classes não são estilo inline; os estilos do componente já vão com nonce. O valor em texto e a
  tabela atendem a WCAG 1.4.1 (cor não é o único sinal) e 1.1.1.
- **Alternatives considered**: Chart.js/ECharts (dependência pesada, estilo inline, canvas); barras em CSS por
  `[style.width.%]` (CSSOM é aceito pela CSP, mas o projeto evita estilo dinâmico e o `check:styles` não cobre
  valores calculados); só a tabela (o critério pede gráfico).

## R7. Exportação CSV

- **Decision**: `ReportingApi.exportCsv(period)` chama a função gerada com o período aplicado e devolve `Blob`; a
  página chama `downloadFile(nome, blob)` de `@canal/shared/files` com
  `indicadores-${from}-a-${to}.csv` (o nome que a API sugere no `Content-Disposition`). Estado `idle | exporting | error` em sinal; botão `mat-stroked-button`
  "Exportar CSV" (texto "Exportando…" e `disabled` durante), anúncio "Arquivo exportado." por `LiveAnnouncer`. A
  chamada trata 400 na tela (`API_CALLER_HANDLES` `[400]`, mensagem do período recusado); 5xx e rede seguem o
  `errorInterceptor` e a tela mostra a frase padrão perto do botão. A assinatura é cancelada no `DestroyRef` (sair da
  tela não baixa).
- **Rationale**: FR-009; mesma técnica do anexo (feature 015 R5): âncora com `download`, sem sink de Trusted Types; o
  período vai só na chamada à API (query string da requisição, não na URL do navegador além do período já na tela).
- **Alternatives considered**: link direto para a rota da API (`<a href>`): levaria o cookie, mas abriria fora do
  `HttpClient` (sem tratamento de erro, sem `api:` e com o período na barra de endereço de um download); ler o
  `Content-Disposition` (o nome do front é previsível e sem dado sensível).

## R8. Simulador e contrato

- **Decision**: `tools/mock-api/reporting.mjs` com as três rotas, exigindo sessão com `dashboard.read` (403
  `ACCESS_DENIED` sem ela, 401 sem sessão), validação de período como a API (400 com `code` do contrato), corpo
  determinístico com a sentinela `SIMULADA` nos nomes de categoria, e cenários: `reporting: default | empty | suppressed
| error`, `monthly: default | suppressed | error`, `reportingExport: ok | error`. `reporting.test.mjs` cobre
  permissões, validação e cenários; `reporting-contract.test.mjs` confere as respostas contra `openapi/admin.json`
  (`loadContract`). O `server.mjs` liga o módulo como os outros.
- **Rationale**: FR-014 e o padrão das features 007 a 015.
- **Alternatives considered**: interceptar no Playwright (`page.route`): não serve ao ambiente de dev com o simulador.

## R9. e2e

- **Decision**: `e2e/backoffice/dashboard.spec.ts` (Analista, Gestora, DPO, Administradora; atalhos; falha de um
  cartão; teto "100 ou mais" com a conta e o cenário que tiver mais de 100, ou pelo unitário se o simulador não tiver);
  `e2e/backoffice/reporting.spec.ts` (indicadores, supressão, período na URL e validação, série com gráfico e tabela,
  exportação com o `download` do Playwright conferindo nome e conteúdo, falhas, Analista sem acesso). O axe e o layout
  já percorrem `/painel` e `/relatorios` (`BACKOFFICE_ROUTES`); os testes novos rodam axe com os blocos carregados. No
  e2e real, um passo no teste da equipe (`e2e/backoffice-api/users.spec.ts`) com a pessoa criada (Gestora + Analista +
  Auditora, que tem `dashboard.read`): painel com os cartões, relatórios carregados e exportação baixada; nenhuma
  entrada nova da Administradora (que não tem `dashboard.read`).
- **Rationale**: VI (fluxos com e2e) e a regra de não gastar entradas da conta de teste.
- **Alternatives considered**: teste real separado (outra entrada da Administradora para criar a pessoa).

## R10. Design system e decisões registradas

- **Decision**: dois componentes novos no design system: `Dashboard` (cartão do painel: título, número em
  `mat-sys-display-small`, complemento, link; borda `--canal-border`, raio `mat-sys-corner-medium`; grade que quebra em
  coluna) e `ReportingCharts` (destaques, tabela de agregados com "Menos de 3", gráfico de barras em SVG com legenda e
  tabela). `docs/validacoes/relatorios.md` registra as decisões de R2 (contagem do painel), R5 (supressão) e R6
  (gráfico), com o motivo e a divergência do backlog. README (telas), AGENTS (regra da feature), backlog (critérios) e
  `bundle.md` (medição) com edição pontual.
- **Rationale**: o `AGENTS.md` exige atualizar o design system na mesma mudança e registrar decisões em `docs/`.
