# Contrato: denúncias no simulador (`tools/mock-api/reports.mjs`)

Repete `GET /api/admin/v1/reports` e `GET /api/admin/v1/reports/:id` do contrato da API (feature 009), com a sessão do
`auth.mjs`. Tudo leva a sentinela `SIMULADA`; nenhum corpo ou relato vai para log. Conferido contra
`openapi/admin.json` por `tools/mock-api/reports-contract.test.mjs`.

## Dados

~60 denúncias geradas de forma determinística (`DV-` + sentinela no protocolo, como o envio), com: vencidas, no prazo,
aguardando o denunciante (`dueAt: null`), encerradas (`CONCLUDED`, `INVALID`, `ARCHIVED`, `dueAt: null`), sem
prioridade, sem responsável, uma expurgada (410 no detalhe), uma com `hasIdentity: true`, uma com relato no tamanho
máximo (10.000 caracteres e 20 envolvidos), uma com marcação no texto (`<b>`), uma de categoria desativada (o nome
continua vindo) e uma com textos opcionais vazios. Duas atribuídas à `gestora` e três à
`analista-com-denuncias`.

## Contas novas

| Conta                         | Perfil             | Permissões                             |
| ----------------------------- | ------------------ | -------------------------------------- |
| `gestora.SIMULADA@canal.test` | COMPLIANCE_MANAGER | `abilitiesFor(['COMPLIANCE_MANAGER'])` |
| `dpo.SIMULADA@canal.test`     | DPO                | `abilitiesFor(['DPO'])`                |

## Regras

- Sem sessão verificada: 401. Sem `reports.list`/`reports.read`: 403 `ACCESS_DENIED`.
- Escopo: Gestor e DPO todas; Analista só as atribuídas a ele. Detalhe fora do escopo ou inexistente: 404 igual.
- Filtros `status`, `priority`, `assignedTo` (`me` ou uuid), `overdue`, `categoryId`; valor inválido: 400 sem eco.
- Ordem: `dueAt` crescente com nulos no fim, desempate por `id`; `limit` 1–100 (padrão 20); cursor `SIMULADA.<id>`;
  cursor desconhecido: 400.
- Cenários (`POST /__mock/scenario`): `reports: default | empty | error` (500) e
  `reportDetail: ok | error | unavailable` (500 e 503).
