# Contrato do simulador: anexos do denunciante

Módulo `tools/mock-api/reporter-attachments.mjs`, chamado pelo `handleTracking` depois da guarda do denunciante (rotas
`/api/public/v1/me/`). Formato igual ao da API (`anexos-api.md` da feature 013 da API), conferido contra
`openapi/public.json` por `tools/mock-api/attachments-contract.test.mjs`. Nada recebido vai para log; nenhum erro ecoa
nome ou conteúdo.

## Rotas

| Rota                                             | Resposta                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------ |
| `POST /api/public/v1/me/attachments` (multipart) | 201 `PublicAttachment`; recusas abaixo                                   |
| `GET /api/public/v1/me/attachments`              | 200 `{ items }`: os do denunciante + 1 da equipe ligado à mensagem BASE3 |
| `GET /api/public/v1/me/attachments/:id/content`  | 200 `application/octet-stream` com os bytes; id desconhecido 404         |

- Ids: `SIMULADAANX` + 11 dígitos (sem o `SIMULADA_` da credencial, que os e2e vigiam na URL) (22 caracteres). Nomes `anexo-N.<ext>` (N por sessão, extensão do tipo detectado).
  Anexo da equipe: `SIMULADAANXTEAM0000001`, `orientacoes-SIMULADA.pdf`, `author: 'TEAM'`, `messageId` da BASE3.
- Tipo pelos bytes: `%PDF-` → PDF; `89 50 4E 47` → PNG; `FF D8 FF` → JPEG; UTF-8 válido sem byte nulo → texto.
- Ordem das recusas (como a API): cenário `busy` (503 `ATTACHMENTS_BUSY`, `Retry-After: 5`) → acima de 10 MiB (413
  `ATTACHMENT_TOO_LARGE`, `details.maxBytes: 10485760`) → corpo não multipart, sem `file`, parte extra ou `messageId`
  malformado (400 `ATTACHMENT_UPLOAD_INVALID`) → 0 byte (400 `ATTACHMENT_EMPTY`) → denúncia encerrada (409
  `REPORT_CLOSED`) → 5 do denunciante já guardados (409 `ATTACHMENT_LIMIT_REACHED`, `details.max: 5`) → `messageId` que
  não é de mensagem do denunciante (400 `ATTACHMENT_MESSAGE_INVALID`) → tipo (415 `ATTACHMENT_TYPE_NOT_ALLOWED`) →
  conteúdo com a assinatura EICAR (422 `ATTACHMENT_INFECTED`) → cenário `antivirus-down` (503 `ANTIVIRUS_UNAVAILABLE`).
- Cenário `attachments`: `ok` | `busy` | `antivirus-down` | `unavailable` (503 sem `code`) | `rate-limited` (429
  `TOO_MANY_ATTACHMENTS`, `Retry-After: 600`) | `slow` (5 s antes de responder).
- Estatísticas (`/__mock/stats`): `uploads` (envios recebidos), `uploadMessageIds` (o `messageId` de cada envio aceito,
  ou `null`) e `uploadHeaders` (nomes dos cabeçalhos do último envio, em minúsculas).
- Todas as respostas com `Cache-Control: no-store`.

## Envio da denúncia com identificação

- `POST /api/public/v1/reports` já valida `identity` como a API (nome obrigatório, 1 a 200, campos fechados).
- Cenário novo `submit: 'identity-unavailable'`: com `identity` no corpo válido, 503 com `code: 'IDENTITY_SERVICE_UNAVAILABLE'`
  e nada gravado; sem `identity`, segue o envio normal (prova que a pessoa pode enviar sem se identificar).
