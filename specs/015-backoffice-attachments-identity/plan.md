# Implementation Plan: Anexos e identidade do denunciante no backoffice

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/015-backoffice-attachments-identity/spec.md`

## Summary

Aba "Anexos" no detalhe (BREP-05): lista dos arquivos guardados (só limpos, aviso fixo do antivírus), download por
`Blob` com o nome da lista e envio da equipe (interno, só para quem trata a denúncia aberta), com validação local e
mensagem própria para cada recusa do contrato (R4 a R6). Aba "Identidade" (BIDV-01 e BIDV-04) só com `hasIdentity` e
`identity.request`: pedido com justificativa, status dos pedidos, "Mostrar identidade" só para quem pediu dentro da
janela, com contagem pela hora da API, e a identidade sumindo da tela e da memória no fim da janela, na troca de aba, na
saída e no encerramento (R7 a R9). Rota nova "Pedidos de identidade" para o DPO (BIDV-02 e BIDV-03): fila com filtro na
URL, justificativa ao abrir, aprovar com a janela no diálogo e rejeitar, botões só com `canDecide` (R10, R11). nginx do
backoffice aceitando 11 MB só na rota de anexos, proxy de dev com o mesmo tempo, CSP sem mudança (R12). Simulador com as
nove rotas e contrato (R13); e2e no simulador e no teste real da equipe (R14).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados; componentes da lib (`LoadingState`, `FormFieldError`,
`FieldErrorLink`, `StaffDateTimePipe`, `ConfirmDialog` se existir no padrão); cliente gerado (entradas novas
`@canal/shared/api/admin/attachments` e `/identity`; `/settings` para a janela); nenhuma dependência nova

**Storage**: nenhum no navegador; anexos, pedidos e identidade em sinais dos painéis da rota do detalhe; fila em sinais
da página da fila; o arquivo baixado vira um `Blob` local liberado logo depois

**Testing**: Vitest; Playwright no container (só Chromium) com `privacyGuards` e axe, contra o simulador e, no fim, a
API real (`e2e:api`); `npm run test:scripts` para o simulador, o contrato e a configuração dos proxies

**Target Platform**: navegadores atuais; backoffice em nginx com CSP por nonce e Trusted Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: uma requisição por ação; envio de até 10 MB com 60 s de espera no proxy

**Constraints**: nenhuma regra de quatro olhos, janela ou escopo no front além do que a API informa (`canDecide`,
`requestedByMe`, `expiresAt`, `hasIdentity`, `closedAt`); identidade só na memória do painel; nada de `api:sync` (o
cliente com a identidade vem do commit do agente "ajustes"); edições pontuais em arquivos compartilhados (`tsconfig.json`,
rotas, `case.mjs`, AGENTS, README, docs/tarefas, `users.spec.ts`, `files.ts`) que outros agentes estão mudando

**Scale/Scope**: 2 painéis novos no detalhe, 1 página nova com 2 diálogos, 2 serviços, 2 entradas do cliente, 1
utilitário de download na lib; simulador com 2 módulos, 9 rotas e 3 testes; nginx e proxy de dev; 2 padrões no design
system; bundle inicial do backoffice sem crescimento

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: o portal não muda. A identidade revelada, a justificativa e os anexos ficam fora de URL, título,
      armazenamento, console, anúncio e notificação; nenhuma requisição externa.
- [x] II. Navegador: a CSP não muda; o download usa `Blob` + âncora (`connect-src 'self'`, sem sink de Trusted Types);
      textos só interpolados. A mudança do nginx (limite de corpo só na rota de anexos) é conferida contra os princípios
      I e II e registrada.
- [x] III. Fronteira: botões só por permissões do `/me`, `canDecide`, `requestedByMe`, `hasIdentity` e `closedAt`; a
      janela vem de `expiresAt` e do parâmetro da API; a validação local do arquivo é só conveniência (a API confere o
      conteúdo).
- [x] IV. Acessibilidade: listas com rótulo, campos com contador e erro anunciado, anúncios das ações, `role="timer"`
      sem anúncio por segundo, confirmações com a consequência; axe e 320 px nas abas, na fila e nos diálogos, claro e
      escuro.
- [x] V. Padrões Angular: standalone, signals, zoneless; cliente gerado em entradas por área; rota nova com
      `loadComponent`; sem tipos à mão.
- [x] VI. Testes: privacidade da identidade e da justificativa com `trackSensitive` no e2e; identidade some (unitário e
      e2e); DPO sem envio e sem aba; quem pede sem botões de decisão.
- [x] VII. Qualidade: lint, lint:rules, unitários, test:scripts, build, check:build, check:styles, api:check e e2e; bundle
      registrado.
- [x] VIII. Simplicidade: só BREP-05, BIDV-01 a 04 e o proxy; sem anexos ligados a mensagem, sem prévia, sem notificação;
      nenhuma dependência nova.

**Depois do design (Phase 1)**

- [x] I. contracts/screens.md fixa os anúncios sem nome de pessoa revelada nem justificativa; título das rotas fixo.
- [x] II. R12: só a location de anexos muda; teste estático prova a CSP igual.
- [x] III. R7/R10: estados da aba e botões derivados só da resposta; o simulador copia a regra só em `tools/`.
- [x] IV. Padrões `Attachments` e `IdentityReveal` no design system na mesma mudança (R15).
- [x] V. Entradas novas (R1); nenhum `api:sync` nesta feature.
- [x] VI. Contrato do simulador contra `openapi/admin.json` (R13).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md`.
- [x] VIII. Sem dependência nova; `downloadFile` generaliza o utilitário existente.

