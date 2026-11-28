# Data Model: Trilha de auditoria no backoffice

Nada é guardado no navegador. Tudo vive em sinais dos componentes da rota `/auditoria` e some ao sair.

## Tipos derivados do cliente gerado (`features/audit/audit.types.ts`)

| Tipo                 | Origem                                         | Uso                                            |
| -------------------- | ---------------------------------------------- | ---------------------------------------------- |
| `AuditPage`          | `ApiBody<typeof auditControllerList>`          | página: `items`, `nextCursor`                  |
| `AuditRecord`        | `AuditPage['items'][number]`                   | linha da tabela                                |
| `AuditListParams`    | `AuditControllerList$Params`                   | chamada da lista                               |
| `AuditAction`        | `NonNullable<AuditListParams['action']>`       | rótulos e select (catálogo fechado)            |
| `AuditResourceType`  | `NonNullable<AuditListParams['resourceType']>` | rótulos e select                               |
| `ActorType`          | `AuditRecord['actorType']`                     | `STAFF`, `REPORTER`, `SYSTEM`                  |
| `AuditResult`        | `AuditRecord['result']`                        | `SUCCESS`, `DENIED`, `FAILURE`                 |
| `VerificationResult` | `ApiBody<typeof auditControllerVerify>`        | `ok`, `checked`, `firstBrokenId`, `anchoredAt` |

Formato esperado do registro (código da API, `AuditLogView`): `id` (texto numérico), `occurredAt` (ISO), `actorType`,
`actorUserId` (UUID ou `null`), `action`, `resourceType`, `resourceId` (ou `null`), `result`, `ip` (ou `null`),
`userAgent` (ou `null`), `metadata` (objeto ou `null`).

## Tipos de tela (escritos no front, não são respostas da API)

### `AuditFilters`

| Campo          | Tipo                        | Regra                                      |
| -------------- | --------------------------- | ------------------------------------------ |
| `actorUserId`  | `string \| null`            | UUID (regex do contrato)                   |
| `action`       | `AuditAction \| null`       | uma das chaves de `ACTION_LABELS`          |
| `resourceType` | `AuditResourceType \| null` | uma das chaves de `RESOURCE_TYPE_LABELS`   |
| `resourceId`   | `string \| null`            | `^[A-Za-z0-9_.:-]{1,64}$`                  |
| `from`         | `string \| null`            | `AAAA-MM-DD` válido                        |
| `to`           | `string \| null`            | `AAAA-MM-DD` válido, não anterior a `from` |

Na URL: os mesmos nomes. Na chamada (`toListParams`): `from` → início do dia local em ISO, `to` → fim do dia local
(23:59:59.999) em ISO, `limit: 50`, `after` quando houver cursor.

### `MetadataEntry`

`{ key: string; label: string; text: string | null; children: readonly MetadataEntry[] }`, gerado por
`metadataEntries(metadata: unknown)`: folha com `text`, objeto aninhado com `children`.

### Estado da tela (`AuditTrailPage`)

- `filters: AuditFilters` (da query string)
- `items: readonly AuditRecord[]`, `nextCursor: string | null`
- `state: 'loading' | 'ready' | 'error' | 'invalid'` (`invalid` = 400 na primeira página)
- `loadingMore`, `moreFailed: boolean`
- `expanded: ReadonlySet<string>` (ids com detalhes abertos; limpo ao trocar filtros)
- `announcement: string`

### Estado do painel (`AuditVerificationPanel`)

- `status: 'idle' | 'running' | 'done'`
- `result: VerificationResult | null`, `verifiedAt: Date | null` (horário do navegador)
