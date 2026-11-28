# Contrato do simulador: parâmetros, categorias, sessões e 429

Rotas novas em `tools/mock-api` (nunca importado pelos apps), no formato de `openapi/admin.json`, conferidas por
`tools/mock-api/settings-contract.test.mjs`. Estado separado por `x-mock-session`, como os outros módulos.

## Parâmetros (`settings.mjs`)

- Estado inicial: as 7 chaves com os padrões do seed da API (`SeedCatalog`): `sla.triageHours` 72,
  `sla.investigationDays` 30, `reporter.replyDeadlineDays` 30, `identityReveal.windowMinutes` 30,
  `retention.invalidDays` 180, `retention.unsubstantiatedDays` 365, `retention.substantiatedDays` 1825; limites do
  `settings-catalog.ts`.
- `GET /api/admin/v1/settings`: 403 `ACCESS_DENIED` sem `settings.sla` nem `retention.manage`; `editable` pela
  habilidade da chave.
- `PUT /api/admin/v1/settings/:key` `{ value }`: 404 chave fora do catálogo; 403 sem a habilidade da chave; 400 valor
  não inteiro ou fora do limite; mesmo valor → 200 sem mudar `updatedAt`; senão grava e devolve o `Setting`.
- Cenário `settings: 'error'` → 500 na lista.

## Categorias (`settings.mjs`)

- Estado inicial: as categorias da lista pública atual do simulador (mesmos códigos `SIMULADA_*`), com `id` uuid,
  `active: true` e `sortOrder` 10, 20, 30…, mais uma inativa.
- `GET /categories` (todas, por `sortOrder` e código), `POST /categories` (validação do contrato; 409
  `CATEGORY_CODE_TAKEN`; 201), `PATCH /categories/:id` (400 com `code` ou corpo vazio; 404; 200). Sem
  `categories.manage`: 403.
- `GET /api/public/v1/categories` passa a ler as ativas do mesmo estado (`code`, `name`, `description`).

## Sessões próprias (`auth.mjs`)

- `GET /api/admin/v1/me/sessions`: sessões vivas da conta, mais recente primeiro; `id` = 32 hex derivado do sid
  (hash), `ip` `"203.0.113.10"` (IP de documentação), `userAgent` do cabeçalho da requisição que abriu a sessão,
  `current`.
- `DELETE /api/admin/v1/me/sessions/:id`: 400 id fora do formato; 404 inexistente ou de outra conta; 204 encerra (sem
  apagar cookie, como a API).
- Cenário `sessions: 'error'` → 500 na lista.

## 429 da entrada

- `signIn: 'rate-limited'` e `challenge: 'rate-limited'` passam a enviar `Retry-After` (padrão 840 s).
- `rateLimitRetryAfter: number | 'none'` muda a espera ou tira o cabeçalho.
