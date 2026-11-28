# 09 · Backoffice: usuários e configurações

**Objetivo:** o ADMIN cadastra a equipe e os perfis. ADMIN e DPO ajustam prazos, categorias e retenção.

**Depende de (backend):** USERS-02 a USERS-06, CAT-02, CAT-03, RET-04.

**Telas existentes:** `features/users/users-page.ts` (`/usuarios`), `features/settings/settings-page.ts`
(`/configuracoes`).

---

> **Validação (feature 005, `specs/005-backoffice-team-users/`):** BADM-01 a BADM-05 implementados e verificados com
> testes unitários e e2e contra o simulador (lista, cadastro com a senha provisória uma vez, nome, status, perfis,
> segundo fator, acessibilidade com axe, só com teclado, 320 px e zoom de 200%). O e2e contra a API real
> (`e2e/backoffice-api/users.spec.ts`) está escrito, mas não rodou verde: a conta de teste estava sem o autenticador
> cadastrado na API local (T034 pendente). Diferenças do contrato da API em relação a este backlog (o contrato vale): a
> proteção da própria linha vale para status, perfis e segundo fator; a recusa por denúncias atribuídas também acontece
> ao tirar o perfil de Analista; o e-mail não é editável; desativar quem tem denúncias atribuídas é recusado com a
> quantidade, e bloquear continua permitido (regra de USERS-04); reativar está incluído.

> **Feature 010 do front (2026-11-28, `specs/010-backoffice-admin-settings/`):** BADM-06 e BADM-07 implementados em
> "Configurações", com unitários e e2e contra o simulador. A rota abre para quem tem qualquer uma de `settings.sla`,
> `retention.manage` ou `categories.manage`; quem edita cada parâmetro vem do `editable` da API (a Administradora vê a
> retenção só para leitura, o DPO vê os prazos de atendimento só para leitura). Só a Administradora gerencia categorias
> (`categories.manage`; o contrato vale sobre o objetivo deste arquivo, que citava o DPO). A ordem das categorias é
> editada como número. BADM-08 continua aberto: depende da RET-04, que a API ainda não tem.

### BADM-01 · Lista de usuários

**Estimativa:** P · **Marco:** MVP · **Depende de:** BAUTH-05, USERS-03

- **Endpoints:** `GET /api/admin/v1/users?status=&role=&after=&limit=`.

**Critérios de aceite**

- [x] Só para `ADMIN`. Mostra nome, e-mail, perfis, status, se tem MFA e último login.
- [x] Filtros por status e perfil, com "carregar mais" por cursor.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-02 · Criar usuário

**Estimativa:** M · **Marco:** MVP · **Depende de:** BADM-01, USERS-02

- **Endpoints:** `POST /api/admin/v1/users`.

**Critérios de aceite**

- [x] Nome, e-mail e perfis.
- [x] A senha provisória da resposta aparece uma única vez, com botão de copiar e aviso para entregar por canal
      seguro. Ao fechar o diálogo, ela é apagada da memória.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-03 · Editar nome e status

**Estimativa:** P · **Marco:** MVP · **Depende de:** BADM-01, USERS-04

- **Endpoints:** `PATCH /api/admin/v1/users/:id`, `PUT /api/admin/v1/users/:id/status`.

**Critérios de aceite**

- [x] Bloquear e desativar pedem confirmação e avisam que as sessões da pessoa serão encerradas.
- [x] O ADMIN não vê a opção de desativar a si mesmo.
- [x] O caso de usuário com denúncias atribuídas segue a regra que o backend definir em USERS-04 (ponto em aberto),
      com mensagem clara para o 409.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-04 · Perfis

**Estimativa:** M · **Marco:** MVP · **Depende de:** BADM-01, USERS-05

- **Endpoints:** `PUT /api/admin/v1/users/:id/roles`.

**Critérios de aceite**

- [x] Perfis em caixas de seleção, com a descrição de cada um.
- [x] Na própria linha, os controles ficam desabilitados com a explicação "Seus perfis só podem ser alterados por outro
      administrador" (decisão D21).
- [x] O ADMIN pode acumular perfis que leem denúncias (decisão D21).
- [x] Erro de "último ADMIN ativo" mostrado com mensagem própria.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-05 · Resetar MFA

**Estimativa:** P · **Marco:** MVP · **Depende de:** BADM-01, USERS-06

- **Endpoints:** `POST /api/admin/v1/users/:id/mfa-reset`.

**Critérios de aceite**

- [x] Confirmação explicando que a pessoa vai cadastrar o MFA de novo no próximo login.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-06 · Prazos e retenção

**Estimativa:** M · **Marco:** Produção · **Depende de:** BAUTH-05, CAT-03

- **Endpoints:** `GET /api/admin/v1/settings`, `PUT /api/admin/v1/settings/:key`.

**Critérios de aceite**

- [x] `ADMIN` edita SLA de triagem e de investigação, prazo de resposta do denunciante e janela de revelação.
- [x] `DPO` edita os prazos de retenção por desfecho.
- [x] Validação dos limites antes do envio, com as unidades (horas, dias, minutos) explícitas.
- [x] Texto informa que mudar a retenção vale conforme a regra definida em CAT-03 e que os backups são mantidos por
      tempo indeterminado (decisão D26). A API decidiu (FR-016 da feature 008 dela): só para encerramentos futuros; as
      datas de expurgo já calculadas não mudam.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-07 · Categorias

**Estimativa:** P · **Marco:** Produção · **Depende de:** BAUTH-05, CAT-02

- **Endpoints:** `GET`, `POST /api/admin/v1/categories` e `PATCH /api/admin/v1/categories/:id`.

**Critérios de aceite**

- [x] Criar, editar, ativar e desativar categorias, e mudar a ordem de exibição.
- [x] Categoria desativada some do formulário público, mas continua nas denúncias antigas.
- [x] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).

### BADM-08 · Próximos expurgos

**Estimativa:** P · **Marco:** Produção · **Depende de:** BAUTH-05, RET-04

- **Endpoints:** `GET /api/admin/v1/retention/upcoming?days=30`.

**Critérios de aceite**

- [ ] Só para `DPO`. Lista protocolo, categoria, desfecho e data prevista do expurgo, sem conteúdo.
- [ ] Atalho para ligar o legal hold (BCASE-08).
- [ ] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).
