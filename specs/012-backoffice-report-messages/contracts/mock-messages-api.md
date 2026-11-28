# Contrato: rotas novas no simulador

Mesmo formato da API (`openapi/admin.json`), conferido por `tools/mock-api/staff-messages-contract.test.mjs`. Só para e2e
e `npm run dev:mock-api`. Textos simulados levam a sentinela `SIMULADA`; nenhum texto vai para log.

| Rota                                    | Habilidade                                      | Respostas                                                                                                                 |
| --------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `GET /reports/:id/messages?after&limit` | `reports.read` (escopo da denúncia)             | 200 página (cursor `SIMULADA.<id>`, limite 1–100, padrão 20); 400; 403; 404; 410                                          |
| `POST /reports/:id/messages`            | `reports.treat` (Gestora ou Analista atribuída) | 201 `StaffMessage` (`read: false`); 400 sem eco; 403 (DPO); 404; 409 `REPORT_CLOSED`; 410; 503 (`caseWrite: unavailable`) |
| `GET /reports/:id/blockable-users`      | `reports.triage`                                | 200 `{ items: [{ id, name, roles }] }`: ativas com Analista, Gestora ou DPO, sem bloqueio ativo, por nome; 403; 404; 410  |
| `GET /report-categories`                | `reports.list`                                  | 200 as quatro categorias das denúncias simuladas (uma desativada); 403; 500 (`reportCategories: error`)                   |

## Regras

- Ler a conversa com quem trata (Gestora ou Analista atribuída) marca como lidas as mensagens do denunciante da página;
  o DPO não marca. A resposta mostra o estado depois da marcação.
- Conversa semeada (denúncias não recebidas): uma mensagem do denunciante; nas denúncias em apuração de número par e nas
  que aguardam o denunciante, também uma da equipe posterior à entrada em apuração (lida pelo denunciante).
- `UNDER_INVESTIGATION → AWAITING_REPORTER`: `unmet: ['REPORTER_MESSAGE']` sem mensagem da equipe depois da última
  entrada em apuração; pedida assim, 400 `REPORTER_MESSAGE_REQUIRED` (depois de `ASSIGNEE_REQUIRED`). Toda entrada em
  `UNDER_INVESTIGATION` grava o instante.
- Denúncia expurgada (`n = 9`): 410 nas três rotas da denúncia.

## Cenários (`x-mock-session`, sem mudança no `server.mjs`)

| Cenário                   | Efeito                                                 |
| ------------------------- | ------------------------------------------------------ |
| `staffMessages: many`     | a denúncia 2 começa com 130 mensagens                  |
| `staffMessages: error`    | a leitura da conversa responde 500                     |
| `reportCategories: error` | a lista de categorias responde 500                     |
| `caseWrite: unavailable`  | (já existe) vale também para o envio de mensagem (503) |
