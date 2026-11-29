# Tasks: Desenvolvimento só com Docker (feature 016)

**Input**: `specs/016-docker-only-dev/` (spec, plan, research, contracts, quickstart)

**Tests**: o teste de guarda (T002) vem antes da mudança; a validação é rodar os comandos do README sem Node no host.

## Phase 1: Setup

- [x] T001 Registrar o estado de referência: número de testes do e2e no simulador (último registro: 244 no Chromium) e
      os containers de dev do usuário no ar (4201/4301 em `DEV_BIND_ADDRESS=0.0.0.0`)

## Phase 2: Foundational

- [x] T002 Teste de guarda em `scripts/docker-only.test.mjs` (FR-012): nenhum script do `package.json` menciona
      `docker` ou `.sh`; `scripts/dev.sh`, `e2e.sh` e `e2e-api.sh` não existem; os hooks chamam `docker compose ... run`
      e não `npx` no host; `docker-compose.e2e-api.yml` passa as três credenciais sem valor. Deve falhar antes de T003+
- [x] T003 Imagem de dev `docker/dev/Dockerfile` (R1) e uso dela em `docker-compose.dev.yml` (`install`, `portal`,
      `backoffice`, `workspace`)

## Phase 3: User Story 1 - Subir e desenvolver só com Docker (P1)

**Independent Test**: sem Node no host, instalar, subir, ver logs, hot reload e parar pelos comandos do README.

- [x] T004 [US1] `docker-compose.dev.yml`: `HUSKY=0` fora do `install` (o `prepare` configura os hooks); `portal` e
      `backoffice` rodam `npm run start:portal`/`start:backoffice`; comentários sem `npm run dev:*`
- [x] T005 [US1] `package.json`: `start:portal`/`start:backoffice` com host, porta e proxy do container; remover `dev:*`

## Phase 4: User Story 2 - Testes, qualidade e cliente da API (P1)

**Independent Test**: sem Node no host, `npm test`, `lint`, `format:check`, `build`, `check:build`, `check:styles`,
`lint:rules`, `test:scripts`, `api:sync` + `api:generate` (sem diferença) e `api:check` pelo `workspace`.

- [x] T006 [US2] Serviço `api-sync` em `docker-compose.dev.yml` com `${CANAL_API_DIR:-../canal-denuncias-api}` montado
      só leitura em `/canal-denuncias-api` e `create_host_path: false` (R4)

## Phase 5: User Story 3 - e2e pelo Compose (P2)

**Independent Test**: sem Node no host, `run --rm --build e2e` no simulador verde e `down` limpa o projeto de e2e.

- [x] T007 [US3] `docker-compose.e2e.yml`: `name: canal-denuncias-web-e2e`, `install` por `extends`, volumes próprios,
      `e2e` dependendo de `install`, com o `node_modules` do volume, `DEV_UID`/`DEV_GID` e `npm run e2e` (R2, R3)
- [x] T008 [US3] `docker-compose.e2e-api.yml`: credenciais sem valor (passagem do ambiente); comentários
- [x] T009 [US3] `package.json`: `e2e` = `playwright test -c e2e/playwright.config.ts`; remover `e2e:api`
- [x] T010 [US3] Remover `scripts/e2e.sh`, `scripts/e2e-api.sh`, `scripts/dev.sh` e `docker-compose.dev-e2e.yml`
- [x] T011 [P] [US3] Comentários com os comandos novos em `e2e/playwright.config.ts`, `e2e/backoffice-api/real-api.spec.ts`,
      `e2e/portal-api/new-report.spec.ts`, `e2e/portal-api/tracking.spec.ts` e `tools/mock-api/server.mjs`
- [x] T012 [US3] CI: job `e2e` pelos comandos do README, com `DEV_UID`/`DEV_GID` do runner e `down` sempre (R7)

## Phase 6: User Story 4 - Hooks no container (P2)

**Independent Test**: num clone temporário, mensagem inválida recusada e `.ts` mal formatado entra formatado.

- [x] T013 [US4] `.husky/pre-commit` (lint-staged, com `GIT_INDEX_FILE` traduzido) e `.husky/commit-msg` (commitlint)
      pelo `workspace`, `run --rm --no-deps -T` (R5)

## Phase 7: User Story 5 - Documentação (P3)

- [x] T014 [US5] `README.md`: pré-requisitos só Docker e Compose; `.env` (`DEV_UID`, `DEV_GID`, `DEV_BIND_ADDRESS`,
      `CANAL_API_DIR`); primeira subida; hot reload; testes e qualidade; `api:sync`; e2e no simulador e real
      (`source ~/.e2e-canal`); logs; relatório; reset seguro sem `down -v`; produção; hooks
- [x] T015 [US5] `AGENTS.md`: regras de e2e e do ambiente de dev pelo container; `npm run ...` sempre pelo `workspace`
- [x] T016 [P] [US5] `docs/validacoes/ambiente-dev.md` (atualização da D73) e `docs/tarefas/00-transversal.md`
- [x] T017 [P] [US5] `specs/016-docker-only-dev/contracts/commands.md` e `quickstart.md` iguais ao README

## Phase 8: Polish & Validação (sem Node no host: `env -i HOME=$HOME PATH=/usr/local/bin:/usr/bin:/bin`)

- [x] T018 `npm ci` no container (`run --rm install`), com o `core.hooksPath` configurado pelo `prepare`
- [x] T019 Stack de dev recriado com a imagem nova, hot reload em 4201 e 4301, deixado no ar no fim
- [x] T020 `npm test`, `lint`, `format:check`, `build`, `check:build`, `check:styles`, `lint:rules`, `test:scripts`
- [x] T021 `api-sync` + `api:generate` sem diferença e `api:check`
- [x] T022 e2e completo no simulador (Chromium), pela trava `web-e2e.lock`, e `down`
- [x] T023 Hooks num clone temporário: mensagem inválida recusada; arquivo mal formatado formatado
- [x] T024 e2e real uma vez, no fim, pela trava e com a espera de 15 minutos desde `e2e-api.last`
- [x] T025 Registrar os resultados em `docs/validacoes/ambiente-dev.md`; nenhum commit (o usuário confirma antes)

## Dependencies

T002 → T003 → (US1, US2, US3, US4 em qualquer ordem) → US5 → validação (T018 → T019 → T020 → T021 → T022 → T023 → T024
→ T025).

## Phase 9: Ajuste A1 (pedido do usuário: um `up` por ambiente e entrypoint sh por ambiente)

- [x] T026 `docker/dev/entrypoint.sh` (volumes, `npm ci` com `flock`, comando do serviço) no lugar de `install.sh` e
      do serviço `install`; `workspace` e `api-sync` com o mesmo entrypoint; `install` do e2e como `workspace` com
      `command: true`
- [x] T027 `docker/nginx/entrypoint.sh` (templates com `APP_*`, `nginx -t`, nginx) e `ENTRYPOINT` no `Dockerfile`;
      `HEALTHCHECK` com `--start-interval`
- [x] T028 README sem o stack antigo, sem `Dxx`, sem números de feature nem Spec Kit; `up` único nos dois ambientes
- [x] T029 `AGENTS.md`, `docs/validacoes/ambiente-dev.md` e `contracts/commands.md` com o ajuste
- [x] T030 Validação sem Node no host: dev a partir de `node_modules` vazio só com `up -d --wait`; produção a partir de
      imagens ausentes só com `up -d --wait`; testes afetados (`test:scripts`, e2e no simulador e real, hooks)
