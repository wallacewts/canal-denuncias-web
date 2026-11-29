# Implementation Plan: Anexos e identificação opcional no portal

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/014-portal-attachments-identity/spec.md`

## Summary

Duas etapas novas no wizard: "Anexos" (PNEW-07), com validação no navegador igual à da API e os arquivos só na memória
do fluxo, e "Identificação" (PNEW-08), com "Não quero me identificar" por padrão e nome obrigatório quando a pessoa se
identifica (contrato da feature 014 da API). Depois do 201 do envio, um serviço do fluxo (`AttachmentUploads`) abre o
acesso com o protocolo e a chave recebidos, envia os anexos um por vez com essa credencial (passada por um token de
contexto HTTP, sem tocar na `ReporterSession`), mostra o andamento por arquivo na tela do protocolo e encerra a
credencial no fim (R1 a R4). No acompanhamento (PTRK-03), a seção "Anexos" lista e baixa os anexos da API e o formulário
de mensagem aceita arquivos, sozinhos ou ligados à mensagem enviada antes (R6, R7). Recusas com texto próprio por código
(R5). nginx do portal com `client_max_body_size 11m`, `proxy_request_buffering off` e `proxy_read_timeout 60s` só na rota
de envio de anexos, repetindo as garantias do proxy; proxy de desenvolvimento com a mesma espera (R8). Simulador com as
rotas de anexos do denunciante e contrato (R9); aviso de privacidade e ajuda sem "quando disponível" (R10).

## Technical Context

**Language/Version**: TypeScript, Angular 22 (standalone, signals, zoneless), Node 26.13.1

**Primary Dependencies**: Angular Material/CDK já instalados (`MatProgressBar` novo no chunk sob demanda); componentes
da lib (`PageHeader`, `FormFieldError`, `SensitiveInput`, `PortalDatePipe`); cliente gerado (funções de anexos já
geradas no commit 41d9e78; `identity` no corpo do envio vem do commit do agente dos ajustes); nenhuma dependência nova

**Storage**: nenhum no navegador; arquivos e identificação no `ReportDraftState` (rota-pai do wizard); andamento e
credencial do wizard no `AttachmentUploads` (rota-pai); anexos do acompanhamento no `TrackingViewState` (tela)

**Testing**: Vitest; Playwright no container (só Chromium) com `privacyGuards` e axe, contra o simulador e, no fim, a
API real (`e2e:api`); `npm run test:scripts` para o simulador e o contrato

**Target Platform**: navegadores atuais; portal em nginx com CSP por nonce e Trusted Types

**Project Type**: aplicação web (workspace Angular com `portal`, `backoffice` e lib `shared`)

**Performance Goals**: um arquivo por requisição, em sequência (o teto de processamentos simultâneos da API é 4 por
instância; enviar em paralelo só trocaria 201 por 503 `ATTACHMENTS_BUSY`); lista de anexos lida uma vez ao abrir o
acompanhamento e depois de cada envio

**Constraints**: CSP inalterada (`connect-src 'self'`); proxy do portal sem IP, sem cookies e sem log também na rota
nova; bundle inicial do portal abaixo de 440 kB (só o token de contexto entra no inicial); nenhum `api:sync` nesta
feature; arquivos compartilhados com outros agentes (rotas não, mas `server.mjs`, `tsconfig.json`, AGENTS, README,
docs/tarefas, aviso de privacidade, nginx) editados em trechos pontuais

**Scale/Scope**: 2 etapas novas, revisão e tela do protocolo ajustadas, 1 serviço de envio, 1 componente de escolha de
arquivos (wizard e acompanhamento), 1 seção nova e 1 formulário ajustado no acompanhamento; 1 entrada nova do cliente
gerado; 1 token de contexto na lib; simulador com 1 módulo novo, 3 rotas e 2 testes; nginx com 1 `location`

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

**Antes da pesquisa**

- [x] I. Anonimato: arquivos, nomes e identificação só em memória da rota; download pelo nome da API (`anexo-N.ext`),
      nunca o nome original; nenhuma requisição externa; proxy da rota de anexos sem IP, sem cookies e sem log.
- [x] II. Navegador: CSP e cabeçalhos não mudam; download por `Blob` e âncora (sem sink de Trusted Types); nomes e
      textos só interpolados; mudança no nginx registrada (R8, `docs/validacoes/anexos-proxy.md`).
- [x] III. Fronteira: tipo real, vírus, tamanho, quantidade e "aceita anexo" (`canReply`) decididos pela API; o
      navegador só antecipa os limites públicos do contrato; o limite configurável vem do `details.max` do 409.
- [x] IV. Acessibilidade: escolha por botão com rótulo, lista com remover por teclado e foco previsível, andamento e
      recusas anunciados, grupo de opções e campos da identificação com erros anunciados; axe e 320 px em claro e
      escuro nas telas novas.
- [x] V. Padrões Angular: standalone, signals, zoneless, Reactive Forms tipados; cliente gerado numa entrada própria
      (`@canal/shared/api/public/attachments`); tipos derivados e validadores, sem tipos à mão.
- [x] VI. Testes: nome de arquivo, identificação e credencial com `trackSensitive`; corpo anônimo sem `identity`
      verificado; e2e do envio e do acompanhamento com anexos (simulador e API real).
- [x] VII. Qualidade: lint, lint:rules, unitários, test:scripts, build, check:build, check:styles, api:check e e2e;
      bundle inicial medido.
- [x] VIII. Simplicidade: sem dependência nova; sem porcentagem de bytes, pré-visualização ou limpeza de metadados no
      navegador.

**Depois do design (Phase 1)**

- [x] I. contracts/attachment-screens.md fixa os textos sem nome de arquivo em anúncio de leitor de tela fora da própria
      lista e sem nada na URL; a credencial do wizard nunca vai para a `ReporterSession` nem para storage.
- [x] II. Nenhum `bypassSecurityTrust*`; o token de contexto não muda a política (`bearerFor` continua só `/me/` e o
      encerramento).
- [x] III. Nenhuma regra de status no front: o aviso de "anexo sozinho não é resposta" lê o status público da API.
- [x] IV. Padrões `AttachmentPicker`, `AttachmentList` e `IdentityStep` no design system na mesma mudança (R11).
- [x] V. Entrada nova do cliente gerado (R3); `identity` só pelo tipo gerado.
- [x] VI. Contrato do simulador contra `openapi/public.json` (R9).
- [x] VII. Bundle registrado em `docs/validacoes/bundle.md`.
- [x] VIII. Sem dependência nova.

## Project Structure

### Documentation (this feature)

```text
specs/014-portal-attachments-identity/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── attachment-screens.md
│   └── mock-attachments-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
projects/shared/src/
├── api/public-attachments.ts              # nova entrada: upload, list, content
├── http.ts, lib/http/credentials.interceptor.ts (+ .spec)   # REPORTER_BEARER (token de contexto)
└── files.ts, lib/files/blob-file.ts (+ .spec)               # downloadBlobFile

