# Contrato do simulador: trilha de auditoria (`tools/mock-api/audit.mjs`)

Só para e2e e desenvolvimento. Formato igual ao da API (`openapi/admin.json` depois da Q1; código em
`audit-query.service.ts` e `audit-verifier.service.ts`).

## Conta

- `auditora.SIMULADA@canal.test` (`STAFF.auditora`): perfil `AUDITOR`, `abilities` de `abilitiesFor(['AUDITOR'])`
  (`audit.read`, `dashboard.read`). Senha e código padrão do simulador.

## `GET /api/admin/v1/audit-logs`

- Sem sessão: 401. Sem `audit.read`: 403 com `code: ACCESS_DENIED`, como em `reports.mjs`.
- 120 registros fixos, ids de 1 a 120, devolvidos em ordem decrescente de id, `occurredAt` decrescente a partir de
  2026-11-27T12:00:00Z. Cobrem os três tipos de ator, os três resultados e várias ações e recursos; registros de
  denunciante têm `actorUserId`, `ip` e `userAgent` `null`, exceto o id 7 (denunciante com `ip: '203.0.113.77'` e
  `userAgent: 'SIMULADA-UA'`, para provar que a tela não mostra). Registros de equipe têm `ip` e `userAgent`
  simulados. `metadata` nos formatos reais: `{ from, to }`, `{ roles: [...] }`, `{ filters: { status }, count }`,
  `null`.
- Filtros iguais aos da API (`actorUserId`, `action`, `resourceType`, `resourceId`, `from`, `to`), `limit` 1–100
  (padrão 50), `after` = cursor opaco (base64url do último id, com `SIMULADA`). Filtro ou cursor inválido, parâmetro
  desconhecido ou `from > to`: 400 sem `code` (como o `badRequest` de `reports.mjs`).
- Cenário `audit`: `default`, `empty` (lista vazia), `error` (500).

## `POST /api/admin/v1/audit-logs/verification`

- Mesma proteção. Cenário `verification`: `ok` (padrão; `{ ok: true, checked: 120, firstBrokenId: null,
anchoredAt: null }`), `broken` (`{ ok: false, checked: 41, firstBrokenId: '42', anchoredAt: null }`), `anchored`
  (`{ ok: true, checked: 80, firstBrokenId: null, anchoredAt: '41' }`), `error` (500), `slow` (responde `ok` depois
  de 1,5 s, para o e2e ver o progresso).

## Testes

- `tools/mock-api/audit.test.mjs`: filtros, paginação, 400, 403, cenários.
- `tools/mock-api/audit-contract.test.mjs`: respostas 200 contra os schemas de `openapi/admin.json`.
