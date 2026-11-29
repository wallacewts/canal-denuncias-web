# Contrato do simulador: anexos e identidade (feature 015 do front)

Módulos `tools/mock-api/staff-attachments.mjs` e `tools/mock-api/identity.mjs`, chamados no começo de `handleCase`
(`case.mjs`). Formato e códigos do `openapi/admin.json` (conferidos por `attachments-identity-contract.test.mjs`).
Respostas com `Cache-Control: no-store`; erros no formato `ApiError` com `code`, sem eco do enviado.

## Anexos

| Rota                                         | Habilidade      | Notas                                                         |
| -------------------------------------------- | --------------- | ------------------------------------------------------------- |
| `GET /api/admin/v1/reports/:id/attachments`  | `reports.read`  | escopo do `inScope` (404), 410 na expurgada (9)               |
| `GET .../attachments/:attachmentId/content`  | `reports.read`  | `octet-stream`, `Content-Disposition`; 404 sem `code`; 400 id |
| `POST /api/admin/v1/reports/:id/attachments` | `reports.treat` | multipart `file` (+ `messageId` UUID de mensagem da equipe)   |

Semeados: denúncia 1 (PDF do denunciante com mensagem e PNG da Gestora), 2 (texto do denunciante), 3 (JPEG). Nomes
com `SIMULADA`. Envio: tipo pelo conteúdo; vazio 400 `ATTACHMENT_EMPTY`; > 10 MiB 413 `{ maxBytes }`; encerrada 409
`REPORT_CLOSED`; 50 da equipe 409 `{ max: 50 }`; não multipart ou sem `file` 400 `ATTACHMENT_UPLOAD_INVALID`.

Cenários: `attachments: empty | error` (lista vazia | 500); `attachmentUpload: infected (422) | type (415) |
too-large (413) | limit (409) | empty (400) | closed (409) | antivirus-down (503 ANTIVIRUS_UNAVAILABLE) | busy (503
ATTACHMENTS_BUSY + Retry-After) | unavailable (503 sem code)`; `attachmentDownload: missing (404)`.

## Identidade

| Rota                                                            | Habilidade         |
| --------------------------------------------------------------- | ------------------ |
| `POST /api/admin/v1/reports/:id/identity-reveal-requests`       | `identity.request` |
| `GET /api/admin/v1/reports/:id/identity-reveal-requests`        | `identity.request` |
| `GET /api/admin/v1/identity-reveal-requests?status&limit&after` | `identity.approve` |
| `POST /api/admin/v1/identity-reveal-requests/:id/approval`      | `identity.approve` |
| `POST /api/admin/v1/identity-reveal-requests/:id/rejection`     | `identity.approve` |
| `GET /api/admin/v1/identity-reveal-requests/:id/identity`       | `identity.request` |

- Denúncias com identificação: 3, 6, 10. Semeados: 6 — pendente de "Analista Ocupada SIMULADA"; 10 — aprovado da
  Gestora com janela em vigor (30 min) e um rejeitado antigo.
- Regras: justificativa 50–2.000 (400); sem identificação 409 `REPORT_WITHOUT_IDENTITY`; pendente 409
  `REVEAL_REQUEST_PENDING`; quatro olhos 403 `ACCESS_DENIED`; já decidido 409 `REVEAL_ALREADY_DECIDED`; identidade só de
  quem pediu (404), não aprovado 403 `REVEAL_NOT_APPROVED`, fora da janela 403 `REVEAL_EXPIRED` (status vira
  `EXPIRED`); status efetivo pelo relógio simulado; `Date` do relógio simulado em toda resposta.
- Cenários: `revealQueue: many (45 pedidos) | error (500)`; `revealWindowSeconds: n` (janela de n segundos nas
  aprovações e no pedido semeado da denúncia 10); `identityService: unavailable` (503 `IDENTITY_SERVICE_UNAVAILABLE`).
- Identidade simulada: "Pessoa Identificada SIMULADA", cargo "Cargo SIMULADO", contato "contato.SIMULADA@exemplo.test".