projects/portal/src/app/features/
├── attachments/                           # novo (compartilhado entre wizard e acompanhamento)
│   ├── attachment-rules.ts / .spec.ts     # limites, validação de arquivo, tamanho legível
│   ├── attachment-errors.ts / .spec.ts    # classifyUploadError e textos
│   ├── attachment.model.ts / .spec.ts     # tipos derivados e toPublicAttachment(s)
│   ├── attachments.api.ts / .spec.ts      # upload, list, download
│   ├── attachment-picker.ts / .spec.ts    # escolha, lista, remover, recusas anunciadas
│   └── upload-progress.ts                 # lista do andamento por arquivo
├── new-report/
│   ├── wizard-steps.ts / .spec.ts         # + anexos, identificação
│   ├── report-draft.state.ts / .spec.ts   # + attachments (sinal), identity (grupo)
│   ├── to-submission.ts / .spec.ts        # + identity
│   ├── attachment-uploads.ts / .spec.ts   # novo: abre o acesso, envia, encerra
│   ├── steps/attachments-step.ts / .spec.ts   # novo
│   ├── steps/identity-step.ts / .spec.ts      # novo
│   ├── review-page.ts / .spec.ts          # + anexos, identificação, 503 da identidade
│   ├── protocol-issued-page.ts / .spec.ts # + andamento dos anexos, aviso ao sair
│   ├── new-report-flow.ts                 # + AttachmentUploads, aviso de saída com arquivos
│   └── report-submission.model.ts         # + Identity
├── tracking/
│   ├── tracking-view.state.ts             # + attachments
│   ├── tracking-page.ts                   # + lista na carga, seção de anexos
│   ├── tracking-attachments.ts / .spec.ts # novo: lista e download
│   └── tracking-messages.ts / .spec.ts    # + escolha de arquivos, envio em sequência
├── privacy/privacy-notice.content.ts      # sem "quando disponível"
└── help/help.content.ts                   # anexos e identificação
app.routes.ts                              # + anexos, identificacao

tools/mock-api/
├── reporter-attachments.mjs               # novo
├── reporter-attachments.test.mjs          # novo
├── attachments-contract.test.mjs          # novo
└── server.mjs                             # + chamada do módulo, cenário attachments, estatísticas

docker/nginx/portal.conf.template          # location = /api/public/v1/me/attachments
docker/dev/proxy.portal.mjs                # espera de 60 s (e o backoffice igual, se aplicável)

e2e/
├── portal/new-report-attachments.spec.ts  # novo
├── portal/new-report-identity.spec.ts     # novo
├── portal/tracking-attachments.spec.ts    # novo
├── portal/proxy.spec.ts                   # rota de anexos: 10 MB, garantias
├── portal/new-report-helpers.ts, a11y.spec.ts, routes.ts   # etapas novas
├── portal-api/new-report.spec.ts, tracking.spec.ts         # anexo e identificação reais
└── support/mock-api.ts                    # cenário attachments, estatísticas

docs/design-system/components/{AttachmentPicker,IdentityStep}/   # padrões novos; MessageThread e ProtocolReceipt
docs/tarefas/01-*.md, 03-*.md, README.md; AGENTS.md; README.md; docs/validacoes/{bundle,anexos-proxy}.md
```

**Structure Decision**: o que é comum ao wizard e ao acompanhamento (regras, erros, modelo, chamadas e o componente de
escolha) fica em `features/attachments/`, carregado só pelas rotas que o usam; o serviço de envio do wizard fica no
fluxo (`new-report/`), com escopo da rota-pai, como o rascunho e o comprovante. O simulador ganha um módulo próprio,
ligado ao `handleTracking` por uma chamada.

## Complexity Tracking

Nenhuma violação a justificar. A credencial do wizard fora da `ReporterSession` é uma decisão registrada (R2), não uma
exceção à constituição (continua só em memória).
