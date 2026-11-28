# Data Model: Administração do backoffice

Tudo vem da API pelo cliente gerado; os tipos são derivados das funções geradas (`ApiBody<F>`), nunca escritos à mão
(AGENTS.md). Nada é guardado no navegador: cada estado vive em sinais do componente da rota ou do diálogo.

## Parâmetro (`Setting`)

Derivado de `ApiBody<typeof settingsControllerList>[number]` (`features/settings/settings.types.ts`).

| Campo       | Tipo                           | Uso na tela                                                      |
| ----------- | ------------------------------ | ---------------------------------------------------------------- |
| `key`       | união fechada das 7 chaves     | nome por `SETTING_LABELS` (chave desconhecida → a própria chave) |
| `value`     | inteiro                        | valor atual; base do "nada a salvar"                             |
| `unit`      | `HOURS` \| `DAYS` \| `MINUTES` | sufixo e mensagens ("horas", "dias", "minutos")                  |
| `min`/`max` | inteiro                        | validadores e dica ("de 1 a 720 horas")                          |
| `editable`  | boolean                        | campo e "Salvar" só quando `true` (princípio III)                |
| `updatedAt` | ISO 8601                       | "Alterado em" com `staffDateTime`                                |

- **Grupo** (só visual): `retention.*` → Retenção; `attachments.*` → Anexos do denunciante (unidade `COUNT`,
  "arquivos"; feature 013 da API); demais → Prazos de atendimento. Ordem dentro do grupo: a da API.
- **Validação**: obrigatório, inteiro, `min ≤ valor ≤ max`. Mensagem: "Use um valor de {min} a {max} {unidade}.".
- **Estado da linha**: `idle` → `saving` → `idle` (resposta substitui a linha) | erro no campo (400) | recarga (403/404).

## Categoria (`AdminCategory`)

Derivado de `ApiBody<typeof categoriesAdminControllerList>[number]` (`features/settings/categories.types.ts`).

| Campo         | Tipo           | Regra na tela                                                               |
| ------------- | -------------- | --------------------------------------------------------------------------- |
| `id`          | uuid           | só para o `PATCH`; nunca exibido                                            |
| `code`        | string         | criação: `^[A-Z][A-Z0-9_]{1,39}$`; edição: só leitura                       |
| `name`        | string         | obrigatório, 1 a 80, contador                                               |
| `description` | string \| null | opcional, até 500, contador; vazio na edição → `null`; na criação → omitido |
| `active`      | boolean        | "Ativa"/"Inativa" em texto; desativar pede confirmação                      |
| `sortOrder`   | inteiro        | 0 a 1.000.000; editado como número                                          |

- **Novo** (`POST`): `{ code, name, sortOrder, description? }`; nasce ativa.
- **Edição** (`PATCH`): só os campos alterados (`name`, `description`, `sortOrder`); ao menos um (sem mudança, o botão
  fica indisponível). Ativar/desativar: `{ active }`.
- Depois de cada escrita aceita: nova leitura da lista (a ordem e o desempate pelo código são da API).

## Sessão própria (`OwnSession`)

Derivado de `ApiBody<typeof meSecurityControllerListSessions>[number]` (`features/profile/sessions.types.ts`).

| Campo          | Tipo           | Uso                                                         |
| -------------- | -------------- | ----------------------------------------------------------- |
| `id`           | 32 hex         | id público (HMAC da API); só para o `DELETE`, nunca exibido |
| `createdAt`    | ISO 8601       | "Criada em" (`staffDateTime`)                               |
| `lastActiveAt` | ISO 8601       | "Último uso" (`staffDateTime`)                              |
| `ip`           | string \| null | IP ou "Não informado"                                       |
| `userAgent`    | string \| null | texto cru ou "Não informado"                                |
| `current`      | boolean        | "Esta sessão" e "Sair desta sessão" (caminho do "Sair")     |

## Espera do excesso de tentativas (`TooManyAttempts`)

Só em memória da `LoginPage` e da `MfaChallengePage`.

| Campo          | Tipo           | Origem                                                              |
| -------------- | -------------- | ------------------------------------------------------------------- |
| `message`      | string         | `tooManyAttempts(retryAfter)`                                       |
| `blockedUntil` | número \| null | `Date.now() + segundos × 1000` quando o `Retry-After` é inteiro ≥ 0 |

- Transições: sem espera → (429 com cabeçalho) espera ativa, botão indisponível → (timer) sem espera, mensagem some.
  429 sem cabeçalho válido: mensagem padrão, sem espera.
