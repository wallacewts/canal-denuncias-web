# Implementation Plan: Mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/012-backoffice-report-messages/spec.md`

## Summary

Aba "Mensagens" no detalhe da denúncia (BREP-04): conversa da mais antiga para a mais nova, autor da equipe pelo nome e
"Denunciante" no outro lado, "Atualizar", "Carregar mais" e o campo de envio só para quem trata (nunca o DPO, D20) em
denúncia não encerrada, com o aviso "Equipe de apuração"; depois do envio, o detalhe relê o estado do caso e a condição
"mensagem ao denunciante" some (R4, R5). Filtro "Categoria" na caixa com a lista de categorias da API (inclusive
desativadas), na query string (R7). O diálogo de bloqueio da Gestora passa a usar a lista de pessoas bloqueáveis
(Analistas, Gestoras e DPO), com perfis e aviso ao bloquear a si mesma (R8). Tudo pelo cliente gerado já existente (R1).
Simulador com as três rotas, contrato e a mensagem exigida antes de aguardar o denunciante (R9); e2e no simulador e no
teste real da equipe, com a mensagem enviada pela tela (R10).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados; componentes da lib (`LoadingState`, `FormFieldError`,
`FieldErrorLink`, `StaffDateTimePipe`); cliente gerado (`@canal/shared/api/admin/case` e `/reports`); nenhuma
dependência nova

**Storage**: nenhum no navegador; conversa e rascunho em sinais do `MessagesPanel` (rota do detalhe); categorias em
sinais da caixa

**Testing**: Vitest; Playwright no container (só Chromium) com `privacyGuards` e axe, contra o simulador e, no fim, a
API real (`e2e:api`); `npm run test:scripts` para o simulador e o contrato

**Target Platform**: navegadores atuais; backoffice em nginx com CSP por nonce e Trusted Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: uma requisição por ação (mais a releitura do estado depois do envio); conversa comum numa página
(limite 100)

**Constraints**: nenhuma regra de transição, escopo ou encerramento no front (princípio III); texto livre só na memória
da rota; mesmas mensagens da 007 para 404/410; nada de `api:sync` com contrato em andamento; edições pontuais em
arquivos compartilhados (rotas, `server.mjs`, AGENTS, README, docs/tarefas) que outros agentes estão mudando

**Scale/Scope**: 1 painel novo, 1 diálogo ajustado, caixa com 1 filtro, 1 resultado novo na página do detalhe; simulador
com 1 módulo novo, 3 rotas e 2 testes; 1 padrão novo no design system; bundle inicial do backoffice sem crescimento

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda. No backoffice, o texto das mensagens fica fora de URL, título, armazenamento,
      console e notificação; o aviso no campo explica que o denunciante vê só "Equipe de apuração"; nenhuma requisição
      externa.
- [x] II. Navegador: nenhuma mudança em CSP, nginx ou sessão; texto só interpolado.
- [x] III. Fronteira: o campo de envio depende de `reports.treat` e do `closedAt` da API; a condição pendente some pela
      releitura do estado (nada calculado no front); lista de bloqueáveis e de categorias da API; o simulador copia a
      regra só em `tools/`.
- [x] IV. Acessibilidade: lista ordenada, contador, erros anunciados, anúncios de envio/atualização/carga, filtro com
      rótulo, aviso no diálogo; axe e 320 px na aba e na caixa, claro e escuro.
- [x] V. Padrões Angular: standalone, signals, zoneless; cliente gerado em entradas por área; sem tipos à mão.
- [x] VI. Testes: privacidade das mensagens com `trackSensitive` no e2e; DPO sem campo testado; e2e de "tratar
      denúncia" com a mensagem pela tela (simulador e API real).
- [x] VII. Qualidade: lint, lint:rules, unitários, test:scripts, build, check:build, check:styles, api:check e e2e.
- [x] VIII. Simplicidade: só BREP-04, o filtro da BREP-01 e a lista de bloqueáveis; sem busca periódica, sem anexos.

**Depois do design (Phase 1)**

- [x] I. contracts/message-screens.md fixa os anúncios sem trecho de mensagem; título da rota continua fixo.
- [x] II. Sem mudança.
- [x] III. `refresh` usa o detalhe da API; o `BlockDialog` não filtra a lista; categoria desconhecida não é inventada.
- [x] IV. Padrão `CaseMessages` no design system na mesma mudança (R11).
- [x] V. Entradas existentes (R1); nenhum `api:sync` com contrato em andamento.
- [x] VI. Contrato do simulador contra `openapi/admin.json` (R9, R10).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md`.
- [x] VIII. Sem dependência nova.

## Project Structure

### Documentation (this feature)

```text
specs/012-backoffice-report-messages/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── message-screens.md
│   └── mock-messages-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
projects/shared/src/api/
├── admin-case.ts                         # + staff-messages list/send e blockable
└── admin-reports.ts                      # + report-categories list

projects/backoffice/src/app/features/reports/
├── case.types.ts                         # + StaffMessage, MessagesPage, MessageAuthor, BlockableUser
├── case.api.ts / .spec.ts                # + messages, sendMessage, blockable
├── case-messages.ts / .spec.ts           # + classifyMessageError, textos do envio
├── reports.types.ts                      # + ReportCategory, ReportFilters.categoryId
├── reports.api.ts / .spec.ts             # + categories, categoryId na lista
├── report-filters.ts / .spec.ts          # + categoryId (UUID)
├── report-inbox-page.ts / .spec.ts       # + filtro "Categoria"
├── report-detail-page.ts / .spec.ts      # + aba "Mensagens", resultado refresh
└── case/
    ├── case-result.ts                    # + refresh
    ├── messages-panel.ts / .spec.ts      # novo
    └── block-dialog.ts, conflict-dialogs.spec.ts   # blockable, perfis, aviso de si mesma

tools/mock-api/
├── staff-messages.mjs                    # novo
├── staff-messages.test.mjs               # novo
├── staff-messages-contract.test.mjs      # novo
├── case.mjs                              # + 3 rotas
├── case-rules.mjs                        # + REPORTER_MESSAGE
├── case.test.mjs                         # mensagem antes de aguardar
└── reports.mjs                           # + report-categories e conversa semeada

e2e/
├── backoffice/messages.spec.ts           # novo
├── backoffice/reports.spec.ts            # filtro por categoria
├── backoffice/case.spec.ts               # mensagem antes de aguardar; bloqueáveis
└── backoffice-api/users.spec.ts          # mensagem pela tela, categoria, bloqueáveis

docs/design-system/components/CaseMessages/   # padrão novo
docs/tarefas/06-*.md, README.md, AGENTS.md, README.md, docs/validacoes/bundle.md
```

**Structure Decision**: tudo continua em `features/reports` (o detalhe e a caixa); o painel novo em `case/`, ao lado
das notas, que ele espelha. O simulador ganha um módulo por área, ligado por `case.mjs` e `reports.mjs`, sem mexer no
`server.mjs`.

## Complexity Tracking

Nenhuma violação a justificar.
