---
description: 'Tarefas da feature 014: anexos e identificação opcional no portal'
---

# Tasks: Anexos e identificação opcional no portal

**Input**: Design documents from `specs/014-portal-attachments-identity/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (`attachment-screens.md`,
`mock-attachments-api.md`), quickstart.md

**Tests**: obrigatórios para as regras de privacidade (constituição, princípio VI), escritos antes da implementação e
vistos falhando; unitários de regras, erros, modelo, serviços, componentes e páginas; e2e no simulador e na API real
(FR-026).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes)
- `PORTAL/` = `projects/portal/src/app/features/`; `ATT/` = `PORTAL/attachments/`; `NEW/` = `PORTAL/new-report/`;
  `TRK/` = `PORTAL/tracking/`

> Nenhum `api:sync` nesta feature: as funções de anexos já estão geradas (41d9e78); o `identity` do envio entra pelo
> commit do agente dos ajustes, conferido antes da implementação (`git log -- projects/shared/src/lib/api/generated`).

---

## Phase 1: Setup

- [x] T001 Entrada `@canal/shared/api/public/attachments` em `projects/shared/src/api/public-attachments.ts` (upload,
      list, content) e o caminho no `tsconfig.json` (R3)

## Phase 2: Foundational (bloqueia as histórias)

### Testes (antes, vendo falhar)

- [x] T002 [P] `projects/shared/src/lib/http/credentials.interceptor.spec.ts`: `REPORTER_BEARER` no contexto vence a
      `ReporterSession` só nas rotas de `bearerFor`; fora delas, nenhum Bearer; sem contexto, comportamento atual (R2)
- [x] T003 [P] `projects/shared/src/lib/files/blob-file.spec.ts`: `downloadFile` cria a âncora com `download`,
      clica e libera a URL depois (R6)
- [x] T004 [P] `ATT/attachment-rules.spec.ts` (tipo por extensão ou `file.type`, vazio, 10 MiB aceito e +1 recusado,
      limite de 5, tamanho legível) e `ATT/attachment-errors.spec.ts` (todas as linhas da tabela R5, `details.max`,
      `Retry-After`, 413 sem corpo, falha desconhecida) (R4, R5)
- [x] T005 [P] `ATT/attachment.model.spec.ts` (chaves exatas, id/`messageId` de 22, `mimeType` e `author` do contrato,
      `sizeBytes`, `sentOn`) e `ATT/attachments.api.spec.ts` (multipart com `file` e `messageId` opcional, contexto de
      status tratados, `REPORTER_BEARER` quando informado, lista validada, download como `Blob`) (R3)
- [x] T006 [P] Simulador: `tools/mock-api/reporter-attachments.test.mjs` (todas as linhas de
      contracts/mock-attachments-api.md, cenários e estatísticas) e `tools/mock-api/attachments-contract.test.mjs`
      (respostas e erros contra `openapi/public.json`) (R9)

### Implementação

- [x] T007 `REPORTER_BEARER` em `projects/shared/src/lib/http/credentials.interceptor.ts`, exportado por
      `projects/shared/src/http.ts`; `downloadFile` em `projects/shared/src/lib/files/blob-file.ts`, exportado por
      `projects/shared/src/files.ts`
- [x] T008 `ATT/attachment-rules.ts`, `ATT/attachment-errors.ts`, `ATT/attachment.model.ts`, `ATT/attachments.api.ts`
- [x] T009 Simulador: `tools/mock-api/reporter-attachments.mjs`, chamada no `handleTracking`, cenário `attachments`,
      estatísticas e reset em `tools/mock-api/server.mjs`; `MockScenario`/`MockStats` em `e2e/support/mock-api.ts`
- [x] T010 [P] Teste e componente `ATT/attachment-picker.ts` (+ `.spec.ts`): botão com rótulo, `accept`, lista com
      remover e foco, recusas anunciadas, limite, entrada `files`/saída `added`/`removed` e o aviso de metadados
      (contracts/attachment-screens.md); `ATT/upload-progress.ts` (lista do andamento por situação)

**Checkpoint**: lint, unitários e test:scripts verdes.

## Phase 3: User Story 1 - Anexos no wizard (P1) 🎯 MVP

### Testes

- [x] T011 [P] [US1] `NEW/report-draft.state.spec.ts` (anexos em memória, limite, `hasData`, `clear`) e
      `NEW/wizard-steps.spec.ts` (7 etapas, ordem)
- [x] T012 [P] [US1] `NEW/attachment-uploads.spec.ts`: abre o acesso com protocolo e chave, envia um por vez com
      `REPORTER_BEARER`, situação por arquivo, recusas com motivo, falha da abertura marca todos, 401 não chama o
      `ReporterAccess`, encerra a credencial no fim e no `cancel()`, não toca a `ReporterSession` (R1, R2)
- [x] T013 [P] [US1] `NEW/steps/attachments-step.spec.ts`, `NEW/review-page.spec.ts` (seção de anexos, entrega ao
      serviço no 201) e `NEW/protocol-issued-page.spec.ts` (andamento, aviso de falha, confirmação ao concluir/sair
      durante o envio)
- [x] T014 [P] [US1] e2e `e2e/portal/new-report-attachments.spec.ts`: escolha, recusas do navegador, revisão, protocolo
      antes dos anexos, andamento, recusas da API (415, 422, 409 limite, 503 antivírus), falha da abertura, credencial
      encerrada (`closes`), nome do arquivo com `trackSensitive`, acompanhamento aberto preservado; axe na etapa e no
      protocolo com anexos; ajustar `e2e/portal/new-report-helpers.ts` (`fillMinimalReport` com 7 etapas),
      `e2e/portal/routes.ts`, `e2e/portal/a11y.spec.ts`, `e2e/portal/layout.spec.ts` e os e2e que contam etapas

### Implementação

- [x] T015 [US1] Rascunho (`attachments`), `WIZARD_STEPS`, rota `anexos` em `app.routes.ts`, `NEW/steps/attachments-step.ts`
- [x] T016 [US1] `NEW/attachment-uploads.ts` (fornecido pelo `NewReportFlow`, cancelado na inatividade), revisão e tela
      do protocolo

**Checkpoint**: US1 funciona sozinha contra o simulador.

## Phase 4: User Story 4 - Proxy (P1)

- [x] T017 [US4] e2e em `e2e/portal/proxy.spec.ts` (antes): 10 MiB pelo nginx → 201; 10 MiB + 1 → 413 com o código da
      API; 12 MB → 413 do proxy; rota de anexos sem `Cookie`/IP (`uploadHeaders`) e sem `Set-Cookie`; outra rota com 2 MB
      → 413
- [x] T018 [US4] `docker/nginx/portal.conf.template` (location exata, R8), `docker/dev/proxy.portal.mjs` (espera de
      60 s) e `docs/validacoes/anexos-proxy.md` (decisão, valores e validação, inclusive do proxy de desenvolvimento)

## Phase 5: User Story 2 - Identificação (P2)

### Testes

- [x] T019 [P] [US2] `NEW/report-draft.state.spec.ts` (grupo `identity`: padrão anônimo, nome obrigatório, 200, não só
      espaços, limpar ao voltar), `NEW/to-submission.spec.ts` (sem `identity` quando anônimo; só os preenchidos),
      `NEW/steps/identity-step.spec.ts` e `NEW/review-page.spec.ts` (seção e 503 `IDENTITY_SERVICE_UNAVAILABLE` vs 503
      sem código)
- [x] T020 [P] [US2] e2e `e2e/portal/new-report-identity.spec.ts`: padrão anônimo (corpo sem `identity`), validações,
      revisão, corpo com só os preenchidos, nome com `trackSensitive`, 503 da identidade (cenário `submit:
