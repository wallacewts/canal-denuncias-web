# Implementation Plan: Gestão da equipe no backoffice

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-backoffice-team-users/spec.md`

## Summary

Tela "Usuários e perfis" do backoffice para o Administrador: lista da equipe com filtros e "Carregar mais" por cursor,
cadastro com a senha provisória exibida uma única vez, correção do nome, bloqueio, desativação e reativação com
confirmação, perfis com descrição e a própria linha protegida (D21), e redefinição do segundo fator. As rotas já
existem na API (USERS-02 a USERS-06, contrato completo no `openapi/admin.json` do commit `b6a948a`), então o front usa o
cliente gerado desde o início, sem tipos provisórios (research R1). Tudo numa única rota sob demanda (`/usuarios`, já
protegida por `users.manage` na feature 004), com diálogos; e2e contra o simulador e contra a API real.

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados (dialog, menu, checkbox, select); cliente gerado
`@canal/shared/api/admin`; nenhuma dependência nova

**Storage**: nenhum no navegador; estado da equipe só no componente da rota e nos diálogos (data-model.md)

**Testing**: Vitest (unitários), Playwright no container oficial com `privacyGuards` e axe, só no Chromium (D58), contra
o simulador (`npm run e2e`) e contra a API real (`npm run e2e:api`); testes do simulador (`npm run test:scripts`)

**Target Platform**: navegadores atuais (Chromium nos e2e), backoffice servido por nginx com CSP por nonce e Trusted
Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: cadastro e cópia da senha em menos de 1 minuto (SC-001); lista de 50 pessoas por página

**Constraints**: senha provisória só em memória e uma única vez (R2); nada em URL, armazenamento do navegador ou
console; nenhuma requisição externa; CSP e Trusted Types intactas; ações sobre si mesmo escondidas, mas decididas pela
API (D21, princípio III)

**Scale/Scope**: 1 tela (substitui o placeholder de `/usuarios`), 5 diálogos (cadastro, senha provisória, nome,
perfis e a confirmação da lib), 1 serviço de API, 1 módulo do simulador; bundle inicial do backoffice sem crescimento
relevante (R10; hoje 388,04 kB, aviso em 700 kB)

## Design system (decisão do usuário, depois da US1)

A feature segue `docs/design-system/` desde o fim da US1 (`docs/tarefas/13-design-system.md`): borda dos cartões em
`mat-sys-outline` (≥ 4,27:1 sobre a superfície; `outline-variant` dá 1,62:1 e não passa de 3:1), raio
`mat-sys-corner-small`, títulos em `mat-sys-title-medium`, nenhum `font-weight: 600` (os termos da lista usam 700, o peso
que já era desenhado), `StatusChip` sem success e info no mesmo cartão (as duas cores ainda são iguais, DSYS-04) e
confirmações com os dois botões dizendo o que fazem. Detalhes em `contracts/users-screens.md`.

## Bundle inicial (medido na verificação final, T040)

| App        | Antes da feature | Depois    | Diferença |
| ---------- | ---------------- | --------- | --------- |
| Portal     | 417,20 kB        | 417,20 kB | 0         |
| Backoffice | 388,04 kB        | 392,45 kB | +4,41 kB  |

O portal não mudou. No backoffice, os +4,41 kB vieram das fases anteriores (Setup a US3: `refresh()` do `StaffSession`,
`errorCodes`/`errorDetail` na lib e o cliente administrativo por área); US4, US5 e o Polish não mudaram o bundle inicial
(392,45 kB antes e depois), porque diálogos, funções da equipe, `mat-menu` e `mat-checkbox` ficam no chunk sob demanda
de `/usuarios` (R10). Bem abaixo do aviso de 700 kB, e o `check:build` confirma que o barril da lib não entrou no bundle
inicial.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

Antes do design e depois dele (research, data model e contratos), portão por portão:

- [x] I. Anonimato: a feature é só do backoffice e não toca o portal; nenhuma requisição externa; a senha provisória
      fica só no diálogo e some ao fechar, navegar ou recarregar, sem download (R2); filtros e cursor fora da URL (R3);
      nada no armazenamento do navegador ou no console (`privacyGuards` em todos os e2e, com a senha marcada como
      sensível)
- [x] II. Navegador: nenhuma mudança na CSP, no nginx ou nos cabeçalhos; nenhum `innerHTML` nem bypass de sanitização;
      sessão continua só no cookie `HttpOnly`/`Secure`/`SameSite=Strict` da API, com a proteção por origem da API
      (D63); os e2e reais rodam por HTTPS com o cookie verdadeiro
- [x] III. Fronteira: menu e rota por `users.manage` do `/me`; esconder ações da própria linha é só conveniência, a API
      recusa com 403 (D21); último Administrador e denúncias atribuídas decididos pela API (409 com código e
      quantidade), nunca contados no front; descrições dos perfis só explicam (R6); 403 relê o `/me` (R5)
- [x] IV. Acessibilidade: WCAG 2.1 AA na tela e nos diálogos (foco, retorno do foco, controles desabilitados com
      explicação ligada, chips com texto), axe nos e2e com a lista, os diálogos e os erros abertos, 320 px e zoom de
      200% (o princípio fala do portal; o backoffice segue o mesmo padrão por FR-022)
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent` na rota, formulários reativos tipados, Angular
      Material; cliente gerado do OpenAPI desde o início, sem tipos de resposta à mão (R1); utilitários comuns na lib
      (`ApiBody`, `errorCodes`, `errorDetail`); portal não importa o backoffice
