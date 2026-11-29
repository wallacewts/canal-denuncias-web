# Bundle do portal

## Feature 002 (envio de denúncia) · 2026-11-28

Medido com `ng build portal` (produção) depois da US3.

| Item                                                                                         | Tamanho   | Comprimido (estimado) |
| -------------------------------------------------------------------------------------------- | --------- | --------------------- |
| Inicial do portal (`main` + estilos)                                                         | 413,41 kB | 102,86 kB             |
| Inicial antes da feature 002 (depois da fase 2)                                              | 367,60 kB | 91,01 kB              |
| Chunks lazy com código da feature (fluxo, telas novas, página inicial, aviso de privacidade) | 86,5 kB   | —                     |
| Inicial do backoffice                                                                        | 346,84 kB | 90,20 kB              |

- **Orçamento:** aviso em 440 kB e erro em 500 kB no `angular.json` (decisão do usuário; D52 no registro de decisões da
  API). Antes, o aviso era 400 kB.
- **Por que o inicial cresceu:** o código da feature fica todo em chunks lazy. O esbuild atribui cada arquivo de
  biblioteca a um único chunk, e partes do runtime do Angular e do Material que só as telas novas usam
  (`@angular/core`, `@angular/common`, `@angular/cdk/a11y`) vão para o `main`, que já carrega esses arquivos. Medido
  numa cópia do projeto: o `MatDialog` soma ~11 kB, o `formatDate` do `PortalDatePipe` soma ~11 kB, e o
  `ConfirmDialog` sozinho já levaria o inicial a ~402 kB. O otimizador de chunks do Angular
  (`NG_BUILD_OPTIMIZE_CHUNKS=1`) não reduziu nada.
- **Meta da research R12:** chunks do fluxo até 150 kB somados (86,5 kB, ok). A meta de inicial de +5 kB foi substituída
  pela decisão do orçamento (ver `specs/002-report-submission-wizard/plan.md`, Complexity Tracking).

## Feature 006 (design system) · 2026-11-28

Medido com `npm run build` (produção) no início (`a1219b2`) e no fim da feature.

| App        | Antes     | Depois    | Diferença |
| ---------- | --------- | --------- | --------- |
| Portal     | 417,20 kB | 417,86 kB | +0,66 kB  |
| Backoffice | 392,45 kB | 392,92 kB | +0,47 kB  |

- **Meta:** no máximo +1 kB no portal (decisão do usuário, `specs/006-design-system-alignment/plan.md`); ok, abaixo do
  aviso de 440 kB.
- **Origem:** +0,47 kB nos dois apps são as variáveis novas do tema no `styles.css` (`--canal-border`, par de atenção,
  escala `--canal-space-*`); no portal, mais +0,19 kB de nomes de variáveis no lugar de literais nos estilos da casca e
  do `PageHeader`, que estão no bundle inicial. Nenhum TypeScript novo no bundle inicial.

## Envio integrado (T047 a T050 da feature 002) e feature 007 (caixa e detalhe) · 2026-11-28

Medido com `npm run build` (produção) no fim de cada uma.

| App        | Antes     | Depois    | Diferença |
| ---------- | --------- | --------- | --------- |
| Portal     | 417,86 kB | 417,74 kB | −0,12 kB  |
| Backoffice | 392,92 kB | 392,23 kB | −0,69 kB  |

- **Portal:** o cliente gerado do envio entra pela entrada `@canal/shared/api/public/reports`, só nos chunks do fluxo;
  a validação manual das respostas saiu.
- **Backoffice:** caixa e detalhe ficam sob demanda (`report-inbox-page` 11,17 kB e `report-detail-page` 8,15 kB, mais
  `mat-checkbox` e o select nativo em chunks compartilhados). O inicial caiu porque o placeholder do detalhe deixou de
  usar `MatTabsModule`. Nenhum TypeScript novo no bundle inicial.

## Acompanhamento integrado (T037 da feature 003) · 2026-11-28

Medido com `npm run build` (produção).

