# Research: Tratativa do caso no backoffice

Decisões da Phase 0. Fontes: spec da feature; `docs/tarefas/07-backoffice-triagem-e-tratativa.md` e
`06-backoffice-caixa-e-detalhe.md`; contrato da API (`canal-denuncias-api/specs/011-case-management/contracts/
gestao-caso-api.md`, `openapi/admin.json` sincronizado no commit `5a2bdab`); decisões D20, D22, D23, D56 e D80 a D86 da
API; `docs/design-system/`; o código das features 005 e 007.

## R1. Cliente gerado: entrada `@canal/shared/api/admin/case`

- **Decision**: nova entrada `@canal/shared/api/admin/case` (`projects/shared/src/api/admin-case.ts` e caminho no
  `tsconfig.json`) com as 12 funções novas: `caseAdminControllerTransition`, `…Assign`, `…Unassign`, `…Assignable`,
  `…Priority`, `…ListBlocks`, `…Block`, `…Unblock`, `…BlockSelf`, `caseNotesControllerCreate`, `…List` e `…History`.
  Tipos derivados com `ApiBody<F>` e `$Params` num arquivo novo, `features/reports/case.types.ts`: `ReportCaseState`,
  `CaseTransition`, `TransitionRequirement`, `UnmetCondition`, `AssignableUser`, `AccessBlock`, `InternalNote`,
  `NotesPage`, `HistoryEvent`, `HistoryActor` e `TransitionBody`. Nenhum formato de resposta escrito à mão.
- **Rationale**: princípio V e `AGENTS.md`; entrada separada da `/reports` para a caixa (que só lista) não carregar as
  funções da tratativa (cada função gerada tem `fn.PATH`, que impede o tree shaking; R10 da feature 005).
- **Alternatives considered**: acrescentar à entrada `/reports` (a caixa levaria as 12 funções no chunk dela); chamar o
  `HttpClient` com caminhos escritos à mão (contra o princípio V).

## R2. Estado do caso aplicado sobre o detalhe

- **Decision**: toda escrita que devolve `ReportCaseState` (transição, atribuição, retirada, prioridade, bloqueio de
  outra pessoa, desbloqueio) é aplicada sobre o `ReportDetailState` por uma função pura `applyCaseState(detail, state)`
  (`case-state.ts`), que copia os 10 campos do estado do caso e mantém o resto do detalhe (relato, categoria, protocolo,
  identidade). A função confere que o `id` é o mesmo. O tipo `ReportCaseState` vem da função gerada da transição; um
  teste de tipo garante que os campos do estado do caso existem no detalhe com o mesmo tipo.
- **Rationale**: FR-006 (sem buscar o relato de novo: cada abertura do detalhe é auditada como `REPORT_VIEWED`); D86
  (o estado do caso é uma projeção do detalhe).
- **Alternatives considered**: recarregar o detalhe a cada escrita (nova leitura do relato e nova linha na trilha a
  cada clique); guardar o estado do caso num sinal separado do detalhe (duas fontes para status e responsável).

## R3. Ações de status pela lista da API

- **Decision**: o bloco da tratativa desenha um botão por item de `allowedTransitions`, na ordem da API. O rótulo vem de
  `transitionLabel(to, from)` (`case-labels.ts`): `IN_TRIAGE` "Iniciar triagem", `UNDER_INVESTIGATION` "Encaminhar para
  apuração" (ou "Retomar apuração" quando o status atual é `AWAITING_REPORTER`), `AWAITING_REPORTER` "Aguardar o
  denunciante", `CONCLUDED` "Concluir", `INVALID` "Marcar como inválida", `ARCHIVED` "Arquivar" e `RECEIVED` "Voltar para
  recebida" (a API nunca oferece, mas o `Record` exige rótulo). Item com `unmet` não vazio: botão desabilitado de verdade
  (`disabled`, sem foco) e, logo abaixo, o texto do que falta, ligado ao botão por `aria-describedby`;
  `UNMET_LABELS: Partial<Record<string, string>>` com `ASSIGNEE` "Defina o responsável antes.",
  `REPORTER_MESSAGE` "Envie uma mensagem ao denunciante antes." (antecipado da MSG-03, decisão do usuário) e o texto genérico
  "Falta cumprir uma condição antes desta mudança." para qualquer código desconhecido (a MSG-03 vai acrescentar
  `REPORTER_MESSAGE`, D82). A lista vazia não desenha o grupo de botões.
