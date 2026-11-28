# Implementation Plan: Administração do backoffice

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/010-backoffice-admin-settings/spec.md`

## Summary

Telas de administração do marco Produção: "Configurações" com prazos de atendimento e retenção (BADM-06) e categorias
(BADM-07), "Sessões abertas" em "Meu perfil" (BPRF-03) e o aviso de excesso de tentativas na entrada (BAUTH-08). As
rotas existem na API (features 006 e 008 dela) e já estão no `openapi/admin.json` e no cliente gerado (commit
`03d67ca`, feito no setup desta feature); tudo usa o cliente gerado em duas entradas novas,
`@canal/shared/api/admin/settings` e `/sessions` (research R1). A rota `/configuracoes` passa a aceitar qualquer uma
de três permissões (`settings.sla`, `retention.manage`, `categories.manage`), com a mesma função no guard e no menu
(R2). A tela tem até três seções, por permissão; os parâmetros são lidos de um único `GET /settings` e a edição de cada
um depende só de `editable` (R3, R4); a retenção traz o aviso do efeito da mudança e dos backups (R5). Categorias numa
tabela com um diálogo de criar/editar e confirmação para desativar; a ordem é editada como número (R6). Sessões
próprias com confirmação; encerrar a atual passa pelo "Sair" (R7). O 429 da senha e do código mostra a espera do
`Retry-After` e desabilita o botão até lá (R8). Simulador com as rotas novas e teste de contrato (R9).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados (dialog, form field, input, button, table); componentes da
lib (`PageHeader`, `EmptyState`, `LoadingState`, `ConfirmDialog`, `FormFieldError`, `FieldErrorLink`,
`NotificationService`, `StaffDateTimePipe`); cliente gerado em entradas novas `@canal/shared/api/admin/settings` e
`/sessions`; nenhuma dependência nova

**Storage**: nenhum no navegador; listas e espera do 429 em sinais dos componentes (data-model.md)

**Testing**: Vitest (unitários), Playwright no container oficial com `privacyGuards` e axe, só no Chromium, contra o
simulador (`npm run e2e`) e contra a API real (`npm run e2e:api`, só leitura, no fim da implementação); simulador e
contrato (`npm run test:scripts`)

**Target Platform**: navegadores atuais (Chromium nos e2e), backoffice servido por nginx com CSP por nonce e Trusted
Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: uma requisição por ação; uma leitura por seção ao abrir; SC-001 (prazo alterado em menos de 1
minuto)

**Constraints**: nenhuma matriz de perfis, unidade ou limite escrito no front (vêm da API: `editable`, `unit`, `min`,
`max`); nada em URL ou armazenamento; nenhuma requisição externa; CSP e Trusted Types intactas; o portal não muda;
edição só pontual em arquivos compartilhados com a feature 008 (`app.routes.ts`, `layout/shell.ts`,
`features/auth/*`, `tsconfig.json`); o e2e real não grava parâmetros nem categorias

**Scale/Scope**: 1 tela (substitui o placeholder de `/configuracoes`) com 3 seções, 1 diálogo de categoria, 1 seção no
perfil, ajustes em 2 telas de entrada, 3 serviços de API, 2 entradas da lib; simulador com 1 módulo novo, rotas de
sessão no `auth.mjs` e 1 teste de contrato; bundle inicial do backoffice sem crescimento (as telas são `loadComponent`;
o que muda no bundle inicial é só `routeAllowed` e `canAny`)

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda; parâmetros e categorias não são dados de denúncia; IP e navegador mostrados são
      só da própria pessoa; nada vai para URL, título, armazenamento ou console; nenhuma requisição externa.
- [x] II. Navegador: nenhuma mudança em CSP, nginx ou sessão; texto interpolado (sem `innerHTML`); a sessão continua só
      no cookie `HttpOnly`; o id público da sessão nunca é o cookie e não aparece na tela.
- [x] III. Fronteira: rota e menu pelas `abilities` do `/me`; edição de parâmetro só por `editable`; unidade e limites
      da resposta; a API recusa o resto (400/403/404/409). O agrupamento por prefixo é só visual.
- [x] IV. Acessibilidade: campos com rótulo e unidade, erros ligados ao campo, anúncios em `status`, 429 em `alert`,
      situação em texto; axe, 320 px e zoom de 200% em claro e escuro (WCAG 2.2 AA dos e2e).
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent`, Reactive Forms tipados; cliente gerado em
      entradas por área, sem tipo de resposta escrito à mão.
- [x] VI. Testes: unitários de cada lógica; e2e de cada história contra o simulador; espera do 429 só em memória com
      teste; e2e real só de leitura.
- [x] VII. Qualidade: lint, testes, build, `check:build`, `check:styles`, `api:check` e e2e verdes; bundle medido.
- [x] VIII. Simplicidade: só BADM-06, BADM-07, BPRF-03 e BAUTH-08; sem BADM-08, sem "encerrar todas", sem confirmação
      extra na retenção, sem interpretação do user agent, sem drag-and-drop; nenhuma dependência nova.

**Depois do design (Phase 1)**

- [x] I. contracts/admin-screens.md fixa textos sem dado pessoal além de IP/navegador da própria pessoa.
- [x] II. Sem mudança.
- [x] III. `SETTING_LABELS` só traduz chaves (desconhecida → a própria chave); o simulador tem a própria matriz de
      `editable`, só em `tools/`.
- [x] IV. Sem componente visual novo; se a linha de parâmetro virar padrão, ela entra no design system na mesma
      mudança (R11).
- [x] V. Entradas `admin/settings` e `admin/sessions` (R1); o 204 do encerramento é lido do status da resposta gerada.
- [x] VI. `settings-contract.test.mjs` confere o simulador contra `openapi/admin.json` (R9).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md`.
- [x] VIII. Uma duplicação consciente: `tooManyAttempts` do backoffice repete a regra do portal (10 linhas) para não
      mexer no acompanhamento do portal, que outro trabalho está alterando agora (R8). Unificar na lib depois.

## Project Structure

### Documentation (this feature)

```text
specs/010-backoffice-admin-settings/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── admin-screens.md
│   └── mock-admin-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
projects/shared/src/api/
├── admin-settings.ts                      # entrada @canal/shared/api/admin/settings (novo)
└── admin-sessions.ts                      # entrada @canal/shared/api/admin/sessions (novo)
tsconfig.json                              # caminhos das entradas novas (edição pontual)

projects/backoffice/src/app/
├── app.routes.ts                          # /configuracoes com lista de permissões (edição pontual)
├── layout/shell.ts                        # menu por routeAllowed; "Sair" pelo StaffSession.signOut (pontual)
└── features/
    ├── auth/
    │   ├── auth.guards.ts / .spec.ts      # routeAllowed; permissionGuard com lista
    │   ├── staff-session.ts / .spec.ts    # canAny; signOut() (saída na API + end)
    │   ├── auth.api.ts                    # challenge com 429 em handles
    │   ├── too-many-attempts.ts / .spec.ts# mensagem e espera do Retry-After (novo)
    │   ├── login-page.ts / .spec.ts       # 429 com espera e botão indisponível
    │   └── mfa-challenge-page.ts / .spec.ts
    ├── settings/
    │   ├── settings.types.ts              # Setting derivado do cliente gerado (novo)
    │   ├── settings-labels.ts / .spec.ts  # nomes, ajudas, unidades, grupo (novo)
    │   ├── settings.api.ts / .spec.ts     # list, update (novo)
    │   ├── categories.types.ts            # AdminCategory (novo)
    │   ├── categories.api.ts / .spec.ts   # list, create, update (novo)
    │   ├── settings-page.ts / .spec.ts    # substitui o placeholder; seções por permissão
    │   ├── setting-row.ts / .spec.ts      # linha editável ou só leitura (novo)
    │   ├── categories-section.ts / .spec.ts # tabela, ativar/desativar (novo)
    │   └── category-dialog.ts / .spec.ts  # criar e editar (novo)
    └── profile/
        ├── sessions.types.ts              # OwnSession (novo)
        ├── sessions.api.ts / .spec.ts     # list, revoke (novo)
        ├── own-sessions-section.ts / .spec.ts # (novo)
        └── profile-page.ts / .spec.ts     # inclui a seção; recarrega após troca de senha

tools/mock-api/
├── settings.mjs                           # parâmetros e categorias (novo)
├── settings.test.mjs                      # comportamento (novo)
├── settings-contract.test.mjs             # contra openapi/admin.json, inclui sessões (novo)
├── auth.mjs                               # /me/sessions; Retry-After no 429
└── server.mjs                             # liga settings.mjs; lista pública lê o estado

e2e/
├── support/mock-api.ts                    # cenários settings, sessions, rateLimitRetryAfter
├── backoffice/settings.spec.ts            # US1 a US3 (novo)
├── backoffice/profile.spec.ts             # US4
├── backoffice/sign-in.spec.ts             # US5 (substitui o caso "429 igual ao 401")
├── backoffice/guards.spec.ts              # /configuracoes por qualquer uma das permissões
├── backoffice/routes.ts                   # /configuracoes deixa de ser placeholder
└── backoffice-api/users.spec.ts           # leitura de parâmetros, categorias e sessões (Administradora já logada)

docs/tarefas/05-*.md, 09-*.md, 12-perfil.md, README.md   # critérios; ponto em aberto 9 (retenção) resolvido
docs/validacoes/bundle.md                  # medição
AGENTS.md, README.md                       # regras e telas (edição pontual)
```

**Structure Decision**: cada tela fica na pasta da rota que já existe (`features/settings`, `features/profile`,
`features/auth`). A lib ganha só as entradas do cliente gerado. O simulador ganha um módulo por área
(`settings.mjs`, ligado no `server.mjs` como `case.mjs`) e as sessões no `auth.mjs`, que já guarda as sessões.

## Coordenação

- `app.routes.ts`, `layout/shell.ts`, `features/auth/*`, `tsconfig.json`, `e2e/support/mock-api.ts`,
  `tools/mock-api/server.mjs` e `auth.mjs`, `AGENTS.md`, `README.md` e `docs/tarefas/*` são compartilhados: reler logo
  antes de editar e fazer só edições pontuais; nada em `features/reports`.
- `.specify/feature.json` e o `CLAUDE.md` continuam na 008 durante o setup (R12); apontar para a 010 no início do
  implement.
- e2e sempre pela trava do e2e; commits pela trava dos commits, com caminhos explícitos.

## Complexity Tracking

Nenhuma violação a justificar.