| App        | Antes     | Depois    | Diferença |
| ---------- | --------- | --------- | --------- |
| Portal     | 417,74 kB | 418,25 kB | +0,51 kB  |
| Backoffice | 392,23 kB | 392,28 kB | +0,05 kB  |

- **Portal:** o `ReporterAccess` (inicial) passou a chamar o encerramento no servidor. Com a função gerada importada
  direto, o construtor de requisições do cliente gerado foi para o inicial (423,11 kB, +5,4 kB); com o carregamento sob
  demanda ao abrir o acesso, fica num chunk compartilhado com a consulta. As funções e os validadores do acompanhamento
  continuam nos chunks da consulta e do acompanhamento.
- **Os dois apps:** `bearerFor` em lista no `credentialsInterceptor` da lib.

## Tratativa do caso (T046 da feature 008) · 2026-11-28

Medido com `ng build backoffice --stats-json` (produção). O build do portal estava quebrado no momento pela mudança em
andamento de outro agente (mensagens do portal), sem relação com esta feature.

| App        | Antes     | Depois    | Diferença |
| ---------- | --------- | --------- | --------- |
| Backoffice | 392,28 kB | 393,10 kB | +0,82 kB  |

- **Backoffice:** fila (`triage-page` 6,86 kB) e detalhe (`report-detail-page` 120,18 kB, com abas, diálogos, rádio e
  formulários reativos do Material) continuam sob demanda; a caixa caiu para 8,76 kB com a tabela no `ReportTable`. As
  funções geradas da tratativa ficam na entrada `@canal/shared/api/admin/case`, fora do inicial. O `main` não tem nenhum
  módulo de `features/reports`, `features/triage` nem da entrada `/case` (conferido no `browser-stats.json`); a diferença
  de +0,82 kB não foi atribuída a um módulo.

## Trilha de auditoria (T030 da feature 011) · 2026-11-28

Medido com `npm run build` (produção, `--stats-json`) e `npm run check:build` (verde), com o estado do repositório no
momento (outras features em andamento).

| App        | Inicial   | Chunk da trilha                                    |
| ---------- | --------- | -------------------------------------------------- |
| Backoffice | 393,63 kB | `audit-trail-page` 29,72 kB (9,13 kB transferidos) |

- **Backoffice:** a rota `/auditoria` já era `loadComponent`; a tela, a tabela, os filtros, o painel de verificação e as
  funções geradas (entrada `@canal/shared/api/admin/audit`) ficam só no chunk da rota. Nenhum texto da tela aparece no
  `main` (conferido no build); o inicial não muda com esta feature.

## Páginas institucionais (T031 da feature 009) · 2026-11-28

Medido com `ng build portal --stats-json` (produção), antes e depois da feature, com o mesmo estado do repositório.

| App    | Antes     | Depois    | Diferença |
| ------ | --------- | --------- | --------- |
| Portal | 418,60 kB | 417,96 kB | −0,64 kB  |

- **Portal:** aviso de privacidade, ajuda e página não encontrada ficam sob demanda (`help-page` 8,61 kB,
  `not-found-page` 1,1 kB, texto do aviso no chunk da página e no da revisão). No inicial entrou só a rota curinga do
  `app.routes.ts`. A primeira versão da ajuda, com o `MatExpansionModule`, levava ao inicial o `FocusKeyManager` da CDK
  (`_list-key-manager-chunk`, +5,5 kB; inicial em 423,78 kB), porque o módulo já é importado pelo inicial e o esbuild põe ali
  o código usado por qualquer chunk; com o `CdkAccordion` e botões nativos, isso não acontece (research R4 da feature 009).
  As variações restantes são de módulos do Angular redistribuídos entre chunks.

## Administração do backoffice (T040 da feature 010) · 2026-11-28

Medido com `ng build backoffice --stats-json` (produção), com o estado do repositório no momento.

| App        | Antes (fim da 008) | Depois    | Chunks da feature                                          |
| ---------- | ------------------ | --------- | ---------------------------------------------------------- |
| Backoffice | 393,10 kB          | 393,63 kB | `settings-page` 25,33 kB (7,24 kB); `profile-page` 8,60 kB |