- **Rationale**: princípio III e FR-001/FR-003; o rótulo só traduz o destino (e a origem, para o verbo), sem decidir
  nada. O tipo gerado de `unmet` hoje é só `'ASSIGNEE'`, mas o valor real pode crescer antes de o front regenerar o
  cliente: o texto genérico evita quebra.
- **Alternatives considered**: esconder a transição com `unmet` (a pessoa não saberia o que falta); botão com
  `aria-disabled` e foco (permite enviar e depender só da recusa da API; o texto já explica).

## R4. Diálogo da transição

- **Decision**: `TransitionDialog` (`features/reports/case/transition-dialog.ts`, `MatDialog`, `role="dialog"`) recebe o
  status atual, a transição escolhida e o id da denúncia. Título "Mudar para {status}?"; texto "De {atual} para
  {destino}."; campos só os de `requires`: desfecho (`mat-radio-group` obrigatório, três opções) com o aviso fixo "O
  denunciante verá o desfecho no acompanhamento." (D22), e justificativa (`textarea` obrigatório, 2.000 caracteres,
  contador "N de 2.000 caracteres", sem `maxlength`, erro "Escreva a justificativa." / "Use no máximo 2.000
  caracteres."; só espaços conta como vazio). Botões "Voltar" e o verbo da transição ("Concluir", "Arquivar"…). O
  próprio diálogo envia `{ to, from, outcome?, justification? }` (sempre com `from` = status mostrado; campos só os
  exigidos) e trata a resposta:
  - 200 → fecha com o `ReportCaseState`;
  - 400 `JUSTIFICATION_REQUIRED`, `OUTCOME_REQUIRED`, `OUTCOME_NOT_ALLOWED`, `ASSIGNEE_REQUIRED` ou validação → continua
    aberto, com o texto digitado e a mensagem do código em `role="alert"`;
  - 409 `REPORT_CHANGED` ou `INVALID_TRANSITION` → fecha com `{ changed: true }`; a página avisa "Essa denúncia mudou
    enquanto você trabalhava. A tela foi atualizada." e recarrega o detalhe;
  - 404 → fecha com `{ gone: 'not-found' }`; 410 → `{ gone: 'shredded' }` (a página descarta tudo, FR-022);
  - 503, 5xx, 403 e rede → mensagem padrão do `errorInterceptor`; o diálogo continua aberto com o texto.
    Envio único (botão desabilitado e `exhaustMap` enquanto espera). Transição sem `requires` usa o mesmo diálogo, só
    com a confirmação.
- **Rationale**: FR-002, FR-004, FR-005; o diálogo precisa ficar aberto nos 400 de requisito, por isso ele mesmo envia
  (o `ConfirmDialog` da lib só devolve booleano). Confirmar toda transição evita arquivar ou invalidar por clique
  acidental sem a tela precisar saber quais mudanças são definitivas.
- **Alternatives considered**: `ConfirmDialog` para transições sem campos e diálogo próprio só para as com campos (duas
  experiências para a mesma ação); enviar sem confirmação quando não há campos (arquivar sem volta num clique).

## R5. Erros das escritas do caso

