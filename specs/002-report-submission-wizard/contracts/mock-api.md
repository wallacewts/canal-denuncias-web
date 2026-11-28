# Contrato: servidor simulado da API (`tools/mock-api/server.mjs`)

Usado só no e2e e no desenvolvimento local (research.md R1). Nunca importado pelos apps. Segue CAT-01 e REP-02 do
contrato da API (`openapi/public.json`); `tools/mock-api/contract.test.mjs` confere as respostas e os corpos aceitos
contra os schemas (T049). Única divergência proposital: protocolo e chave são sentinelas fora do alfabeto do padrão.

## Rotas simuladas

### `GET /api/public/v1/categories`

| Cenário (`categories`) | Resposta                                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `ok` (padrão)          | 200, `[{ "code": "SIMULADA_VAZAMENTO", "name": "Vazamento de dados", "description": "…" }, …]` (3 itens, na ordem de `sort_order`) |
| `empty`                | 200, `[]`                                                                                                                          |
| `error`                | 500, corpo no formato `ApiError` da API, com `requestId`                                                                           |

### `POST /api/public/v1/reports`

| Cenário (`submit`) | Resposta                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| `ok` (padrão)      | 201, `{ "protocol": "DV-SIMUL-ADO00", "accessKey": "SIMULADA-…", "receivedOn": "AAAA-MM-DD" }` |
| `invalid`          | 400, `ApiError` com código de validação e caminho do campo, **sem** repetir o valor enviado    |
| `error`            | 500, `ApiError`                                                                                |
| `conflict`         | 409, `ApiError` com `code: "PROTOCOL_UNAVAILABLE"`                                             |
| `too-large`        | 413, `ApiError`                                                                                |
| `slow`             | 201 depois de 2 s (para testar o botão desabilitado e o clique duplo)                          |

- O simulador valida o corpo com as regras de REP-02 (campos permitidos, limites) e responde 400 se o front mandar
  algo fora do contrato (nome e função de envolvido de 1 a 200 caracteres, PNEW-09). Assim o e2e pega divergência
  entre o front e a API.
- Conta os envios recebidos por cenário (`GET /__mock/stats`), para o teste do clique duplo provar que houve só um.
- Nunca registra o corpo recebido em log.

## Controle

- Cenário e contador ficam separados por sessão de teste, pelo cabeçalho `x-mock-session` (o proxy `/api` do portal o
  repassa). Os testes em paralelo (Chromium e Firefox) não interferem uns nos outros; sem o cabeçalho, vale a sessão
  `default` (desenvolvimento local). O e2e usa `e2e/support/mock-api.ts`.

- `POST /__mock/scenario` com `{ "categories": "...", "submit": "..." }`: troca o cenário. `POST /__mock/reset`: volta
  ao padrão e zera os contadores.
- As rotas `/fixture/*` e o eco de qualquer outra rota continuam como no servidor de eco da feature 001.

## Sentinelas (prova de que nada simulado está no build)

`SIMULADA`, `DV-SIMUL` e `__mock` aparecem só no simulador. O `scripts/check-build-output.mjs` reprova o build se
encontrar qualquer um deles, ou `mock-api`, em `dist/`.