- **Backoffice:** "Configurações" e as sessões do perfil são `loadComponent`, e as funções geradas ficam nas entradas
  `@canal/shared/api/admin/settings` e `/sessions`, fora do inicial (nenhum texto das telas no `main`, conferido no
  build). No inicial entram só `routeAllowed` e `StaffSession.signOut()` (+0,53 kB, medida que também inclui o que a 011
  tinha no repositório no momento).

## Mensagens, filtro por categoria e bloqueio (T020 da feature 012) · 2026-11-28

Medido com `ng build backoffice --stats-json` (produção), com o estado do repositório no momento.

| App        | Antes (fim da 010) | Depois    | Chunks da feature                                                       |
| ---------- | ------------------ | --------- | ----------------------------------------------------------------------- |
| Backoffice | 393,63 kB          | 393,63 kB | `report-detail-page` 130,83 kB (24,81 kB); `report-inbox-page` 10,24 kB |

- **Backoffice:** a aba "Mensagens" vai no chunk do detalhe e o filtro no da caixa; as funções geradas novas ficam nas
  entradas `@canal/shared/api/admin/case` e `/reports`, já carregadas sob demanda. Nada entra no inicial.

## Anexos e identidade no backoffice (T027 da feature 015) · 2026-11-28

Medido com `ng build backoffice --stats-json` (produção), com o estado do repositório no momento.

| App        | Antes (fim da 012) | Depois    | Chunks da feature                                                                      |
| ---------- | ------------------ | --------- | -------------------------------------------------------------------------------------- |
| Backoffice | 393,63 kB          | 393,82 kB | `report-detail-page` 153,97 kB (era 130,83 kB); `reveal-queue-page` 12,79 kB (4,07 kB) |

- **Backoffice:** as abas "Anexos" e "Identidade" vão no chunk do detalhe e a fila do DPO é `loadComponent`; as funções
  geradas ficam nas entradas novas `@canal/shared/api/admin/attachments` e `/identity`, fora do inicial (nenhum texto
  das telas no `main`, conferido no build). No inicial entra só a declaração da rota `identidade/pedidos` (+0,19 kB).

## Anexos e identificação no portal (T027 da feature 014) · 2026-11-29

Medido com `ng build portal --stats-json` (produção), com o estado do repositório no momento.

| App    | Antes (pedido da feature) | Depois    | Chunks da feature                                                                        |
| ------ | ------------------------- | --------- | ---------------------------------------------------------------------------------------- |
| Portal | ~418 kB                   | 420,23 kB | `tracking-page` 23,64 kB; `protocol-issued-page` 20,14 kB; `review-page` 9,97 kB; etapas |

- **Portal:** as etapas "Anexos" e "Identificação" são `loadComponent`; o `AttachmentPicker`, as regras e as chamadas
  ficam nos chunks do wizard e do acompanhamento, e as funções geradas na entrada nova
  `@canal/shared/api/public/attachments`. No inicial entra só o `REPORTER_BEARER` (token de contexto lido pelo
  `credentialsInterceptor`, que já está no inicial). A diferença para os ~418 kB inclui o que as features 013 e 015
  tinham no repositório no momento da medida. Abaixo do aviso de 440 kB.

## Painel e relatórios no backoffice (T034 da feature 017) · 2026-11-29

Medido com `ng build backoffice --stats-json` (produção), com o estado do repositório no momento.

| App        | Antes (pedido da feature) | Depois    | Chunks da feature                                   |
| ---------- | ------------------------- | --------- | --------------------------------------------------- |
| Backoffice | ~394 kB (393,82 kB)       | 392,92 kB | `dashboard-page` 7,72 kB; `reporting-page` 23,22 kB |

- **Backoffice:** as duas telas continuam `loadComponent` (os placeholders saíram dos chunks, que ficaram com as telas);
  as funções geradas dos indicadores ficam na entrada nova `@canal/shared/api/admin/reporting`, e o painel usa a função
  da caixa já existente (`/admin/reports`). O gráfico é SVG do template, sem biblioteca. O inicial não cresceu.