- **Decision**: as funções do `CaseApi` (`features/reports/case.api.ts`) declaram em `API_CALLER_HANDLES` os status que
  a tela trata (400, 404, 409, 410); 401, 403, 503, 5xx e rede seguem o `errorInterceptor` (mensagem padrão, sessão).
  Códigos lidos com `errorCodes` (D56), nunca o `message`. Mensagens (`case-messages.ts`):

  | Código                                 | Mensagem                                                                     |
  | -------------------------------------- | ---------------------------------------------------------------------------- |
  | `JUSTIFICATION_REQUIRED`               | Escreva a justificativa para esta mudança.                                   |
  | `OUTCOME_REQUIRED`                     | Escolha o desfecho para concluir.                                            |
  | `OUTCOME_NOT_ALLOWED`                  | Esta mudança não aceita desfecho. Atualize a página e tente de novo.         |
  | `ASSIGNEE_REQUIRED`                    | Defina o responsável antes de encaminhar para apuração.                      |
  | `REPORT_CHANGED`, `INVALID_TRANSITION` | Essa denúncia mudou enquanto você trabalhava. A tela foi atualizada.         |
  | `REPORT_CLOSED`                        | A denúncia foi encerrada. A tela foi atualizada.                             |
  | `ASSIGNEE_NOT_ELIGIBLE`                | Essa pessoa não pode mais ser responsável. Escolha outra.                    |
  | `ASSIGNEE_BLOCKED`                     | Essa pessoa tem conflito de interesse nesta denúncia. Escolha outra.         |
  | `ALREADY_BLOCKED`                      | Essa pessoa já está bloqueada nesta denúncia. A lista foi atualizada.        |
  | `NOT_BLOCKED`                          | Esse bloqueio já tinha sido removido. A lista foi atualizada.                |
  | `BLOCK_TARGET_INVALID`                 | Não foi possível bloquear essa pessoa. Atualize a página e tente de novo.    |
  | 400 sem código (validação)             | Alguns dados não foram aceitos. Revise os campos destacados e tente de novo. |

  Todo 409 recarrega o que pode ter mudado (detalhe; na seção de conflitos, também a lista de bloqueios). 404 e 410
  depois de uma escrita levam às mensagens da feature 007 e descartam relato, notas, linha do tempo e bloqueios.

- **Rationale**: voz do design system (o que aconteceu e o que fazer); FR-004, FR-005, FR-022.
- **Alternatives considered**: mostrar o `message` da API (proibido pelo `AGENTS.md`); mensagem única para todo 409
  (perde o "escolha outra" da atribuição).

## R6. Layout do detalhe: bloco da tratativa e abas

- **Decision**: o detalhe passa a ter, abaixo do cabeçalho, a seção "Tratativa" (`dl` com Status, Desfecho, Responsável,
  Prioridade, Prazo, Prazo de resposta do denunciante, Encerrada em e Expurgo previsto em, cada um só quando existe) e
  os grupos de ação que a pessoa pode usar (status; responsável e prioridade; "Declarar conflito de interesse"). Abaixo,
  abas (`MatTabsModule`, já usado antes no placeholder): "Relato" (o conteúdo da 007, com os dados da denúncia que não
  são da tratativa), "Notas internas", "Linha do tempo" e, só com `reports.triage`, "Conflitos de interesse". As abas
  além do relato usam conteúdo sob demanda (`matTabContent`): notas, linha do tempo e bloqueios só são buscados quando
  a aba abre pela primeira vez.
- **Rationale**: BCASE-02 ("responsável no topo do detalhe"), BCASE-05 ("aba"); buscar sob demanda evita leituras
  auditadas que a pessoa não pediu (`INTERNAL_NOTES_VIEWED`, `REPORT_VIEWED` da linha do tempo e
  `REPORT_ACCESS_BLOCKS_VIEWED` são gravadas a cada leitura, D86).
- **Alternatives considered**: tudo numa página longa (carrega e audita tudo de uma vez; muita rolagem); abas também
  para a tratativa (o status e as ações ficariam escondidos atrás de uma aba).

## R7. Controles por permissão e por estado

