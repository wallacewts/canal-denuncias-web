# Implementation Plan: Trilha de auditoria no backoffice

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/011-backoffice-audit-trail/spec.md`

## Summary

Troca o placeholder de `/auditoria` pela trilha de auditoria do marco Produção: consulta (BAUD-01) e verificação de
integridade (BAUD-02), sobre `GET /api/admin/v1/audit-logs` e `POST /api/admin/v1/audit-logs/verification` (AUDIT-06
e AUDIT-07 da API). As respostas usam o cliente gerado, depois que a API declarar os schemas no `openapi/admin.json`
(Q1, decisão do usuário), numa entrada nova `@canal/shared/api/admin/audit`, com os tipos derivados (R1). Rota, menu e
permissão (`audit.read`) já existem e não mudam (R2). Filtros na query string, com o período pelo dia inteiro no fuso
do navegador (R3); lista com "Carregar mais" por cursor no padrão da caixa (R4); tabela de dados com uma linha de
detalhes por registro, que mostra a `metadata` como lista de chave e valor e, só para ações da equipe, IP e navegador
(R5); rótulos por `Record` exaustivo com texto genérico para código novo (R6); painel de verificação com progresso e
resultado em destaque (R7). Simulador com a conta `auditora` e as duas rotas, com teste de contrato (R8); e2e real com
a pessoa Auditora que o teste da equipe já cria (R9).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material já instalado (form field, input, select nativo, button); lib (`PageHeader`,
`EmptyState`, `LoadingState`, `StatusChip`, `StaffDateTimePipe`, `FormFieldError`); cliente gerado na entrada nova
`@canal/shared/api/admin/audit`; nenhuma dependência nova

**Storage**: nenhum no navegador; registros, cursor e resultado em sinais dos componentes da rota (data-model.md)

**Testing**: Vitest (unitários); Playwright no container com `privacyGuards` e axe, só Chromium, contra o simulador
(`npm run e2e`, pela trava) e contra a API real (`npm run e2e:api`, uma vez no fim, com a espera de 15 minutos);
simulador e contrato (`npm run test:scripts`)

**Target Platform**: navegadores atuais; backoffice em nginx com CSP por nonce e Trusted Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: uma requisição por página e por verificação; SC-001 (registros de um recurso em menos de 30 s)

**Constraints**: nenhum tipo de resposta escrito à mão; nada de regra da API copiada (escopo, permissões); IP e
navegador do denunciante e do sistema nunca no DOM; nada em URL além dos filtros; nenhuma requisição externa; portal
inalterado; arquivos compartilhados (`tsconfig.json`, `tools/mock-api/server.mjs` e `auth.mjs`,
`e2e/support/mock-api.ts`, `e2e/backoffice/routes.ts`, `e2e/backoffice-api/users.spec.ts`, `AGENTS.md`, `README.md`,
`docs/tarefas/*`, `docs/validacoes/bundle.md`) só com edição pontual e releitura logo antes

**Scale/Scope**: 1 tela (substitui o placeholder) com painel de verificação, filtros, tabela e linha de detalhes;
1 serviço de API; 1 entrada da lib; simulador com 1 módulo, 1 conta e 2 testes; bundle inicial do backoffice sem
crescimento (tudo sob `loadComponent`)

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda. A trilha não tem texto de denúncia (D45); do denunciante só tipo de ator e data
      e hora (D25), nunca IP nem navegador, com teste. Nada da trilha em URL (só filtros não sensíveis), título,
      armazenamento ou console. Nenhuma requisição externa.
- [x] II. Navegador: nenhuma mudança em CSP, nginx ou sessão; `metadata` só interpolada (nunca `innerHTML`).
- [x] III. Fronteira: rota e menu pela `audit.read` do `/me`; a API decide (403). O front não filtra nem esconde
      registros; só deixa de mostrar IP/navegador onde a decisão D25 manda.
- [x] IV. Acessibilidade: tabela com `caption` e `th`, botão de detalhes com `aria-expanded`, filtros com rótulo e
      erros ligados, progresso e resultado anunciados; axe WCAG 2.2 AA em claro e escuro.
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent`, Reactive Forms tipados; cliente gerado em
      entrada por área, tipos derivados (Q1: esperar a API declarar os schemas).
- [x] VI. Testes: unitários de filtros, rótulos, metadata, API, tabela, painel e tela; e2e de cada história no
      simulador; teste que falha se IP/navegador do denunciante aparecer; e2e real no fim.
- [x] VII. Qualidade: lint, testes, build, `check:build`, `check:styles`, `api:check` e e2e verdes; bundle medido.
- [x] VIII. Simplicidade: só BAUD-01 e BAUD-02; sem nome de pessoa (exigiria API), sem exportação, sem link para o
      registro divergente (a API não lê por id); nenhuma dependência nova.

**Depois do design (Phase 1)**

- [x] I. contracts/audit-screens.md proíbe IP/navegador de `REPORTER`/`SYSTEM` no DOM; o simulador tem um registro
      de denunciante com IP preenchido para provar.
- [x] II. Sem mudança.
- [x] III. `METADATA_KEY_LABELS` só traduz chaves (desconhecida → a própria chave); valores aparecem como vieram.
- [x] IV. Padrão visual novo (linha de detalhes, resultado da verificação) documentado no design system (R10).
- [x] V. Entrada `admin/audit` (R1); contingência para enum declarado como `string` registrada.
- [x] VI. `audit-contract.test.mjs` confere o simulador contra `openapi/admin.json` (R8).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md`.
- [x] VIII. Sem abstração genérica nova; a tela repete o padrão da caixa sem mexer em `features/reports` (R4).

## Project Structure

### Documentation (this feature)

```text
specs/011-backoffice-audit-trail/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── audit-screens.md
│   └── mock-audit-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
openapi/admin.json, projects/shared/src/lib/api/generated/   # api:sync + api:generate (commit separado)
projects/shared/src/api/admin-audit.ts      # entrada @canal/shared/api/admin/audit (novo)
tsconfig.json                               # caminho da entrada nova (edição pontual)

projects/backoffice/src/app/features/audit/
├── audit.types.ts                          # tipos derivados e AuditFilters (novo)
├── audit-labels.ts / .spec.ts              # Records de ação, recurso, ator, resultado; rótulo genérico (novo)
├── audit-filters.ts / .spec.ts             # query string ↔ filtros ↔ parâmetros; validação (novo)
├── audit-metadata.ts / .spec.ts            # metadataEntries e rótulos de chave (novo)
├── audit.api.ts / .spec.ts                 # list, verify pelo cliente gerado (novo)
├── audit-table.ts / .spec.ts               # tabela de dados + linha de detalhes (novo)
├── audit-record-details.ts / .spec.ts      # dl com equipe/IP/navegador e metadata (novo)
├── audit-filters-form.ts / .spec.ts        # formulário de filtros (novo)
├── audit-verification-panel.ts / .spec.ts  # verificar integridade (novo)
├── audit.testing.ts                        # fábricas de registro para os testes (novo)
└── audit-trail-page.ts / .spec.ts          # substitui o placeholder

tools/mock-api/
├── audit.mjs                               # rotas da trilha (novo)
├── audit.test.mjs                          # comportamento (novo)
├── audit-contract.test.mjs                 # contra openapi/admin.json (novo)
├── auth.mjs                                # conta auditora (pontual)
└── server.mjs                              # liga audit.mjs (pontual)

e2e/
├── support/mock-api.ts                     # STAFF.auditora, cenários audit e verification (pontual)
├── backoffice/audit.spec.ts                # US1 e US2 no simulador (novo)
├── backoffice/routes.ts                    # sem mudança de rota (o placeholder some)
└── backoffice-api/users.spec.ts            # passo da trilha com a pessoa Auditora (pontual)

docs/design-system/components/AuditTrail/   # README e preview (novo); DataTable/README.md cita a trilha
docs/tarefas/10-backoffice-auditoria.md, docs/tarefas/README.md   # critérios
docs/validacoes/bundle.md, AGENTS.md, README.md                   # medição, regra e telas (pontual)
```

**Structure Decision**: tudo da tela fica em `features/audit`, a pasta da rota que já existe. A lib ganha só a entrada
do cliente gerado. O simulador ganha um módulo (`audit.mjs`, ligado no `server.mjs` como `settings.mjs`).

## Coordenação

- Arquivos compartilhados com 008, 009 e 010: reler logo antes de editar, só edições pontuais, nunca a partir de uma
  leitura antiga; nada em `features/reports`, `features/settings`, rotas, menu, guard ou `staff-session`.
- `.specify/feature.json` e `CLAUDE.md` ficam com a 008; os passos do Spec Kit rodam à mão nesta pasta.
- O implement só começa depois do aviso de que a API declarou os schemas: `npm run api:sync`, `npm run api:generate`,
  commit separado do cliente.
- e2e pela trava do e2e; `e2e:api` uma vez no fim, pelo comando com a espera de 15 minutos; commits pela trava, com
  caminhos explícitos.

## Complexity Tracking

Nenhuma violação a justificar.
