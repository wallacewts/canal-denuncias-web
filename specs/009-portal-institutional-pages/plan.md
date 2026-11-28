# Implementation Plan: Páginas institucionais do portal

**Branch**: `main` (sem branch de feature) | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-portal-institutional-pages/spec.md`

## Summary

Três telas estáticas do portal, sem API: o aviso de privacidade completo (PINF-02), validado pelo DPO (informado pelo
usuário), com versão, data, índice que leva o foco à seção e os dados da empresa e prazos de retenção vindos de um arquivo de conteúdo com espaços reservados; a ajuda com
perguntas frequentes em acordeão do CDK (PINF-03); e a página não encontrada no lugar do redirecionamento silencioso,
mais a mensagem de indisponibilidade (502, 503 e 504) na etapa de categoria e no envio, sem perder o rascunho (PINF-04).
Tudo em rotas `loadComponent`, texto só por interpolação, estilos só com tokens. O texto do aviso é uma versão de trabalho
para o DPO e o jurídico validarem (`contracts/privacy-notice-text.md`).

## Technical Context

**Language/Version**: TypeScript 6 (strict), Angular 22 (standalone, signals, zoneless, control flow novo)

**Primary Dependencies**: Angular Material 22 e CDK (`CdkAccordion` no chunk da ajuda, research R4; `MatButton`, `MatDialog` já
usados), `@canal/shared` (`PageHeader`, `PortalDatePipe`) e `@canal/shared/http` (`API_CALLER_HANDLES`). Nenhuma
dependência nova.

**Storage**: N/A (conteúdo estático no bundle sob demanda; rascunho continua em memória na rota-pai do envio)

**Testing**: Vitest (unitários de conteúdo, páginas, roteamento e indisponibilidade), `node --test` (simulador),
Playwright no container com `privacyGuards` (rotas, axe claro/escuro, layout 320 px e zoom 200%, fluxos)

**Target Platform**: navegadores atuais (e2e em Chromium; Firefox desativado temporariamente)

**Project Type**: web app (workspace Angular: `projects/portal`, `projects/shared`)

**Performance Goals**: bundle inicial do portal com crescimento ≤ 2 kB (hoje ~418 kB, aviso em 440 kB)

**Constraints**: CSP estrita com Trusted Types (sem `innerHTML`); nenhum valor solto de cor, espaço, raio ou peso
(`check:styles`); nenhuma requisição externa; nada do endereço digitado na página não encontrada

**Scale/Scope**: 3 telas (uma nova, duas reescritas), 2 ajustes no envio, 2 cenários do simulador, 3 padrões novos no
design system

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

- [x] I. Anonimato: nenhuma requisição nova (conteúdo no chunk); a página não encontrada não lê nem mostra o endereço;
      o índice não muda a URL; o texto descreve com fidelidade o que o canal guarda (sem prometer mais do
      que entrega: trilha com hora exata, backups indeterminados).
- [x] II. Navegador: CSP e Trusted Types intactas; todo texto interpolado, sem `innerHTML` nem `bypassSecurityTrust*`.
- [x] III. Fronteira: nenhuma regra de negócio copiada; prazos de retenção vêm do arquivo de conteúdo como texto
      informativo (o front não calcula expurgo); quem decide a indisponibilidade é o status da resposta.
- [x] IV. Acessibilidade: axe em claro e escuro nas três telas e no diálogo; acordeão (botões nativos) por teclado; índice
      navegável; mensagens de indisponibilidade em `role="alert"`; textos com o que aconteceu e o que fazer.
- [x] V. Padrões Angular: standalone, signals, zoneless, `loadComponent` em toda tela nova; nenhuma chamada nova à API;
      `API_CALLER_HANDLES` importado de `@canal/shared/http` (nunca do barril em código sob demanda).
- [x] VI. Testes: teste que falha se a página não encontrada exibir o endereço (unitário e e2e com texto sentinela); teste
      que falha se o aviso for marcado como validado com espaço reservado; e2e da indisponibilidade com o rascunho intacto
      e o envio concluído depois; rotas novas nas guardas de privacidade (`routes.spec.ts`).
- [x] VII. Qualidade: lint, testes, build e `check:build` verdes; bundle inicial medido antes e depois
      (`docs/validacoes/bundle.md`); sem segredo (dados da empresa são públicos, e hoje só espaços reservados).
- [x] VIII. Simplicidade: só o que PINF-02 a PINF-04 pedem; nenhuma dependência nova; conteúdo como dados tipados, sem
      renderizador de Markdown.

**Re-check depois do desenho (Phase 1)**: sem violação. A troca do curinga (`redirectTo` → `loadComponent`) é mudança de
rota do portal: conferida contra I e II (nada do endereço exibido; nenhuma requisição externa).

## Project Structure

### Documentation (this feature)

```text
specs/009-portal-institutional-pages/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── privacy-notice-text.md   # texto de trabalho do aviso, para o DPO
│   ├── help-faq-text.md         # perguntas e respostas da ajuda
│   └── ui-contracts.md          # rotas, textos conferidos e cenários do simulador
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
projects/portal/src/app/
├── app.routes.ts                                  # curinga → NotFoundPage (edição pontual; arquivo compartilhado)
└── features/
    ├── privacy/
    │   ├── privacy-notice.content.ts              # NOVO: dados, seções, espaços reservados
    │   ├── privacy-notice.content.spec.ts         # NOVO: trava de validação e seções obrigatórias
    │   ├── privacy-notice-content.ts              # reescrito: renderiza versão, faixa, índice e seções
    │   ├── privacy-notice-content.spec.ts         # NOVO
    │   ├── privacy-notice-dialog.ts               # sem índice no diálogo
    │   └── privacy-notice-page.ts                 # índice ligado
    ├── help/
    │   ├── help.content.ts                        # NOVO
    │   ├── help.content.spec.ts                   # NOVO
    │   ├── help-page.ts                           # reescrito: acordeão
    │   └── help-page.spec.ts                      # NOVO
    ├── not-found/
    │   ├── not-found-page.ts                      # NOVO
    │   └── not-found-page.spec.ts                 # NOVO (inclui roteamento do curinga e /nova-denuncia/xyz)
    └── new-report/
        ├── service-unavailable.ts                 # NOVO: 502/503/504
        ├── service-unavailable.spec.ts            # NOVO
        ├── report-submission.api.ts               # categorias com API_CALLER_HANDLES; SUBMIT_HANDLED_STATUSES
        ├── review-page.ts / .spec.ts              # falha 'unavailable'
        └── steps/category-step.ts / .spec.ts      # estado 'unavailable'