- **Decision**: os controles dependem só do `StaffSession.can()` e de campos da API:

  | Controle                                   | Condição                                                             |
  | ------------------------------------------ | -------------------------------------------------------------------- |
  | Botões de status                           | itens de `allowedTransitions`                                        |
  | Responsável (alterar/remover) e prioridade | `can('reports.triage')` e `closedAt === null`                        |
  | Aba e ações de conflitos (lista, bloquear) | `can('reports.triage')`                                              |
  | "Declarar conflito de interesse"           | `can('reports.triage') \|\| can('reports.treat')` (nunca o DPO, D20) |
  | Campo de nota                              | `can('reports.treat')`                                               |
  | Aba de notas e linha do tempo (leitura)    | `can('reports.read')`                                                |

  "Encerrada" é `closedAt !== null` (presente se, e somente se, a denúncia está encerrada, D83), não uma lista de status.

- **Rationale**: princípio III e FR-020; o escopo (Analista só nas atribuídas) já é garantido pela API no 404.
- **Alternatives considered**: esconder a ação pelo nome do perfil (contra o `AGENTS.md`); copiar a lista de status
  encerrados (regra da API repetida).

## R8. Atribuição

- **Decision**: "Alterar responsável" abre `AssigneeDialog`: busca `GET /assignable-users` ao abrir (com
  `LoadingState`), mostra um `mat-radio-group` com os nomes (a responsável atual marcada, se estiver na lista) e
  "Atribuir"; lista vazia: "Nenhuma analista disponível para esta denúncia." Envia `PUT /assignee { userId }`; 409
  `ASSIGNEE_NOT_ELIGIBLE`/`ASSIGNEE_BLOCKED` mantém o diálogo aberto, com a mensagem, e recarrega a lista; 409
  `REPORT_CLOSED` fecha e recarrega o detalhe. "Remover responsável" usa o `ConfirmDialog` ("Remover o responsável?",
  "{Nome} deixa de ser responsável. Se for Analista, deixa de ver esta denúncia.", "Remover" / "Manter") e envia
  `DELETE /assignee` (sem corpo).
- **Rationale**: FR-010 a FR-012; lista de elegíveis da API (ponto em aberto 4 do backlog, resolvido por D84).
- **Alternatives considered**: `mat-select` no próprio bloco (muda o responsável sem confirmação ao navegar pelo
  teclado); autocomplete (até 500 nomes cabem num rádio com rolagem dentro do diálogo; sem busca no MVP).

## R9. Prioridade

- **Decision**: no bloco da tratativa, `select` nativo "Prioridade" (as quatro, mais "Sem prioridade" só quando ainda
  não há uma, desabilitado como opção) e o botão "Salvar prioridade", habilitado só quando o valor escolhido difere do
  atual. `PUT /priority`; 409 `REPORT_CLOSED` recarrega o detalhe.
- **Rationale**: FR-013; salvar na mudança do `select` dispararia pedidos ao navegar pelas opções com o teclado.

## R10. Conflito de interesse

