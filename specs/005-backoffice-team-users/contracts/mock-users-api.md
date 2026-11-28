# Contrato: rotas de equipe no simulador (`tools/mock-api/users.mjs`)

Mesmas rotas, corpos e códigos do contrato da API (`openapi/admin.json`, commit `b6a948a`;
`canal-denuncias-api/specs/005-team-user-management/contracts/users-api.md`). Prefixo `/api/admin/v1`. O estado é o
mesmo das contas de entrada do `auth.mjs` (cada pessoa da equipe é uma conta), isolado por `x-mock-session`.

## Regras

- Toda rota exige sessão com segundo fator verificado (401) e a permissão `users.manage` da conta (403 sem ela). A
  troca de senha pendente continua com o 403 `PASSWORD_CHANGE_REQUIRED` da feature 004. Escrita de outra origem: 403.
- `GET /users?status=&role=&after=&limit=`: ordem de criação; cursor opaco com sentinela do simulador; `limit` de 1 a
  100 (padrão 50); cursor inválido → 400.
- `POST /users`: valida nome, e-mail e perfis como a API (400 com o formato de validação); e-mail repetido (sem
  diferenciar maiúsculas) → 409 `EMAIL_ALREADY_REGISTERED`; 201 com `{ user, temporaryPassword }`, senha
  `SIMULADA-` + 11 caracteres. A pessoa nova entra com troca de senha pendente e sem segundo fator.
- `GET /users/:id`, `PATCH /users/:id` (`{ name }`): 404 para id desconhecido.
- `PUT /users/:id/status`: alvo = quem age → 403; deixar sem Administrador ativo → 409 `LAST_ACTIVE_ADMIN`; `DISABLED`
  com denúncias atribuídas → 409 `USER_HAS_ASSIGNED_REPORTS` com `details.assignedReports`; mesmo status → 200 sem
  efeito; sair de `ACTIVE` encerra as sessões da pessoa.
- `PUT /users/:id/roles`: alvo = quem age → 403; tirar `ADMIN` do último Administrador ativo → 409
  `LAST_ACTIVE_ADMIN`; tirar `ANALYST` de quem tem denúncias atribuídas → 409 `USER_HAS_ASSIGNED_REPORTS` com
  `details.assignedReports`; mesmo conjunto → 200 sem efeito. Ao mudar os perfis, as permissões da conta são
  recalculadas por uma cópia do mapa perfil → permissões do catálogo da API (`abilities.ts`); as contas iniciais
  mantêm as permissões que têm hoje (os e2e da feature 004 dependem delas).
- `POST /users/:id/mfa-reset`: alvo = quem age → 403; apaga o segundo fator e os códigos; encerra as sessões; 204.
- Erros com `code` e `details` no topo do corpo (D56).

## Contas de cenário (sentinela `SIMULADA` no nome e no e-mail)

- As da feature 004 continuam como estão: `pronta` tem todas as permissões (inclusive `users.manage`) e é usada pela
  004 para abrir `/usuarios`; `sem-permissoes` não tem nenhuma e é a conta dos testes sem permissão.
- `admin`: Administradora com segundo fator, usada pelos e2e da equipe (senha e código como as outras contas).
- `admin-2`: outra Administradora ativa (permite testar bloqueio de Administrador sem cair no último).
- `analista-com-denuncias`: Analista com 3 denúncias atribuídas.
- Cenário `users: many` acrescenta pessoas até passar de uma página (60 contas `pessoa-NN.SIMULADA`).
- Cenário `users: only-admin` deixa `admin` como a única Administradora ativa (para o 409 `LAST_ACTIVE_ADMIN`).

## Controle (só e2e)

- `GET /__mock/users/:email/sessions` → `{ sessions: number }`, para provar que bloquear e redefinir o segundo fator
  encerram as sessões da pessoa.
- Nenhum corpo de requisição em log; a senha provisória nunca aparece fora da resposta do cadastro.
