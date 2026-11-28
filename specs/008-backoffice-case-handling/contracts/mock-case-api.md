# Contrato: gestão do caso no simulador (`tools/mock-api/case.mjs`)

Mesmo formato da API (feature 011, `openapi/admin.json`); conferido por `tools/mock-api/case-contract.test.mjs`. Só
para e2e e `npm run dev:mock-api`; os apps nunca importam `tools/`. Textos de motivo, nota e justificativa simulados
levam a sentinela `SIMULADA`.

## Rotas

| Rota                                        | Habilidade       | Respostas simuladas                                                                                     |
| ------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------- |
| `POST /reports/:id/transitions`             | `reports.treat`  | 200 estado; 400 com os 4 códigos e validação; 403; 404; 409 `INVALID_TRANSITION`/`REPORT_CHANGED`; 410  |
| `PUT /reports/:id/assignee`                 | `reports.triage` | 200 estado; 400; 403; 404; 409 `REPORT_CLOSED`/`ASSIGNEE_NOT_ELIGIBLE`/`ASSIGNEE_BLOCKED`               |
| `DELETE /reports/:id/assignee`              | `reports.triage` | 200 estado; 403; 404; 409 `REPORT_CLOSED`                                                               |
| `GET /reports/:id/assignable-users`         | `reports.triage` | 200 `{ items }` (Analistas ativas sem bloqueio, por nome)                                               |
| `PUT /reports/:id/priority`                 | `reports.triage` | 200 estado; 400; 403; 404; 409 `REPORT_CLOSED`                                                          |
| `GET /reports/:id/access-blocks`            | `reports.triage` | 200 `{ items }` com motivo; 403; 404; 410                                                               |
| `POST /reports/:id/access-blocks`           | `reports.triage` | 201 estado; 204 (bloqueou a si mesma); 400; 403; 404; 409 `BLOCK_TARGET_INVALID`/`ALREADY_BLOCKED`; 410 |
| `DELETE /reports/:id/access-blocks/:userId` | `reports.triage` | 200 estado; 403; 404; 409 `NOT_BLOCKED`                                                                 |
| `POST /reports/:id/access-blocks/me`        | `reports.read`   | 204; 400; 404; 410                                                                                      |
| `POST /reports/:id/notes`                   | `reports.treat`  | 201 nota; 400; 403 (DPO); 404; 410                                                                      |
| `GET /reports/:id/notes?after&limit`        | `reports.read`   | 200 página com cursor `SIMULADA.<id>`; 400 cursor/limite; 404; 410                                      |
| `GET /reports/:id/history`                  | `reports.read`   | 200 `{ items }` em ordem; 404; 410                                                                      |

## Regras do simulador

- Tabela de transições do simulador (cópia da tabela da API, só em `tools/`): Gestora (`reports.triage` +
  `reports.treat`) recebe todas as da tabela a partir do status; Analista atribuída, só as de tratamento; DPO, lista
  vazia. `IN_TRIAGE → UNDER_INVESTIGATION` sem responsável: `unmet: ['ASSIGNEE']` e 400 `ASSIGNEE_REQUIRED` se pedida.
  `INVALID` exige justificativa; `CONCLUDED`, desfecho e justificativa.
- `from` diferente do status atual → 409 `REPORT_CHANGED`. Par fora da tabela → 409 `INVALID_TRANSITION`.
- Transição grava `dueAt`/`replyDueAt`/`overdue` simulados (`AWAITING_REPORTER`: `dueAt` nulo, `replyDueAt` em 10
  dias), `closedAt` e `retentionUntil` ao encerrar (mantidos ao arquivar), `outcome` só em `CONCLUDED`, e um evento
  `STATUS_CHANGED` na linha do tempo.
- Atribuição: só contas ativas com `ANALYST` e sem bloqueio na denúncia; troca gera `UNASSIGNED` + `ASSIGNED`.
- Bloqueio: um ativo por pessoa; bloquear a responsável desfaz a atribuição (`UNASSIGNED` antes de `ACCESS_BLOCKED`);
  pessoa bloqueada recebe 404 em todas as rotas da denúncia e não a vê na caixa; desbloqueio gera `ACCESS_UNBLOCKED`.
- Linha do tempo inicial de cada denúncia: `STATUS_CHANGED` com `from: null`, `to: RECEIVED`, ator `REPORTER`, mais os
  eventos coerentes com o status e a atribuição da denúncia simulada.
- Denúncia expurgada (`n = 9`): 410 nas rotas que cifram ou decifram; `REPORT_CLOSED`/`INVALID_TRANSITION` nas outras.

## Cenários (`x-mock-session`)

| Cenário                  | Efeito                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------- |
| `caseWrite: changed`     | a próxima escrita do caso responde 409 `REPORT_CHANGED` (e muda o status, como outra pessoa) |
| `caseWrite: unavailable` | a próxima escrita do caso responde 503 sem `code`                                            |
| `notes: many`            | a denúncia 1 começa com 120 notas                                                            |
| `unmet: unknown`         | a primeira transição com `unmet` ganha também o código `SIMULADA_DESCONHECIDA`               |

`e2e/support/mock-api.ts` ganha esses cenários e a segunda Analista em `STAFF`.