- **Decision**:
  - **Autodeclaração**: "Declarar conflito de interesse" abre `SelfConflictDialog`: aviso "Você perde o acesso a esta
    denúncia na hora. Só o Gestor de compliance pode desfazer.", motivo opcional (2.000 caracteres, contador), botões
    "Voltar" e "Declarar conflito". `POST /access-blocks/me` → 204: o detalhe limpa o `ReportDetailState`, fecha os
    diálogos, mostra a notificação "Conflito declarado. Você não tem mais acesso a essa denúncia." (sem protocolo) e
    navega para `/denuncias` (com os filtros da caixa de origem, como o "Voltar para a caixa"). 404/410 → mesma saída
    (a pessoa já não alcança a denúncia).
  - **Seção da Gestora** (`ConflictsPanel`, aba "Conflitos de interesse"): lista dos bloqueios ativos (`GET
/access-blocks`) com pessoa, "Bloqueado por {nome}" ou "Autodeclarado", data e hora e o motivo ("Sem motivo
    informado" quando nulo); "Remover bloqueio" com `ConfirmDialog` → `DELETE /access-blocks/:userId` → estado do caso
    aplicado e lista recarregada. "Bloquear pessoa" abre `BlockDialog`: escolha da pessoa entre as analistas elegíveis
    (`GET /assignable-users`, só Analistas; inclui a responsável atual), motivo obrigatório (2.000, contador); escolhida a
    responsável atual, aviso "{Nome} é a responsável. A atribuição será desfeita." antes de confirmar. `POST
/access-blocks` → 201: estado aplicado e lista recarregada; 204 (a Gestora bloqueou a si mesma) → mesma saída da
    autodeclaração. 409 `ALREADY_BLOCKED`/`BLOCK_TARGET_INVALID` mantém o diálogo com a mensagem; `NOT_BLOCKED` recarrega.
  - O tipo gerado do `POST /access-blocks` só descreve o 201 (o gerador ignora o 204 sem corpo): `CaseApi.block` devolve
    `ReportCaseState | null`, com `null` quando o status é 204 (lido do `StrictHttpResponse`).
- **Rationale**: FR-014 a FR-017, BREP-06; a lista da Gestora mostra o motivo decifrado (só em memória da aba).
- **Alternatives considered**: lista de toda a equipe para bloquear (a API não oferece à Gestora; `GET /users` é do
  Administrador); voltar para a caixa sem aviso (a denúncia some sem explicação).

## R11. Notas internas

- **Decision**: `NotesPanel` (aba): aviso fixo no topo, "Notas internas não são vistas pelo denunciante." (texto, com
  borda `--canal-border`); lista (`ol`) em ordem de criação, cada nota com autor, data e hora (`staffDateTime`) e texto
  (`pre-wrap`, interpolado); "Carregar mais" pelo cursor (`limit=50`, `exhaustMap`, foco mantido, quantidade
  anunciada; 400 de cursor recusado recomeça do início, como na caixa). Com `reports.treat`, abaixo da lista: campo
  "Nova nota" (`textarea`, 5.000, contador, erros "Escreva a nota." / "Use no máximo 5.000 caracteres.") e
  "Registrar nota"; o 201 acrescenta a nota ao fim da lista já carregada (sem buscar de novo), limpa o campo e anuncia
  "Nota registrada.". As notas ficam em sinais do próprio painel (destruído com a rota).
- **Rationale**: FR-018 e BCASE-05.

## R12. Linha do tempo

- **Decision**: `HistoryPanel` (aba): `GET /history` (sem paginação) ao abrir e de novo depois de cada escrita aceita
  (a página incrementa um sinal `caseVersion`; o painel recarrega só se a aba dele estiver visível, e uma aba oculta
  marca a versão e recarrega quando volta a ficar visível, L3). Lista ordenada (`ol`), um item
  por evento, com o texto do evento (`historyLabel`), autor (`STAFF` → nome; `REPORTER` → "Denunciante"; `SYSTEM` →
  "Sistema") e data e hora. `STATUS_CHANGED`: "Status: {de} → {para}" (ou "Status: {para}" com `from` nulo), desfecho e
  justificativa quando houver; `ASSIGNED` "{pessoa} passou a ser responsável"; `UNASSIGNED` "{pessoa} deixou de ser
  responsável"; `ACCESS_BLOCKED` "{pessoa} foi bloqueada por conflito de interesse" (ou "declarou conflito de interesse"
  quando `self`); `ACCESS_UNBLOCKED` "Bloqueio de {pessoa} removido". Tipo desconhecido: "Evento registrado", com autor e
  data. Vazio: "Nenhum evento registrado.".
- **Rationale**: FR-019, BREP-03; o contrato nunca traz o motivo do bloqueio na linha do tempo.

## R13. Fila de triagem

