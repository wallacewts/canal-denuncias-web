# Implementation Plan: Ajustes pendentes (aviso preenchido, mensagem de excesso de tentativas única e rascunho estável)

**Branch**: `main` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/013-pending-adjustments/spec.md`

## Summary

Três ajustes sem tela nova: (1) os 8 dados do aviso de privacidade preenchidos com dados de exemplo fictícios e os
prazos atuais da API (180, 365 e 1.825 dias), com o registro de que são de demonstração; (2) a regra da mensagem do 429
(`Retry-After` em minutos, texto padrão sem espera) passa a ser uma função pura em `projects/shared/src/lib/http/`,
exportada por uma entrada secundária nova, `@canal/shared/rate-limit` (research R3), usada pelo portal (consulta e
mensagens) e pela `AttemptsWait` do backoffice; (3) o e2e do rascunho roda repetido para achar a causa da falha vista numa rodada
completa, com correção ou registro de intermitência.

## Technical Context

**Language/Version**: TypeScript 6 / Angular 22 (standalone, zoneless, signals)

**Primary Dependencies**: Angular Material; nenhuma dependência nova

**Storage**: N/A (nada em armazenamento do navegador)

**Testing**: Vitest (`ng test`), `node --test` (scripts e simulador), Playwright no container (simulador, Chromium)

**Target Platform**: navegadores atuais (portal público e backoffice interno)

**Project Type**: workspace Angular com dois apps e uma lib

**Performance Goals**: bundle inicial igual ou menor que o de antes (portal 394.109 bytes e backoffice 369.224 bytes de
`main-*.js` no build de 2026-11-28, depois do commit do cliente)

**Constraints**: entrada secundária, nunca o barril `@canal/shared`, em código sob demanda; textos idênticos

**Scale/Scope**: ~10 arquivos de código e testes, 4 documentos

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

- [x] I. Anonimato: nenhuma requisição nova; os dados do aviso são texto estático no bundle; o contato de exemplo é
      exibido, nunca chamado
- [x] II. Navegador: nada de CSP, sanitização ou sessão muda; o aviso continua só interpolado
- [x] III. Fronteira: os prazos são copiados à mão (risco aceito na feature 009, sem rota pública de parâmetros); a
      regra do 429 só formata o `Retry-After` que a API manda, sem decidir nada
- [x] IV. Acessibilidade: nenhuma marcação muda; o e2e de acessibilidade do aviso continua rodando
- [x] V. Padrões Angular: código compartilhado na lib `shared`, por entrada secundária; o portal não importa o
      backoffice
- [x] VI. Testes: os testes da regra do 429 vão para a lib com os mesmos casos; telas continuam testadas; o teste de
      `pendingFields` e o e2e do aviso são atualizados
- [x] VII. Qualidade: lint, testes, build e `check:build` verdes; bundle inicial medido antes e depois
- [x] VIII. Simplicidade: só a função pura vai para a lib; a `AttemptsWait` (com `signal` e timer) fica no backoffice,
      única usuária

Reavaliado depois do design: sem violações.

## Project Structure

### Documentation (this feature)

```text
specs/013-pending-adjustments/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/too-many-attempts.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
projects/shared/src/
├── rate-limit.ts                             # nova entrada: tooManyAttempts e TOO_MANY_MESSAGES_LEAD
└── lib/http/too-many-attempts(.spec).ts      # novo: regra única e testes (casos dos dois apps)

projects/portal/src/app/features/
├── privacy/privacy-notice.content.ts         # 8 dados de exemplo
├── privacy/privacy-notice.content.spec.ts    # pendingFields vazio; placeholder testado com dado nulo
├── privacy/privacy-notice-content.spec.ts    # placeholder com dado nulo explícito
└── tracking/
    ├── too-many-attempts(.spec).ts           # removidos
    ├── tracking-access-page.ts               # import de @canal/shared/rate-limit
    └── tracking-messages.ts                  # import de @canal/shared/rate-limit

projects/backoffice/src/app/features/auth/
└── too-many-attempts(.spec).ts               # só AttemptsWait, usando a regra da lib

e2e/portal/institutional.spec.ts              # sem placeholder; dados de exemplo e prazos visíveis
e2e/portal/new-report-draft.spec.ts           # só se a investigação apontar causa no teste

docs/validacoes/aviso-de-privacidade.md       # dados de demonstração, trocar antes de produção
docs/validacoes/e2e-intermitencia.md          # registro da investigação do rascunho (novo)
docs/tarefas/04-portal-paginas-institucionais.md, README.md, AGENTS.md
```

**Structure Decision**: a lib ganha um arquivo em `lib/http/` e a entrada `@canal/shared/rate-limit` (um caminho a mais
no `tsconfig.json`); ver research R3.

## Complexity Tracking

Sem violações.