- [x] VI. Testes: regra de privacidade com teste que falha (senha provisória uma vez: unitário e e2e com
      `trackSensitive`; nada em URL/armazenamento/console); unitários do serviço, da página e dos diálogos; e2e da
      lista, do cadastro, do status, dos perfis e do segundo fator no simulador e na API real
- [x] VII. Qualidade: lint, `lint:rules`, testes, build dos dois apps, `check:build` e `api:check` verdes; bundle do
      portal sem crescimento e do backoffice medido; credenciais de teste só por variável de ambiente carregada de
      arquivo fora do repositório (nunca lido, impresso ou gravado)
- [x] VIII. Simplicidade: só BADM-01 a BADM-05; sem tela de detalhe, sem download da senha, sem filtros na URL;
      nenhuma dependência nova

Sem violações: Complexity Tracking vazio.

## Project Structure

### Documentation (this feature)

```text
specs/005-backoffice-team-users/
├── plan.md              # este arquivo
├── research.md          # R1 a R10
├── data-model.md        # tipos derivados do contrato e estado da tela
├── quickstart.md        # roteiros manuais e verificações
├── contracts/
│   ├── users-screens.md     # tela, ações, textos e mensagens
│   └── mock-users-api.md    # rotas de equipe no simulador
├── checklists/
│   └── requirements.md
└── tasks.md             # próxima etapa (/speckit-tasks)
```

### Source Code (repository root)

```text
projects/shared/src/
├── api/
│   ├── api-body.ts                 # novo: ApiBody<F>, tipo do corpo de uma função gerada (R1)
│   ├── admin.ts                    # exporta ApiBody
│   └── public.ts                   # exporta ApiBody
└── lib/http/
    └── api-error-codes.ts          # novo: errorCodes e errorDetail (vindos do auth.types.ts), em @canal/shared/http

projects/backoffice/src/app/
├── features/users/
│   ├── users-page.ts               # substitui o placeholder: lista, filtros, carregar mais, menu de ações
│   ├── users.api.ts                # chamadas pelo cliente gerado, com API_CALLER_HANDLES (R1, R5)
│   ├── users.types.ts              # StaffUser, Role, UserStatus derivados com ApiBody (sem formatos à mão)
│   ├── roles.ts                    # nomes e descrições dos perfis (R6)
│   ├── user-messages.ts            # textos das recusas e dos sucessos (contracts/users-screens.md)
│   ├── create-user-dialog.ts
│   ├── temporary-password-dialog.ts
│   ├── edit-name-dialog.ts
│   ├── edit-roles-dialog.ts
│   └── *.spec.ts
├── features/auth/
│   ├── auth.types.ts               # passa a usar ApiBody e errorCodes da lib
│   └── staff-session.ts            # refresh(): relê o /me (R5, R9)
└── features/profile/profile-page.ts  # nomes dos perfis vindos de roles.ts

tools/mock-api/
├── users.mjs                       # novo: rotas de equipe (contracts/mock-users-api.md)
├── users.test.mjs                  # novo
├── auth.mjs                        # contas de cenário novas; sessões por pessoa para encerrar
└── server.mjs                      # liga users.mjs

e2e/
├── backoffice/users.spec.ts        # novo: fluxos contra o simulador
├── backoffice/a11y.spec.ts         # lista e diálogos da equipe
├── backoffice/layout.spec.ts       # 320 px e zoom de 200% com diálogos abertos
├── backoffice-api/users.spec.ts    # novo: fluxos contra a API real (R8)
└── support/mock-api.ts             # contas e cenários da equipe
```

**Structure Decision**: mesma organização das features 001 a 004: a tela fica em `features/users/` do backoffice, numa
única rota com `loadComponent` já declarada; o que serve aos dois apps ou a mais de uma feature (tipo do corpo das
funções geradas, leitura dos códigos de erro) vai para a lib, em entradas secundárias seguras para código sob demanda.

## Complexity Tracking

Sem violações da constituição nesta feature.