- **Decision**: `TriagePage` substitui o placeholder de `/triagem` (rota e permissão já declaradas). Duas seções,
  "Recebidas" e "Em triagem", cada uma com a lista da caixa filtrada por status (`ReportsApi.list({ status })`), na
  ordem da API, com "Carregar mais" próprio. A tabela da caixa é extraída para um componente de apresentação,
  `ReportTable` (`features/reports/report-table.ts`), com uma coluna de ação opcional (`ng-template`), usado pela caixa e
  pela fila; a caixa continua com o mesmo DOM (os testes da 007 ficam verdes). Nas recebidas, cada linha tem "Iniciar
  triagem" (`aria-label` com o protocolo), que envia `{ to: 'IN_TRIAGE', from: 'RECEIVED' }` direto, sem diálogo
  (BCASE-01: "direto da fila"); 200 → a linha sai das recebidas, a lista "Em triagem" recarrega do início, anúncio
  "Triagem iniciada." e foco na próxima linha (ou no título da seção); 409 → mensagem de denúncia mudada e as duas
  listas recarregam; 404 → mesma recarga. Sem filtros na URL.
- **Rationale**: FR-008 e FR-009. A linha da caixa não traz `allowedTransitions`: o botão é a única ação que o backlog
  pede da fila, a rota já exige `reports.triage` e a API decide (recusa explicada). A ordem por prazo da API equivale à
  ordem de chegada para recebidas e em triagem (prazo de triagem gravado na entrada, D65); a divergência com "mais
  antigas primeiro" do backlog fica registrada.
- **Alternatives considered**: abrir o detalhe para iniciar a triagem (contra o critério do backlog); buscar o detalhe
  de cada linha para ter `allowedTransitions` (uma leitura auditada do relato por linha); reordenar no front (só a
  página carregada).

## R14. Saída da tela e memória

- **Decision**: notas, linha do tempo, bloqueios, analistas elegíveis e o texto dos diálogos ficam em sinais dos
  componentes da rota do detalhe (painéis e diálogos), destruídos com ela; a página fecha os próprios diálogos ao ser
  destruída (como a equipe, feature 005), para o texto digitado sumir também no encerramento da sessão. Nada vai para
  título, URL, armazenamento, console ou notificação (as notificações só têm textos fixos).
- **Rationale**: FR-021; padrão D35 e `ScreenState`.

## R15. Simulador

- **Decision**: `tools/mock-api/case.mjs`, ligado ao `reports.mjs` (mesmas denúncias da sessão de teste), com as 12
  rotas e o mesmo formato da API: tabela de transições própria do simulador (só em `tools/`, nunca nos apps) para
  calcular `allowedTransitions` por pessoa (Gestora: triagem e tratamento; Analista atribuída: tratamento; DPO: lista
  vazia), `unmet: ['ASSIGNEE']` em `IN_TRIAGE → UNDER_INVESTIGATION` sem responsável, `requires` de `INVALID` e
  `CONCLUDED`; códigos 400/409 do contrato; `from` diferente do atual → 409 `REPORT_CHANGED`; estado do caso em cada
  escrita; elegíveis = contas ativas com `ANALYST` sem bloqueio (`analista-com-denuncias` e uma conta nova
  `analista-2`); bloqueios com motivo (`SIMULADA`), autodeclaração 204, quem está bloqueado recebe 404 em tudo e some
  da caixa; notas com cursor `SIMULADA.<id>`; linha do tempo montada a partir das escritas (mais um evento inicial por
  denúncia). Cenários novos: `caseWrite: changed | unavailable` (força 409 `REPORT_CHANGED` ou 503 na próxima escrita),
  `notes: many` (120 notas) e `unmet: unknown` (acrescenta um código desconhecido a uma transição, para testar o texto
  genérico). O detalhe simulado passa a trazer `replyDueAt`, `retentionUntil` e `allowedTransitions` reais (hoje
  neutros, desde o commit do contrato). `tools/mock-api/case-contract.test.mjs` confere respostas e erros contra
  `openapi/admin.json`.
