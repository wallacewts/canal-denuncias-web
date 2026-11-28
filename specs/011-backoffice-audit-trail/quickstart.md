# Quickstart: Trilha de auditoria

## Simulador

```bash
npm run dev:mock-api            # porta 3000
npm run start:backoffice        # http://localhost:4300
```

Entre com `auditora.SIMULADA@canal.test`, senha `senha-correta-SIMULADA`, código `123456`, e abra "Trilha de
auditoria". Cenários: `POST /__mock/scenario` com `{ "audit": "empty" | "error", "verification": "broken" |
"anchored" | "error" | "slow" }` (cabeçalho `x-mock-session`).

## API de dev (D73)

```bash
npm run dev:up                  # backoffice em http://localhost:4301 contra a API em localhost:3000
```

Precisa de uma pessoa com o perfil Auditor (a Administradora não tem `audit.read`).

## Verificações

```bash
npm run lint && npm run lint:rules
npm test
npm run test:scripts
npm run build && npm run check:build
npm run check:styles
npm run api:check
flock <trava-e2e> npm run e2e -- --grep audit   # só Chromium
```

## Roteiro manual

1. Como Auditora: tabela com os registros mais recentes; abrir os detalhes de uma ação da equipe (IP e navegador) e
   de uma do denunciante (sem IP nem navegador).
2. Filtrar por ação "Denúncia visualizada" e por período; "Carregar mais"; voltar no navegador e conferir os filtros.
3. "Verificar integridade": progresso e resultado; no simulador, cenários `broken` e `anchored`.
4. Como Gestora: sem o item no menu; `/auditoria` vai para acesso negado.
