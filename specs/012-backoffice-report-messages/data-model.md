# Data Model: Mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe

Todos os tipos derivam do cliente gerado de `openapi/admin.json` (research R2). Nada é guardado no navegador.

## StaffMessage e MessagesPage (`case.types.ts`)

`MessagesPage = ApiBody<typeof staffMessagesControllerList>` → `{ items: StaffMessage[]; nextCursor: string | null }`.

| Campo       | Tipo                                                              | Exibição                                                                   |
| ----------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `id`        | uuid                                                              | `track` da lista; contagem das novas no "Atualizar"                        |
| `author`    | `{ type: 'STAFF', user: { id, name } }` \| `{ type: 'REPORTER' }` | nome da pessoa ou "Denunciante" (`messageAuthorLabel`)                     |
| `body`      | texto (1–5.000)                                                   | `pre-wrap`, interpolado                                                    |
| `createdAt` | ISO                                                               | `staffDateTime`                                                            |
| `read`      | boolean                                                           | só em `STAFF`: "Lida pelo denunciante" / "Ainda não lida pelo denunciante" |

O 201 do envio (`ApiBody<typeof staffMessagesControllerSend>`) é uma `StaffMessage`, acrescentada ao fim quando a lista
já chegou ao fim (`nextCursor === null`), como nas notas.

## BlockableUser (`case.types.ts`)

`ApiBody<typeof caseAdminControllerBlockable>['items'][number]` → `{ id, name, roles }`; exibido "Nome · perfis"
(`roleLabels`); `id === StaffSession.user().id` → aviso de perda do acesso.

## ReportCategory e filtro (`reports.types.ts`)

`ReportCategory = ApiBody<typeof reportCategoriesControllerList>[number]` → `{ id, code, name, active }`; opção
`name` (+ " (desativada)" com `active` falso). `ReportFilters.categoryId: string | null` (UUID), query `categoryId`.

## Estados de tela

- **MessagesPanel** (sinais, destruído com a rota): `idle` → `loading` → `ready` \| `error`; `loadingMore`,
  `moreFailed`, `refreshing`, `sending`, `refusal`, `closedRefusal` (rascunho mantido depois de 409). Campo visível se
  `canWrite && (closedAt === null || closedRefusal)`; botão desligado com `closedRefusal`.
- **Detalhe**: `CaseResult` ganha `{ kind: 'refresh'; message }` → releitura silenciosa e `applyCaseState`.
- **Caixa**: `categories` (`loading` \| `ready` \| `error`) independente da lista.
- **BlockDialog**: igual à 008, com `BlockableUser`.
