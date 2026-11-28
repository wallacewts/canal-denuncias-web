# Data Model: Gestão da equipe no backoffice

Tipos derivados do cliente gerado (`@canal/shared/api/admin`, research R1), nunca escritos à mão. Tudo em memória, no
componente da rota `/usuarios` ou nos diálogos; nada no armazenamento do navegador, na URL ou no console.

## Pessoa da equipe (`StaffUser`, do contrato)

| Campo                    | Tipo (contrato)                       | Uso na tela                                                         |
| ------------------------ | ------------------------------------- | ------------------------------------------------------------------- |
| `id`                     | uuid                                  | identifica a linha; compara com o usuário da sessão (própria linha) |
| `name`                   | texto (1 a 120)                       | título do cartão; editável                                          |
| `email`                  | texto (até 254)                       | exibido; não editável                                               |
| `roles`                  | `Role[]` (1 a 5)                      | nomes em português (research R6); editável por outro Administrador  |
| `status`                 | `'ACTIVE' \| 'BLOCKED' \| 'DISABLED'` | chip "Ativa", "Bloqueada", "Desativada"; define as ações de status  |
| `mfaEnabled`             | booleano                              | chip "Segundo fator cadastrado" ou "Sem segundo fator"              |
| `passwordChangeRequired` | booleano                              | aviso "Aguardando o primeiro acesso" (troca da senha provisória)    |
| `lastLoginAt`            | data ISO ou `null`                    | `staffDateTime` ou "Nunca entrou"                                   |
| `createdAt`, `updatedAt` | data ISO                              | não exibidos (ordem da lista vem da API)                            |

`Role = 'ADMIN' | 'COMPLIANCE_MANAGER' | 'ANALYST' | 'DPO' | 'AUDITOR'`. A API nunca devolve senha, segredo do
autenticador nem códigos de recuperação.

## Estado da lista (`UsersPage`)

| Campo        | Tipo                                                 | Regra                                                                    |
| ------------ | ---------------------------------------------------- | ------------------------------------------------------------------------ |
| `filters`    | `{ status: UserStatus \| null; role: Role \| null }` | trocar zera `items` e `nextCursor` e pede a primeira página              |
| `items`      | `StaffUser[]`                                        | páginas acrescentadas na ordem da API; uma ação troca só a linha afetada |
| `nextCursor` | texto ou `null`                                      | "Carregar mais" só com valor                                             |
| `state`      | `'loading' \| 'ready' \| 'error'`                    | carregamento, lista (ou vazia) e erro com "Tentar de novo"               |
| `busyId`     | uuid ou `null`                                       | pessoa com ação em andamento: as ações dela ficam desabilitadas          |

Transições:

- `filters` muda → `state = loading`, pedido da primeira página (o pedido anterior é descartado, `switchMap`).
- "Carregar mais" → pedido com `after = nextCursor`; o resultado acrescenta a `items`.
- Ação bem-sucedida → a linha recebe o `StaffUser` devolvido (redefinição do segundo fator: 204, então a linha é relida
  pela rota de leitura de uma pessoa); cadastro → a lista é recarregada do início com os filtros atuais.
- 404 numa ação → mensagem e recarga da lista do início.
- Encerramento da sessão → a página é destruída com tudo (feature 004).

## Cadastro (`CreateUserDialog`)

| Campo   | Validação na tela                                  | Erro da API tratado                           |
| ------- | -------------------------------------------------- | --------------------------------------------- |
| `name`  | obrigatório, 1 a 120 caracteres, sem só espaços    | 400 (corpo inválido): mensagem padrão         |
| `email` | obrigatório, formato de e-mail, até 254 caracteres | 409 `EMAIL_ALREADY_REGISTERED`: erro no campo |
| `roles` | ao menos 1 marcado                                 | —                                             |

Resultado do 201: `{ user: StaffUser, temporaryPassword: string }`. O `user` vai para a lista; a
`temporaryPassword` vai só para o `TemporaryPasswordDialog` (research R2).

## Senha provisória (`TemporaryPasswordDialog`)

- Recebe `{ name, email, temporaryPassword }` pelo `data` do diálogo; não devolve nada ao fechar.
- Estado próprio: `copyStatus` (vazio, "Senha copiada." ou a orientação para copiar à mão).
- Some ao fechar, ao navegar (`closeOnNavigation`) e ao recarregar; nunca vai para arquivo.

## Edição

| Diálogo                     | Entrada                        | Envia                     | Erros tratados no diálogo                                                                   |
| --------------------------- | ------------------------------ | ------------------------- | ------------------------------------------------------------------------------------------- |
| Corrigir nome               | `StaffUser`                    | `{ name }`                | 404                                                                                         |
| Perfis                      | `StaffUser`, própria linha     | `{ roles }` (só se mudou) | 409 `LAST_ACTIVE_ADMIN`; 409 `USER_HAS_ASSIGNED_REPORTS` (+ `details.assignedReports`); 404 |
| Status (confirmação)        | `StaffUser`, status de destino | `{ status }`              | 409 `LAST_ACTIVE_ADMIN`; 409 `USER_HAS_ASSIGNED_REPORTS` (só `DISABLED`); 404               |
| Segundo fator (confirmação) | `StaffUser`                    | —                         | 404                                                                                         |

Na própria linha, o diálogo de perfis abre em modo leitura (controles desabilitados com a frase da D21) e não há
ações de status nem de segundo fator.

## Erros (`ApiError`, D56)

`{ statusCode, error, message, requestId, code?, details? }`. A tela lê só `code` e `details.assignedReports`
(`errorCodes` e `errorDetail` da lib, research R5); nunca exibe `message`.
