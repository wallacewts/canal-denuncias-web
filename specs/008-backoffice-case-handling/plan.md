# Implementation Plan: Tratativa do caso no backoffice

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/008-backoffice-case-handling/spec.md`

## Summary

Telas de tratativa do caso no backoffice: mudança de status pela lista `allowedTransitions` da API (BCASE-04), fila de
triagem com "Iniciar triagem" (BCASE-01), atribuição (BCASE-02), prioridade (BCASE-03), conflito de interesse com a
volta para a caixa (BCASE-06 e BREP-06), notas internas (BCASE-05) e linha do tempo (BREP-03). As rotas existem na API
(feature 011) e já estão no `openapi/admin.json` e no cliente gerado (commit `5a2bdab`, feito no setup desta feature),
então tudo usa o cliente gerado numa entrada nova, `@canal/shared/api/admin/case` (research R1). O detalhe ganha o bloco
"Tratativa" e abas (Relato, Notas internas, Linha do tempo e, para a Gestora, Conflitos de interesse), com notas, linha
do tempo e bloqueios buscados só quando a aba abre (R6). Cada escrita devolve o estado do caso, aplicado sobre o detalhe
sem buscar o relato de novo (R2); toda transição passa por um diálogo que pede os campos de `requires`, mostra `unmet`
com texto (genérico para códigos desconhecidos) e envia sempre o `from` (R3, R4). Os controles dependem só das
habilidades do `/me`, da lista de transições e do `closedAt` (R7). A fila de triagem substitui o placeholder de
`/triagem`, com a tabela da caixa extraída para um componente comum (R13). Simulador com as 12 rotas e teste de
contrato (R15); e2e contra a API real dentro do teste da equipe, reaproveitando a Gestora já logada e sem entrada nova
(R16).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados (dialog, tabs, radio, button, form field, select nativo);
componentes da lib (`PageHeader`, `StatusChip`, `EmptyState`, `LoadingState`, `ConfirmDialog`, `FormFieldError`,
`NotificationService`, `ScreenState`, `StaffDateTimePipe`); cliente gerado `@canal/shared/api/admin/case` (entrada nova)
e `/reports`; nenhuma dependência nova

**Storage**: nenhum no navegador; detalhe no `ReportDetailState` da rota (como na 007); notas, linha do tempo, bloqueios
e elegíveis em sinais dos painéis e diálogos da rota do detalhe (data-model.md)

**Testing**: Vitest (unitários), Playwright no container oficial com `privacyGuards` e axe, só no Chromium, contra o
simulador (`npm run e2e`) e contra a API real (`npm run e2e:api`, só no fim da implementação); testes do simulador e de
contrato (`npm run test:scripts`)

**Target Platform**: navegadores atuais (Chromium nos e2e), backoffice servido por nginx com CSP por nonce e Trusted
Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: triagem de uma recebida (iniciar, priorizar, atribuir, encaminhar) em menos de 1 minuto
(SC-001); uma única requisição por ação

**Constraints**: nenhuma tabela de transições, regra de escopo, prazo ou elegibilidade no front (princípio III); texto
livre (justificativa, nota, motivo) só em memória da rota; mesmas mensagens da 007 para 404/410; nenhuma requisição
externa; CSP e Trusted Types intactas; nenhuma entrada nova da Administradora no e2e real

**Scale/Scope**: 1 tela nova (fila, substitui placeholder), detalhe estendido, 1 componente extraído (`ReportTable`), 4
diálogos, 3 painéis, 1 serviço de API, 1 entrada nova da lib, rótulos e mensagens; simulador com 1 módulo novo e 1
teste de contrato; bundle inicial do backoffice sem crescimento (hoje 392,28 kB, aviso em 700 kB)

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda. No backoffice, justificativa, nota e motivo ficam fora de URL, título,
      armazenamento, console e notificação; a URL continua só com o id interno; nenhuma requisição externa. A linha do
      tempo mostra o denunciante só como "Denunciante".
- [x] II. Navegador: nenhuma mudança em CSP, nginx ou sessão; todo texto interpolado (sem `innerHTML`).
- [x] III. Fronteira: as ações de status vêm de `allowedTransitions`; elegíveis de `/assignable-users`; "encerrada" de
      `closedAt`; os controles dependem das habilidades do `/me`; a API decide tudo (403/404/409). A única ação sem
      `allowedTransitions` é o "Iniciar triagem" da fila (R13), que só envia o pedido e trata a recusa: não reproduz
      regra, porque a rota já exige `reports.triage` e o resultado é da API.
- [x] IV. Acessibilidade: diálogos com título e foco, campos com contador e erro anunciado, ação indisponível com
      motivo em texto, abas por teclado, anúncios de cada mudança; axe, 320 px e zoom de 200% na fila e no detalhe (com
      as abas e os diálogos), claro e escuro.
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent`; cliente gerado em entrada por área, sem tipos
      à mão; o portal não importa nada disto.