- **Rationale**: e2e determinístico de todos os estados e perfis; o teste de contrato impede o simulador de divergir.
- **Alternatives considered**: só a API real (não monta Analista atribuída, DPO, concorrência nem 503).

## R16. e2e contra a API real (sem entrada nova da Administradora)

- **Decision**: o fluxo entra no passo da caixa do teste da equipe (`e2e/backoffice-api/users.spec.ts`), com a Gestora
  já logada no segundo contexto (nenhuma entrada a mais de ninguém). Mudanças:
  1. No passo "nome e perfis", a pessoa ganha também o perfil de Analista (além de Auditor), para ser elegível como
     responsável; a asserção do cartão passa a esperar os três perfis.
  2. Depois de abrir o detalhe da denúncia enviada pelo portal: "Iniciar triagem" pelo próprio detalhe (no banco de dev
     há recebidas antigas de outras rodadas, e a nova ficaria no fim da fila; a fila é só conferida: a Gestora a abre e
     vê as duas listas, M2), prioridade
     "Alta", atribuir a si mesma, "Encaminhar para apuração", registrar uma nota, "Aguardar o denunciante" (prazo de
     resposta visível, prazo da equipe suspenso), "Retomar apuração", "Concluir" com desfecho e justificativa,
     conferir a linha do tempo (eventos e justificativa), "Arquivar". Justificativa e nota marcadas como sensíveis.
  3. Uma segunda denúncia enviada pela rota pública (sem login); a Gestora abre, declara conflito e confere a volta para
     a caixa sem a denúncia (e o 404 ao reabrir pelo endereço, com a mensagem da 007).
  4. Limpeza: o caso termina arquivado (sem denúncia aberta atribuída, regra R4 da feature 005 da API). Se o teste falhar
     no meio, o `finally` tenta retirar a atribuição pela sessão da Gestora antes da desativação, com
     `page.evaluate(fetch)` na página dela (mesma origem, com `Origin` e `Sec-Fetch-Site`, exigidos pela proteção por
     origem da API, AUTH-07; o `request` do Playwright não os envia, M1), para a pessoa não ficar ativa.
     Entradas por execução continuam: Administradora 7, Gestora 5 (registro em `docs/validacoes/tratativa.md`).
- **Rationale**: FR-024 e a regra do usuário (reaproveitar a Gestora, nenhuma entrada nova da Administradora).
- **Alternatives considered**: teste separado com outra entrada (estoura o limite de 10 por 15 minutos); manter a
  Gestora sem perfil de Analista (o caso pararia em "Em triagem", sem apuração nem conclusão no e2e real).

## R17. Design system

- **Decision**: três padrões novos em `docs/design-system/components/`, com README e preview: `CaseActions` (bloco da
  tratativa: `dl`, grupos de botões, ação indisponível com o motivo em texto), `CaseTimeline` (linha do tempo da equipe:
  `ol`, autor, data e hora exatas, justificativa em `pre-wrap`) e `InternalNotes` (aviso fixo, lista, campo com
  contador). Os diálogos seguem o `ConfirmDialog` (título-pergunta, botões com verbo) e o padrão de contador do README.
  Lista de componentes do README atualizada.
- **Rationale**: `AGENTS.md` ("mudança no visual atualiza o design system na mesma mudança").

## R18. Bundle

- **Decision**: tudo sob demanda: fila e detalhe já são `loadComponent`; os diálogos e painéis entram no chunk do
  detalhe (ou em chunks compartilhados com `MatTabs`, `MatRadio`, `MatDialog`); bundle inicial do backoffice sem
  crescimento. Medir e registrar em `docs/validacoes/bundle.md`.
- **Rationale**: princípio VII; o aviso do backoffice é 700 kB (hoje 392,28 kB).
