# Data Model: Caixa e detalhe de denúncias no backoffice

Todos os tipos são derivados do cliente gerado de `openapi/admin.json` (research R1), em
`projects/backoffice/src/app/features/reports/reports.types.ts`. Nada aqui é guardado no navegador.

## ReportSummary (item da caixa)

`ApiBody<typeof reportsAdminControllerList>['items'][number]`

| Campo          | Tipo                                                | Uso na tela                                          |
| -------------- | --------------------------------------------------- | ---------------------------------------------------- |
| `id`           | uuid                                                | link do detalhe (`/denuncias/:id`); nunca exibido    |
| `protocol`     | `DV-XXXXX-XXXXX`                                    | primeira coluna, texto do link; fora do título e URL |
| `category`     | `{ id, code, name }`                                | coluna Categoria (`name`)                            |
| `reporterType` | `EMPLOYEE` \| `PARTNER` \| `THIRD_PARTY`            | rótulo (R7)                                          |
| `status`       | `ReportStatus` (7 valores)                          | `StatusChip` com rótulo e tom (R7)                   |
| `priority`     | `LOW` \| `MEDIUM` \| `HIGH` \| `CRITICAL` \| `null` | rótulo ou "Sem prioridade"                           |
| `assignedTo`   | `{ id, name }` \| `null`                            | nome ou "Sem responsável"                            |
| `receivedAt`   | ISO 8601                                            | `staffDateTime`                                      |
| `dueAt`        | ISO 8601 \| `null`                                  | `staffDateTime`; `null` → suspenso ou sem prazo (R7) |
| `overdue`      | boolean                                             | "Vencida" (texto + tom `danger`)                     |

## ReportPage

`{ items: ReportSummary[]; nextCursor: string | null }`. O cursor fica só em memória da tela (R2).

## ReportFilters (query string da caixa)

| Parâmetro    | Valores aceitos na URL | Vai para a API como |
| ------------ | ---------------------- | ------------------- |
| `status`     | um `ReportStatus`      | `status`            |
| `priority`   | um `Priority`          | `priority`          |
| `assignedTo` | só `me`                | `assignedTo=me`     |
| `overdue`    | só `true`              | `overdue=true`      |

Valor fora da lista é ignorado (spec, US2 cenário 4). Sem `categoryId` nesta feature (research R3).

## ReportDetail

`ApiBody<typeof reportsAdminControllerDetail>`: `ReportSummary` mais `hasIdentity` (boolean), `outcome`
(`SUBSTANTIATED` \| `PARTIALLY_SUBSTANTIATED` \| `UNSUBSTANTIATED` \| `null`), `closedAt` (ISO \| `null`) e `content`.

## ReportContent (relato)

| Campo             | Tipo                                 | Exibição                                         |
| ----------------- | ------------------------------------ | ------------------------------------------------ |
| `description`     | texto (1–10.000)                     | texto com quebras preservadas                    |
| `occurredOn`      | `AAAA-MM-DD` \| `AAAA-MM` \| ausente | data, "mês de ano" ou "Não informado"            |
| `location`        | texto \| ausente                     | texto ou "Não informado"                         |
| `affectedSystems` | texto \| ausente                     | idem                                             |
| `dataTypes`       | lista de `DataType` \| ausente       | rótulos separados por vírgula ou "Não informado" |
| `involved`        | até 20 `{ name?, role? }` \| ausente | lista "nome · função" ou "Nenhum informado"      |
| `howKnown`        | texto \| ausente                     | texto ou "Não informado"                         |
| `evidenceNotes`   | texto \| ausente                     | idem                                             |

Todo texto é interpolado (nunca `innerHTML`). Texto vazio (o contrato aceita `minLength 0`) conta como ausente.

## Estados de tela

- **Caixa**: `loading` → `ready` (itens, cursor) \| `error`; "Carregar mais" acrescenta itens; `400` no "Carregar
  mais" volta a `loading` do início com os mesmos filtros.
- **Detalhe** (`ReportDetailState`, escopo da rota): `loading` → `ready` (detalhe) \| `not-found` (404, 400) \|
  `shredded` (410) \| `error` (5xx, rede, 403). Destruído ao sair da rota.
