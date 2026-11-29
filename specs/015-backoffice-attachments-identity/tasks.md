---
description: 'Tarefas da feature 015: anexos e identidade do denunciante no backoffice'
---

# Tasks: Anexos e identidade do denunciante no backoffice

**Input**: Design documents from `specs/015-backoffice-attachments-identity/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`screens.md`, `mock-api.md`),
quickstart.md

**Tests**: obrigatórios para as regras de privacidade e permissão (constituição, princípio VI), escritos antes da
implementação e vistos falhando; unitários de serviço, utilitários, painéis, diálogos e páginas; e2e no simulador e na
API real (FR-023).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes)
- `REPORTS/` = `projects/backoffice/src/app/features/reports/`; `CASE/` = `REPORTS/case/`;
  `IDENTITY/` = `projects/backoffice/src/app/features/identity/`

> Nenhum `api:sync` nesta feature. Antes da Phase 2, conferir que o commit do cliente com
> `reveal-requests-controller-*` e `reveal-decisions-controller-*` (agente "ajustes") já entrou
> (`git log --oneline -- projects/shared/src/lib/api/generated`); senão, esperar (até 60 minutos).

---

## Phase 1: Setup

- [ ] T001 Entradas do cliente gerado: `projects/shared/src/api/admin-attachments.ts` (3 funções de anexos) e
      `projects/shared/src/api/admin-identity.ts` (6 de revelação), com os caminhos em `tsconfig.json` (edição pontual,
      relida antes) (R1)
- [ ] T002 [P] Teste de `downloadFile` em `projects/shared/src/lib/files/blob-file.spec.ts` (âncora com `download`, URL
      liberada depois); `blob-file.ts`, `downloadTextFile` passando a usá-lo e exportado em
      `projects/shared/src/files.ts` (reutilizar utilitário equivalente se o agente do portal já tiver criado) (R5)

## Phase 2: Foundational

### Testes (antes, vendo falhar)

- [ ] T003 [P] Testes do simulador de anexos em `tools/mock-api/staff-attachments.test.mjs` (contracts/mock-api.md):
      habilidade e escopo (DPO lê e baixa, não envia; Analista não atribuída 404; expurgada 410), semeados, download
      com `Content-Disposition` e `octet-stream`, 404 do anexo, envio multipart (tipo pelo conteúdo, vazio, > 10 MiB,
      encerrada, limite, sem `file`), cada cenário de `attachmentUpload` e `attachments`
- [ ] T004 [P] Testes do simulador de identidade em `tools/mock-api/identity.test.mjs`: denúncias 3/6/10, pedido
      (50–2.000, sem identificação, pendente), lista da denúncia (mais recentes primeiro, `requestedByMe`), fila
      (filtro, cursor, `canDecide`, só `identity.approve`), quatro olhos (403), já decidido (409), identidade (só quem
      pediu, não aprovado, janela vencida vira `EXPIRED`), `Date` do relógio simulado, cenários `revealQueue`,
      `revealWindowSeconds`, `identityService`
- [ ] T005 [P] Contrato em `tools/mock-api/attachments-identity-contract.test.mjs`: respostas e erros das 9 rotas contra
      `openapi/admin.json` (`schema.mjs`)
- [ ] T006 [P] Testes de `REPORTS/attachments.api.spec.ts` (URLs, multipart sem `messageId`, `responseType` blob,
      `API_CALLER_HANDLES`) e `REPORTS/attachment-messages.spec.ts` (rótulos de tipo com genérico, tamanho legível,
      `validateStaffFile`, `classifyUploadError` para cada linha da tabela de R6)
- [ ] T007 [P] Testes de `IDENTITY/identity.api.spec.ts` (URLs, corpo, `serverNow` do `Date`, filtro e cursor da fila,
      `API_CALLER_HANDLES`) e `IDENTITY/identity-messages.spec.ts` (`identityView`, rótulos de status, tempo restante,
      `classifyRequestError`, `classifyRevealError`, `classifyDecisionError`)

### Implementação

- [ ] T008 Simulador: `tools/mock-api/staff-attachments.mjs`, `tools/mock-api/identity.mjs`, ligação no começo de
      `handleCase` em `tools/mock-api/case.mjs` e `hasIdentity` em 3, 6 e 10 em `tools/mock-api/reports.mjs` (R13); T003
      a T005 verdes
- [ ] T009 [P] Tipos, serviço e utilitários de anexos: `REPORTS/attachments.types.ts`, `REPORTS/attachments.api.ts`,
      `REPORTS/attachment-messages.ts` (R2 a R6); T006 verde
- [ ] T010 [P] Tipos, serviço e utilitários de identidade: `IDENTITY/identity.types.ts`, `IDENTITY/identity.api.ts`,
      `IDENTITY/identity-messages.ts`, `IDENTITY/identity.testing.ts` (R2, R3, R7 a R11); T007 verde
- [ ] T011 `e2e/support/mock-api.ts`: tipos dos cenários novos (edição pontual)

## Phase 3: User Story 1 - Anexos (P1) 🎯 MVP

- [ ] T012 [P] [US1] Testes de `CASE/attachments-panel.spec.ts`: carga só com a aba ativa, itens (tipo, tamanho, quem
      enviou, mensagem), aviso do antivírus, vazia, erro, download (nome da lista, uma vez por clique, 404 relê, 410
      `gone`), envio só com `canWrite` e não encerrada, validação local, envio aceito (item no fim, anúncio), cada
      recusa, encerrada (`refresh`, sem novo envio), clique duplo
- [ ] T013 [P] [US1] Testes em `REPORTS/report-detail-page.spec.ts`: aba "Anexos" na terceira posição, `canWrite` por
      `reports.treat`, índices de "Notas internas", "Linha do tempo" e "Conflitos" com e sem a aba "Identidade"
- [ ] T014 [US1] `CASE/attachments-panel.ts` e a aba em `REPORTS/report-detail-page.ts` com índices calculados (R4 a
      R6); T012 e T013 verdes
- [ ] T015 [US1] e2e `e2e/backoffice/attachments.spec.ts`: lista, download (evento de download com o nome), envio de um
      PDF de 1,5 MB pelo nginx (US4), validação local (tipo e vazio), recusas (infectado, tipo, limite, antivírus fora),
      DPO sem envio, encerrada, privacidade, axe claro/escuro e 320 px

## Phase 4: User Story 2 - Pedido e identidade (P1)

- [ ] T016 [P] [US2] Testes de `IDENTITY/identity-panel.spec.ts`: carga só com a aba ativa; estados pendente (meu e de
      outra pessoa), aprovado em vigor, livre; validação 50–2.000; envio (status pendente, anúncio); recusas do pedido
      (409 pendente relê, sem identificação, 400 mantém o texto, 404/410 `gone`); "Mostrar identidade" só no clique, uma
      busca no duplo clique, contagem pela hora da API, identidade some no fim da janela (com anúncio e releitura), com
      `active` falso e na destruição; recusas da identidade (403 expirado/não aprovado, 404, 503, 410); nada da
      identidade no anúncio
- [ ] T017 [P] [US2] Testes em `REPORTS/report-detail-page.spec.ts`: aba "Identidade" só com `hasIdentity` e
      `identity.request`; DPO sem a aba e com o aviso do relato
- [ ] T018 [US2] `IDENTITY/identity-panel.ts` e a aba em `REPORTS/report-detail-page.ts` (R7 a R9); T016 e T017 verdes

## Phase 5: User Story 3 - Fila e decisão do DPO (P1)

- [ ] T019 [P] [US3] Testes de `IDENTITY/reveal-queue-filters.spec.ts` (status da query string, valor inválido
      ignorado) e `IDENTITY/reveal-dialogs.spec.ts` (aprovação com a janela dos parâmetros e sem eles; rejeição;
      confirmação e "Voltar")
- [ ] T020 [P] [US3] Testes de `IDENTITY/reveal-queue-page.spec.ts`: carga, filtro grava a URL e recarrega, itens,
      "Ver justificativa" (justificativa nula), botões só com `canDecide`, aprovar/rejeitar aplicam a resposta sem reler,
      409 relê com aviso, 403 esconde os botões, 404/410 relê, "Carregar mais", cursor recusado, vazia, erro, clique
      duplo
- [ ] T021 [US3] `IDENTITY/reveal-queue-filters.ts`, `IDENTITY/approve-reveal-dialog.ts`,
      `IDENTITY/reject-reveal-dialog.ts`, `IDENTITY/reveal-queue-page.ts` e a rota `identidade/pedidos` em
      `projects/backoffice/src/app/app.routes.ts` (edição pontual) (R10, R11); T019 e T020 verdes
- [ ] T022 [US2] [US3] e2e `e2e/backoffice/identity.spec.ts`: Gestora pede (justificativa curta recusada), vê pendente;
      DPO pelo menu, filtra, abre a justificativa, aprova (janela no diálogo) e rejeita; Gestora mostra a identidade na
      denúncia 10, troca de aba e ela some; janela curta (`revealWindowSeconds`) some sozinha com o anúncio; menu sem a
      fila e rota negada para a Gestora; privacidade com `trackSensitive` (nome revelado e justificativa); axe
      claro/escuro e 320 px na aba, na fila e no diálogo

## Phase 6: User Story 4 - Proxy (P2)

- [ ] T023 [P] [US4] Teste estático `scripts/proxy-config.test.mjs`: location de anexos com `client_max_body_size 11m`,
      `proxy_request_buffering off` e `proxy_read_timeout 60s`, nenhum `client_max_body_size` fora dela, cabeçalhos do
      proxy repetidos na location, CSP igual, proxy de dev com 60 s e sem limite de corpo
- [ ] T024 [US4] `docker/nginx/backoffice.conf.template` e `docker/dev/proxy.backoffice.mjs` (R12); decisão em
      `docs/validacoes/anexos-identidade.md`; T023 verde; o envio de 1,5 MB do T015 passa pelo nginx

## Phase 7: Polish

- [ ] T025 [P] Design system: `docs/design-system/components/Attachments/` e `IdentityReveal/` (README e preview) e a
      lista do README do design system (edição pontual) (R15)
- [ ] T026 [P] Documentação: `AGENTS.md`, `README.md`, `docs/tarefas/06-backoffice-caixa-e-detalhe.md` (BREP-05 com a
      varredura ajustada ao contrato), `docs/tarefas/08-backoffice-identidade.md` (BIDV-01 a 04, divergências do
      contrato), `docs/tarefas/README.md`; edições pontuais, relidas antes
- [ ] T027 Checagens em separado: lint, lint:rules, unitários, test:scripts, build, check:build (bundle em
      `docs/validacoes/bundle.md`), check:styles, api:check e e2e no simulador (com a trava)
- [ ] T028 e2e real em `e2e/backoffice-api/users.spec.ts`: DPO cadastrado pela Administradora e primeiro acesso num
      terceiro contexto; denúncia com `identity` pela rota pública do portal; a Gestora envia um PDF pela aba "Anexos",
      o baixa e pede a revelação; o DPO aprova pela fila; a Gestora mostra a identidade e a vê sumir ao trocar de aba;
      DPO desativado no fim e no `finally`; rodar uma vez no fim com o comando da trava e registrar em
      `docs/validacoes/anexos-identidade.md` (R14)

## Dependencies

Setup → Foundational → US1, US2, US3, US4 (independentes entre si; US2 e US3 compartilham `features/identity` da
Foundational) → Polish. T013/T014 e T017/T018 mexem no mesmo `report-detail-page.ts` (em sequência). T022 depende de
T018 e T021. T015 confirma o T024 (envio de 1,5 MB pelo nginx).

## Parallel Execution

- Foundational: T003, T004, T005, T006 e T007 em paralelo; depois T008, T009 e T010 em paralelo.
- US1, US3 e US4 em paralelo (arquivos diferentes); US2 depois da US1 por causa do `report-detail-page.ts`.

## Implementation Strategy

MVP = US1 (anexos). Depois US2 + US3 juntas (o fluxo de revelação só fecha com as duas) e US4 antes do e2e de anexos
pelo nginx. Commits por fase, com pathspec explícito.