'identity-unavailable'` no simulador, com teste em `tools/mock-api/server.test.mjs`); axe na etapa

### Implementação

- [x] T021 [US2] Grupo `identity`, `toSubmission`, rota `identificacao`, `NEW/steps/identity-step.ts`, revisão e
      cenário do simulador

## Phase 6: User Story 3 - Anexos no acompanhamento (P2)

### Testes

- [x] T022 [P] [US3] `TRK/tracking-attachments.spec.ts` (lista, autor, tipo, tamanho, vazia, falha, download e erro,
      descarte depois do encerramento) e `TRK/tracking-messages.spec.ts` (anexos sozinhos, mensagem e depois anexos com
      `messageId`, nova tentativa reusa o id, recusas, aviso em "Aguardando sua resposta", encerrada sem escolha, 409
      `REPORT_CLOSED` recarrega)
- [x] T023 [P] [US3] e2e `e2e/portal/tracking-attachments.spec.ts`: lista e download, anexo da equipe junto da mensagem,
      envio sozinho e com mensagem (`uploadMessageIds`), recusas, aguardando sem mudança de status, encerrada; axe e
      320 px

### Implementação

- [x] T024 [US3] `TrackingView.attachments`, carga na `TrackingPage`, `TRK/tracking-attachments.ts` e o formulário em
      `TRK/tracking-messages.ts`

## Phase 7: Polish

- [x] T025 [P] Aviso de privacidade (versão 1.1, sem "quando disponível"), `specs/009-portal-institutional-pages/contracts/privacy-notice-text.md`,
      ajuda e `docs/validacoes/aviso-de-privacidade.md` (R10), com os testes de conteúdo ajustados
- [x] T026 [P] Design system: `AttachmentPicker`, `IdentityStep`, `MessageThread`, `ProtocolReceipt`, `WizardProgress`
      (R11)
- [x] T027 Backlog (`docs/tarefas/01-*.md`: PNEW-01 a PNEW-08 com o nome obrigatório da API; `03-*.md`: PTRK-03;
      `README.md`), `AGENTS.md` (credencial do wizard, entrada nova, simulador), `README.md` (telas e scripts),
      `docs/validacoes/bundle.md` (medida do inicial)
- [x] T028 e2e real: anexo e identificação no envio (`e2e/portal-api/new-report.spec.ts`) e anexo pelo acompanhamento
      (`e2e/portal-api/tracking.spec.ts`), sem acesso a mais
- [x] T029 Checagens em separado: lint, lint:rules, unitários, test:scripts, build, check:build, check:styles,
      api:check, e2e (trava) e, uma vez no fim, e2e:api (trava e espera de 15 minutos)

## Dependencies

- T001 → T005, T008; T002–T006 antes de T007–T010; Phase 2 antes das histórias.
- US1 (Phase 3) antes de US2 (a revisão e as etapas são as mesmas) e US4 independente; US3 depende só da Phase 2.
- T028 depois de US1–US3; T029 no fim.

## Execução (2026-11-29)

- Commits: 18120b3 (spec, plano, tarefas), 31fc053 (base: entrada do cliente, `REPORTER_BEARER`, regras, recusas, modelo,
  API, picker, simulador e contrato), e7c268e (wizard, acompanhamento, nginx e proxy de dev), 84bbcf2 (e2e), 0a70fb2 (aviso
  de privacidade 1.1) e o commit de documentação.
- `downloadBlobFile` virou o `downloadFile` da lib, criado no mesmo arquivo pela feature 015 ao mesmo tempo (R6).
- Achado no proxy de dev: com `Expect: 100-continue`, `Cookie` e cabeçalhos de IP passavam; corrigido com valores vazios
  na opção `headers` (`docs/validacoes/anexos-proxy.md`).
- e2e no simulador (Chromium): todos os da feature e os do portal verdes; a única falha da última execução foi
  `e2e/backoffice/identity.spec.ts` (feature 015, outro agente). e2e real: ver o relatório final.
