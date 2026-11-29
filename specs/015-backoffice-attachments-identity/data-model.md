# Data Model: Anexos e identidade do denunciante no backoffice

Todos os tipos são derivados do cliente gerado (`ApiBody<F>`); nada é persistido no navegador.

## StaffAttachment (`attachments.types.ts`)

| Campo        | Origem                                                     | Uso na tela                                 |
| ------------ | ---------------------------------------------------------- | ------------------------------------------- |
| `id`         | UUID                                                       | chave da lista e do download (nunca na URL) |
| `name`       | nome higienizado pela API                                  | texto e nome do arquivo salvo               |
| `mimeType`   | `application/pdf`, `image/png`, `image/jpeg`, `text/plain` | rótulo (`Record` exaustivo + genérico)      |
| `sizeBytes`  | número                                                     | tamanho legível (base 1024, pt-BR)          |
| `uploadedBy` | `{type:'REPORTER'}` ou `{type:'STAFF', user:{id,name}}`    | "Denunciante" ou o nome                     |
| `messageId`  | UUID ou `null`                                             | "Veio com uma mensagem"                     |
| `scanStatus` | sempre `CLEAN`                                             | não exibido por item (aviso fixo)           |
| `createdAt`  | ISO 8601                                                   | `staffDateTime`                             |

Estado do `AttachmentsPanel`: `items`, `state` (`idle | loading | ready | error`), `downloading` (id em curso),
`uploading` (nome do arquivo ou `null`), `localError`, `refusal`, `closedRefusal`, `announcement`.

Validação local (`validateStaffFile(file)`): extensão `.pdf/.png/.jpg/.jpeg/.txt` ou tipo do navegador na lista;
`size === 0` → vazio; `size > 10 MiB` → grande. Devolve `null` ou a mensagem.

## RevealRequestSummary (`identity.types.ts`)

`id`, `status` (`PENDING | APPROVED | REJECTED | EXPIRED`, efetivo), `requestedByMe`, `createdAt`, `decidedAt`,
`expiresAt`. Lista da denúncia: mais recentes primeiro.

Estado da aba (`identityView(items, serverNowMs)`):

```text
algum PENDING                                   → { kind: 'pending', mine: boolean, since }
senão, primeiro requestedByMe com APPROVED e
  expiresAt > serverNow                          → { kind: 'approved', request }
senão                                            → { kind: 'open' }
```

## RevealedIdentity

`name`, `jobTitle?`, `contact?`, `expiresAt`. Vive só no sinal `identity` do `IdentityPanel`, com `deadlineLocal`
(R9); zerado no fim da janela, com `active` falso e na destruição.

## RevealRequestForDecision (fila)

`id`, `status`, `report { id, protocol, category { code, name } }`, `requestedBy { id, name }`, `createdAt`,
`justification` (ou `null`), `decidedBy` (ou `null`), `decidedAt`, `expiresAt`, `canDecide`. Página: `items` e
`nextCursor`. Depois da decisão aceita, o item recebe da resposta `status`, `decidedAt`, `expiresAt`, mais
`canDecide: false` e `decidedBy` = pessoa logada.

Filtro (`RevealQueueFilters`): `status: RevealRequestStatus | null`, lido e gravado na query string `status`.

## Transições do pedido (só exibidas; quem decide é a API)

```text
PENDING --aprovação (DPO, não quem pediu)--> APPROVED --fim da janela--> EXPIRED
PENDING --rejeição--> REJECTED
```