## Project Structure

### Documentation (this feature)

```text
specs/015-backoffice-attachments-identity/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── screens.md
│   └── mock-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
tsconfig.json                                   # + 2 caminhos de entrada
projects/shared/src/
├── api/admin-attachments.ts                    # novo
├── api/admin-identity.ts                       # novo
├── files.ts                                    # + downloadFile
└── lib/files/blob-file.ts / .spec.ts           # novo (downloadFile; downloadTextFile passa a usá-lo)

projects/backoffice/src/app/
├── app.routes.ts                               # + identidade/pedidos
├── features/reports/
│   ├── attachments.types.ts / attachments.api.ts / .spec.ts
│   ├── attachment-messages.ts / .spec.ts       # rótulos, tamanho, validação, classifyUploadError
│   ├── report-detail-page.ts / .spec.ts        # + abas Anexos e Identidade, índices calculados
│   └── case/attachments-panel.ts / .spec.ts    # novo
└── features/identity/
    ├── identity.types.ts / identity.api.ts / .spec.ts
    ├── identity-messages.ts / .spec.ts         # status, tempo restante, classificadores
    ├── identity-panel.ts / .spec.ts            # aba do detalhe
    ├── reveal-queue-page.ts / .spec.ts         # fila do DPO
    ├── reveal-queue-filters.ts / .spec.ts
    ├── approve-reveal-dialog.ts / reject-reveal-dialog.ts / reveal-dialogs.spec.ts
    └── identity.testing.ts

docker/nginx/backoffice.conf.template           # location de anexos
docker/dev/proxy.backoffice.mjs                 # timeout de 60 s
scripts/proxy-config.test.mjs                   # novo

tools/mock-api/
├── staff-attachments.mjs / .test.mjs           # novo
├── identity.mjs / .test.mjs                    # novo
├── attachments-identity-contract.test.mjs      # novo
├── case.mjs                                    # liga os dois módulos
└── reports.mjs                                 # hasIdentity em 3, 6 e 10

e2e/
├── backoffice/attachments.spec.ts              # novo
├── backoffice/identity.spec.ts                 # novo
├── support/mock-api.ts                         # tipos dos cenários (edição pontual)
└── backoffice-api/users.spec.ts                # DPO, anexos e revelação reais

docs/design-system/components/Attachments/, IdentityReveal/   # padrões novos
docs/validacoes/anexos-identidade.md, bundle.md
docs/tarefas/06-*.md, 08-*.md, README.md, AGENTS.md, README.md
```

**Structure Decision**: anexos ficam em `features/reports` (só o detalhe usa); a identidade ganha `features/identity`,
compartilhada pela aba do detalhe e pela fila. O simulador ganha um módulo por área, ligado por `case.mjs`, sem mexer no
`server.mjs`.

## Complexity Tracking

Nenhuma violação a justificar. A mudança de nginx (princípio II, revisão obrigatória) amplia o limite de corpo só na
rota de anexos do backoffice e está registrada em R12 e `docs/validacoes/anexos-identidade.md`.
