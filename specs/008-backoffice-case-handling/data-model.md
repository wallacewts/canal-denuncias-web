# Data Model: Tratativa do caso no backoffice

Todos os tipos são derivados do cliente gerado de `openapi/admin.json` (research R1), em
`projects/backoffice/src/app/features/reports/case.types.ts` (e `reports.types.ts`, que já existe). Nada aqui é
guardado no navegador.

## ReportCaseState (estado do caso)

`ApiBody<typeof caseAdminControllerTransition>`. Resposta de transição, atribuição, retirada, prioridade, bloqueio de
outra pessoa (201) e desbloqueio. Os mesmos campos existem no `ReportDetail` (teste de tipo).

| Campo                | Tipo                     | Uso na tela                                                                 |
| -------------------- | ------------------------ | --------------------------------------------------------------------------- |
| `id`                 | uuid                     | conferido contra o detalhe aberto antes de aplicar                          |
| `status`             | `ReportStatus`           | `StatusChip`; `from` do próximo pedido de transição                         |
| `outcome`            | `Outcome` \| `null`      | "Desfecho", quando houver                                                   |
| `priority`           | `Priority` \| `null`     | "Prioridade" e valor inicial do `select`                                    |
| `assignedTo`         | `{ id, name }` \| `null` | "Responsável"; aviso do bloqueio da responsável                             |
| `dueAt`              | ISO \| `null`            | "Prazo" (`ReportDue` da 007: data, "Vencida", suspenso, sem prazo)          |
| `replyDueAt`         | ISO \| `null`            | "Prazo de resposta do denunciante", só quando presente                      |
| `overdue`            | boolean                  | "Vencida"                                                                   |
| `closedAt`           | ISO \| `null`            | "Encerrada em"; presente = encerrada (esconde responsável e prioridade, R7) |
| `retentionUntil`     | ISO \| `null`            | "Expurgo previsto em", só quando presente                                   |
| `allowedTransitions` | `CaseTransition[]`       | botões de status (R3)                                                       |

## CaseTransition

`ReportCaseState['allowedTransitions'][number]`.

| Campo      | Tipo                                   | Uso                                                                             |
| ---------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| `to`       | `ReportStatus`                         | rótulo da ação (`transitionLabel(to, from)`) e corpo do pedido                  |
| `requires` | `('JUSTIFICATION' \| 'OUTCOME')[]`     | campos do `TransitionDialog`                                                    |
| `unmet`    | `UnmetCondition[]` (hoje `'ASSIGNEE'`) | não vazio → botão desabilitado + texto (`unmetLabel`, genérico se desconhecido) |

## TransitionBody (pedido)

`CaseAdminControllerTransition$Params['body']`: `{ to, from, outcome?, justification? }`. `from` sempre presente (status
mostrado). `outcome` só com `requires` contendo `OUTCOME`; `justification` só com `JUSTIFICATION` (texto aparado não
vazio, até 2.000).

## AssignableUser

`ApiBody<typeof caseAdminControllerAssignable>['items'][number]`: `{ id, name }`. Lista do `AssigneeDialog` e do
`BlockDialog` (só Analistas; a responsável atual já vem na lista quando é elegível).

## AccessBlock

`ApiBody<typeof caseAdminControllerListBlocks>['items'][number]`:

| Campo       | Tipo            | Exibição                                               |
| ----------- | --------------- | ------------------------------------------------------ |
| `user`      | `{ id, name }`  | nome; `id` vai em `DELETE /access-blocks/:userId`      |
| `createdBy` | `{ id, name }`  | "Bloqueado por {nome}" (ou "Autodeclarado" com `self`) |
| `createdAt` | ISO             | `staffDateTime`                                        |
| `self`      | boolean         | "Autodeclarado"                                        |
| `reason`    | texto \| `null` | `pre-wrap`; nulo → "Sem motivo informado"              |

## InternalNote e NotesPage

`ApiBody<typeof caseNotesControllerList>`: `{ items: InternalNote[]; nextCursor: string | null }`;
`InternalNote = { id, author: { id, name }, createdAt, body }`. `limit=50`; cursor só em memória do painel. O 201 do
`POST` devolve uma `InternalNote`, acrescentada ao fim da lista.

## HistoryEvent

`ApiBody<typeof caseNotesControllerHistory>['items'][number]`, união por `type`:

| `type`             | Campos próprios                                    | Texto (R12)                                                 |
| ------------------ | -------------------------------------------------- | ----------------------------------------------------------- |
| `STATUS_CHANGED`   | `from` \| `null`, `to`, `outcome`, `justification` | "Status: {de} → {para}", desfecho, justificativa            |
| `ASSIGNED`         | `user`                                             | "{nome} passou a ser responsável"                           |
| `UNASSIGNED`       | `user`                                             | "{nome} deixou de ser responsável"                          |
| `ACCESS_BLOCKED`   | `user`, `self`                                     | "{nome} foi bloqueada por conflito…" / "declarou conflito…" |
| `ACCESS_UNBLOCKED` | `user`                                             | "Bloqueio de {nome} removido"                               |
| (outro)            | —                                                  | "Evento registrado"                                         |

Todos têm `at` (ISO, `staffDateTime`) e `actor`: `{ type: 'STAFF', user }` → nome; `REPORTER` → "Denunciante";
`SYSTEM` → "Sistema".

## Estados de tela

- **Detalhe** (`ReportDetailState`, escopo da rota, já existe): `loading` → `ready` \| `not-found` \| `shredded` \|
  `error`. Novo: `applyCaseState` atualiza o detalhe em `ready`; 404/410 depois de uma escrita → `not-found`/`shredded`
  e `clear()`; autodeclaração aceita → `clear()` e navegação para a caixa. Sinal `caseVersion` incrementado a cada
  escrita aceita (a linha do tempo recarrega se já foi aberta).
- **Painéis** (sinais do componente, destruídos com a rota): `idle` (aba nunca aberta) → `loading` → `ready` \| `error`
  (com "Tentar de novo"); notas com "Carregar mais".
- **Diálogos**: `editing` → `sending` (envio único) → fecha com resultado (`ReportCaseState`, `changed`, `gone`, `self`)
  \| volta a `editing` com mensagem (400 de requisito, 409 da atribuição ou do bloqueio, 503/5xx).
- **Fila** (sinais da página): cada seção `loading` → `ready` (itens, cursor) \| `error`; "Iniciar triagem" por linha
  com `sending` por id.