- [x] VI. Testes: texto livre fora de URL/título/armazenamento/console com teste que falha (`trackSensitive`); descarte
      ao declarar conflito testado; e2e de "tratar denúncia" (fluxo do MVP) contra o simulador e a API real.
- [x] VII. Qualidade: lint, testes, build, `check:build`, `check:styles`, `api:check` e e2e verdes; bundle medido.
- [x] VIII. Simplicidade: só BCASE-01 a 06, BREP-03 e o resto da BREP-06; nada de mensagens, anexos, legal hold ou
      prazo de resposta vencido; sem dependência nova.

**Depois do design (Phase 1)**

- [x] I. contracts/case-screens.md fixa os textos das notificações (sem protocolo nem trecho) e o título fixo; o teste
      de privacidade rastreia justificativa, nota e motivo.
- [x] II. Sem mudança.
- [x] III. Rótulos de ação só traduzem `to` (e `from` para o verbo de retomar, R3); `unmet` desconhecido tem texto
      genérico; o simulador tem uma tabela de transições própria, só em `tools/` (o lint impede os apps de importar).
- [x] IV. Padrões `CaseActions`, `CaseTimeline` e `InternalNotes` entram no design system na mesma mudança (R17).
- [x] V. Entrada `@canal/shared/api/admin/case` (R1); o 204 do bloqueio, que o gerador não tipa, é lido do status da
      resposta gerada, sem tipo escrito à mão (R10).
- [x] VI. Teste de contrato do simulador contra `openapi/admin.json` (R15).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md` (R18).
- [x] VIII. Sem dependência nova.

## Project Structure

### Documentation (this feature)

```text
specs/008-backoffice-case-handling/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── case-screens.md
│   └── mock-case-api.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
projects/shared/src/api/
└── admin-case.ts                          # entrada @canal/shared/api/admin/case (novo)
tsconfig.json                              # caminho da entrada nova

projects/backoffice/src/app/features/reports/
├── case.types.ts                          # tipos derivados do cliente gerado (novo)
├── case.api.ts / .spec.ts                 # transition, assign, unassign, assignable, priority, blocks, notes, history (novo)
├── case-state.ts / .spec.ts               # applyCaseState (novo)
├── case-labels.ts / .spec.ts              # rótulos de ação, unmet, eventos e autores (novo)
├── case-messages.ts / .spec.ts            # códigos de erro → mensagens (novo)
├── report-table.ts / .spec.ts             # tabela extraída da caixa, com coluna de ação opcional (novo)
├── report-inbox-page.ts                   # passa a usar ReportTable (mesmo DOM)
├── report-detail-page.ts / .spec.ts       # bloco da tratativa, abas, saída por conflito
└── case/
    ├── case-actions.ts / .spec.ts         # bloco "Tratativa": dl, status, responsável, prioridade, conflito
    ├── transition-dialog.ts / .spec.ts
    ├── assignee-dialog.ts / .spec.ts
    ├── self-conflict-dialog.ts / .spec.ts
    ├── block-dialog.ts / .spec.ts
    ├── notes-panel.ts / .spec.ts
    ├── history-panel.ts / .spec.ts
    └── conflicts-panel.ts / .spec.ts

projects/backoffice/src/app/features/triage/
└── triage-page.ts / .spec.ts              # substitui o placeholder

tools/mock-api/
├── case.mjs                               # rotas da gestão do caso (novo)
├── case.test.mjs                          # comportamento do simulador (novo)
├── case-contract.test.mjs                 # contra openapi/admin.json (novo)
├── reports.mjs                            # detalhe com allowedTransitions reais; bloqueio some da caixa
├── auth.mjs                               # segunda Analista
└── server.mjs                             # liga case.mjs

e2e/
├── support/mock-api.ts                    # cenários caseWrite, notes, unmet
├── backoffice/case.spec.ts                # tratativa no simulador (novo)
├── backoffice/triage.spec.ts              # fila no simulador (novo)
├── backoffice/routes.ts                   # fila deixa de ser placeholder; detalhe com abas (a11y e layout)
└── backoffice-api/users.spec.ts           # caso completo e conflito com a Gestora já logada

docs/design-system/components/{CaseActions,CaseTimeline,InternalNotes}/  # padrões novos com preview
docs/tarefas/06-*.md, 07-*.md, README.md   # critérios marcados, pontos em aberto 4 e 5 resolvidos
docs/validacoes/tratativa.md, bundle.md    # e2e real e medição
AGENTS.md                                  # regras da tratativa
```

**Structure Decision**: a tratativa vive na pasta `features/reports` (o detalhe é a tela dela), com os diálogos e
painéis em `features/reports/case/`; a fila fica em `features/triage`, que já tem a rota. A lib ganha só a entrada do
cliente gerado. O simulador segue o padrão de `reports.mjs` (módulo por área ligado ao `auth.mjs`).

## Complexity Tracking

Nenhuma violação a justificar.
