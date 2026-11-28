# Contrato: rotas de acompanhamento no servidor simulado (`tools/mock-api/server.mjs`)

Extensão do simulador da feature 002 (`specs/002-report-submission-wizard/contracts/mock-api.md`). Usado só no e2e e
no desenvolvimento. Segue PUB-01, PUB-02, PUB-03, MSG-01 e MSG-02 do backlog da API (com o MSG-02 ajustado para só a
data) até esses endpoints existirem no contrato OpenAPI. Desde a integração (T037 e T038), abertura, guarda, andamento
e encerramento seguem o contrato real da API (feature 010, `openapi/public.json`), conferidos por
`tools/mock-api/tracking-contract.test.mjs`; só as mensagens continuam simuladas sem contrato. Isolamento por `x-mock-session`, cenários por
`POST /__mock/scenario` e contadores por `GET /__mock/stats`, como na 002.

## `POST /api/public/v1/tracking/sessions`

Corpo: `{ "protocol": string, "accessKey": string }` como digitados (`strictObject`; campo extra, ausente, vazio, só
espaços, protocolo acima de 40 ou chave acima de 80 caracteres → 400 com a lista `{ path, code, message }`, sem
valores). Protocolo e chave são normalizados como na API (maiúsculas, sem espaços e hífens).

| Cenário (`access`)       | Resposta                                                                                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ok` (padrão)            | 200 `{ "token": "SIMULADA_<34 caracteres base64url aleatórios>", "expiresAt": "<agora + 15 min, ISO>" }` se o protocolo for `DV-SIMUL-ADO00` e a chave começar com `SIMULADA`; senão 401 `INVALID_CREDENTIALS` |
| `invalid`                | 401 `ApiError` com `code: INVALID_CREDENTIALS`                                                                                                                                                                 |
| `rate-limited`           | 429 `ApiError` com `code: TOO_MANY_ATTEMPTS` e `Retry-After: 840`                                                                                                                                              |
| `rate-limited-no-header` | 429 `TOO_MANY_ATTEMPTS` sem `Retry-After`                                                                                                                                                                      |
| `unavailable`            | 503 `ApiError` sem `code`                                                                                                                                                                                      |
| `error`                  | 500 `ApiError`                                                                                                                                                                                                 |
| `slow`                   | Resposta do `ok` depois de 2 s                                                                                                                                                                                 |

Conta as aberturas (`stats.sessions`) para o teste de clique duplo.

## Guard simulado de `/api/public/v1/me/*`

Sem `Authorization: Bearer <credencial>`, com credencial de outra sessão de teste, expirada (pelo `expiresAt` emitido)
ou encerrada → 401 `ApiError` com `code: REPORTER_UNAUTHORIZED`. O cenário `me: "unauthorized"` força 401 em qualquer
rota `/me/*`; `me: "unavailable"` responde 503 sem `code`.

## `DELETE /api/public/v1/tracking/sessions/current`

Guarda do denunciante. 204 sem corpo e a credencial usada passa a receber 401 (as outras da mesma sessão continuam).
Cenário `close: "error"` → 503 sem `code`. Conta as chamadas (`stats.closes`).

## `GET /api/public/v1/me/report`

| Cenário (`report`)        | Resposta 200                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| `received` (padrão)       | `status: RECEIVED`, `canReply: true`, linha do tempo com 1 item                                        |
| (todos)                   | linha do tempo cronológica, sem status repetido em sequência, terminando no status atual               |
| `in-review`               | `status: IN_REVIEW`, `canReply: true`                                                                  |
| `awaiting`                | `status: AWAITING_REPORTER`, `replyDeadline` daqui a 5 dias, `canReply: true`                          |
| `awaiting-overdue`        | `status: AWAITING_REPORTER`, `replyDeadline` ontem, `canReply: true`                                   |
| `concluded-substantiated` | `status: CONCLUDED`, `outcome: SUBSTANTIATED`, `canReply: false` (idem `-partial`, `-unsubstantiated`) |
| `closed`                  | `status: CLOSED`, `canReply: false`                                                                    |
| `error`                   | 500 `ApiError`                                                                                         |

Formato: `{ status, outcome, replyDeadline, category: { code, name }, receivedOn, timeline: [{ on, status }], canReply }`.
Categoria com nome contendo `SIMULADA` (sentinela). Nenhum campo com o relato original.

## `GET /api/public/v1/me/messages`

200 `{ "items": [{ "id", "author": "REPORTER" | "TEAM", "body", "sentOn": "AAAA-MM-DD" }] }`, em ordem cronológica.
Cenários `messages`: `some` (padrão, 2 da equipe e 1 do denunciante), `empty`, `error` e `missing` (404, como a API
real enquanto MSG-01 não existe). Depois de
`POST /__mock/new-team-message`, a próxima leitura traz uma mensagem nova da equipe (para testar "Atualizar"). Nenhum
campo com nome de pessoa.

## `POST /api/public/v1/me/messages`

Corpo: `{ "body": string }` com 1 a 5.000 caracteres (`strictObject`).

| Cenário (`send`) | Resposta                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| `ok` (padrão)    | 201 com a mensagem criada (`author: REPORTER`); se o relatório estava `awaiting`, passa a `in-review` |
| `closed`         | 409 `ApiError` e o relatório da sessão passa a `closed`                                               |
| `invalid`        | 400 `ApiError` sem repetir o texto                                                                    |
| `error`          | 500 `ApiError`                                                                                        |
| `slow`           | `ok` depois de 2 s                                                                                    |

Conta os envios (`stats.messages`). Nunca registra o corpo em log.
