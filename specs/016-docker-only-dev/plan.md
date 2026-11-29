# Implementation Plan: Desenvolvimento só com Docker (nenhum Node no host)

**Branch**: `main` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/016-docker-only-dev/spec.md`

## Summary

Tirar do `package.json` todo script que chama o Docker e apagar os atalhos sh (`scripts/dev.sh`, `scripts/e2e.sh`,
`scripts/e2e-api.sh`). Os arquivos do Compose passam a bastar para tudo: uma imagem de desenvolvimento com `git`
(R1), um serviço `api-sync` com o repositório da API montado (R4), o e2e por `run --rm e2e` com instalação e
volumes próprios e `down` documentado (R2, R3), e os hooks do husky chamando o container (R5). README, `AGENTS.md`, o
registro da D73 e o CI acompanham. Um teste novo dos scripts impede a volta dos atalhos.

## Technical Context

**Language/Version**: shell POSIX, YAML do Docker Compose 2.x, Node 26.13.1 só dentro dos containers

**Primary Dependencies**: Docker Compose, imagens `node:26.13.1-trixie-slim`, `mcr.microsoft.com/playwright:v1.65.1-noble`,
`caddy:2.10-alpine`; nenhuma dependência npm nova

**Storage**: volumes do Docker (`node_modules`, caches), nunca apagados por `down -v`

**Testing**: `node --test` (`test:scripts`, com o teste novo), Vitest, Playwright no container, commits de teste num
clone temporário

**Target Platform**: Linux e WSL2 com Docker; CI no GitHub Actions

**Project Type**: workspace Angular (infraestrutura de desenvolvimento; nenhum código de app muda)

**Performance Goals**: subida do ambiente de dev igual à de antes; e2e com um `npm ci` a mais só na primeira execução

**Constraints**: nenhum Node, npm, asdf ou make no host; nenhum script sh de atalho nem Makefile; nunca `down -v`;
credenciais do e2e real só do ambiente

**Scale/Scope**: ~5 arquivos de Compose e Docker, 2 hooks, `package.json`, 3 scripts removidos, 1 teste novo, CI,
README, `AGENTS.md`, 1 registro de validação, comentários de 4 arquivos do e2e

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

- [x] I. Anonimato: nenhum código dos apps muda; nada novo chega ao bundle
- [x] II. Navegador: a CSP e o nginx não mudam; os e2e continuam no build de produção, com a fixture `privacyGuards`
- [x] III. Fronteira: nada muda
- [x] IV. Acessibilidade: os e2e de acessibilidade continuam na mesma suíte
- [x] V. Padrões Angular: o cliente continua gerado do OpenAPI (`api:sync` e `api:generate`, agora no container)
- [x] VI. Testes: o teste novo dos scripts falha se um atalho voltar; a suíte toda roda pelos comandos novos
- [x] VII. Qualidade: os hooks continuam (lint-staged e commitlint, no container); o CI continua verde; nenhum segredo
      no repositório (as credenciais do e2e real passam do ambiente, sem valor no compose)
- [x] VIII. Simplicidade: uma imagem de dev com só `git` a mais; nenhum script novo de conveniência

Reavaliado depois do design: sem violações.

## Project Structure

### Documentation (this feature)

```text
specs/016-docker-only-dev/
├── plan.md
├── research.md
├── quickstart.md
├── contracts/commands.md     # os comandos do README (contrato com quem desenvolve)
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
docker/dev/Dockerfile                 # novo: node:26.13.1-trixie-slim + git + safe.directory
docker-compose.dev.yml                # imagem de dev, HUSKY fora do install, serviço api-sync (CANAL_API_DIR), start:* nos apps
docker-compose.e2e.yml                # name do projeto, install e volumes próprios, e2e com npm run e2e e DEV_UID
docker-compose.e2e-api.yml            # credenciais passadas do ambiente, sem valor
docker-compose.dev-e2e.yml            # removido (o e2e tem o próprio node_modules)
scripts/dev.sh, e2e.sh, e2e-api.sh    # removidos
scripts/docker-only.test.mjs          # novo: nenhum script npm chama o Docker, hooks no container, credenciais sem valor
.husky/pre-commit, commit-msg         # chamam o container
package.json                          # sem dev:*, e2e:api; e2e = playwright test; start:* do container
.github/workflows/ci.yml              # job e2e pelos comandos do README
e2e/playwright.config.ts, e2e/*-api/*.spec.ts, tools/mock-api/server.mjs   # comentários
README.md, AGENTS.md, docs/validacoes/ambiente-dev.md, docs/tarefas/00-transversal.md
```

**Structure Decision**: nenhuma estrutura de código nova; a imagem de dev fica em `docker/dev/`, junto do
`entrypoint.sh` e dos proxies; o entrypoint de produção fica em `docker/nginx/entrypoint.sh` (ajuste A1).

## Complexity Tracking

Sem violações.