tools/mock-api/server.mjs, server.test.mjs         # categories/submit: unavailable (edição pontual)
e2e/support/mock-api.ts                            # tipos dos cenários (edição pontual)
e2e/portal/routes.ts                               # rota desconhecida na lista (rotas, a11y, layout)
e2e/portal/institutional.spec.ts                   # NOVO: aviso, diálogo, ajuda por teclado, 404 sem endereço
e2e/portal/new-report-draft.spec.ts                # indisponível na categoria e no envio
e2e/portal/a11y.spec.ts                            # diálogo do aviso já coberto; ajuda com painéis abertos

docs/design-system/README.md                       # voz: linha "Canal indisponível"; componentes novos
docs/design-system/components/PrivacyNotice/       # NOVO README + preview
docs/design-system/components/FaqAccordion/        # NOVO README + preview
docs/design-system/components/NotFound/            # NOVO README + preview
docs/validacoes/aviso-de-privacidade.md            # NOVO: pendência do DPO, checklist de validação
docs/validacoes/bundle.md                          # medição antes/depois
docs/tarefas/04-portal-paginas-institucionais.md   # critérios (edição pontual)
README.md, AGENTS.md                               # telas e regra do conteúdo (edições pontuais)
```

**Structure Decision**: tudo dentro de `projects/portal` (telas do portal; nada vai para a lib, porque o backoffice não usa
essas telas). O arquivo de conteúdo fica junto da tela que o usa. As áreas `features/tracking` (outra feature em andamento)
e a tabela compartilhada de mensagens (`projects/shared/src/lib/http/error-messages.ts`) não são tocadas.

## Decisões principais (detalhe em research.md)

1. **Conteúdo como dados tipados no bundle sob demanda** (R1): versão, data, estado, dados da empresa e prazos em
   `privacy-notice.content.ts`; seções como trechos de texto e referências a campos; renderização só por interpolação.
2. **Espaços reservados visíveis e pendência listada** (R2): `null` aparece como `[a preencher: …]` no par de atenção;
   `pendingFields()` lista os campos que faltam (teste fixa a lista; não trava `validated` nem o build). Texto entregue
   `validated`; a faixa "Versão para validação do DPO" só volta se o estado voltar a `for-dpo-review`.
   2a. **Índice com botões** (A1 do analyze): cada botão rola até o `h2` da seção e põe o foco nele (`tabindex="-1"`), sem
   `anchorScrolling` global e sem mudar a URL.
3. **Prazos de retenção sem valor inventado** (R3): começam como espaço reservado; `quickstart.md` diz onde conferir e que o
   arquivo muda junto com a configuração do backoffice.
4. **Acordeão do CDK com botões nativos** (R4, revisto na implementação para não levar o `FocusKeyManager` ao bundle
   inicial), todos fechados, vários abertos ao mesmo tempo.
5. **Página não encontrada pelo curinga** (R5, R6), sem ler o endereço; `/nova-denuncia/<x>` cai no mesmo curinga.
6. **Indisponibilidade tratada na tela, só no envio** (R7): 502/503/504 em `API_CALLER_HANDLES` nas categorias e no envio,
   com mensagem própria e o rascunho intacto; tabela compartilhada e acompanhamento sem mudança nesta feature.
7. **Simulador** (R8): `categories` e `submit` ganham `unavailable` (503 sem `code`).

## Coordenação com as features em andamento

- `app.routes.ts`, `tools/mock-api/server.mjs`, `e2e/support/mock-api.ts`, `README.md`, `AGENTS.md`, `docs/tarefas/*` e o
  README do design system são compartilhados: reler logo antes de editar e fazer só edições pontuais.
- Nada em `features/tracking/`. Todo e2e pela trava `web-e2e.lock`; todo commit pela trava `web-git.lock`, com `git add` de
  caminhos explícitos.
- `.specify/feature.json` e o `CLAUDE.md` continuam apontando para a feature 008 enquanto ela está em implementação; a
  atualização do contexto do agente (hook opcional `speckit.agent-context.update`) fica para depois que a 008 terminar.

## Complexity Tracking

Sem violações.
