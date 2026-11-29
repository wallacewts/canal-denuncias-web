# Quickstart: validar a feature 016 sem Node no host

Todos os comandos rodam num shell sem Node no `PATH`, para provar que o host não o usa:

```bash
env -i HOME=$HOME PATH=/usr/local/bin:/usr/bin:/bin bash -c 'command -v node || echo sem-node; <comando do README>'
```

1. `npm ci` no container: os comandos de "Reinstalar do zero" de `contracts/commands.md`; conferir
   `git config core.hooksPath` = `.husky/_` (configurado pelo `prepare`).
2. Subida e hot reload: o comando "Subir com hot reload"; mudar `projects/portal/src/main.ts` e
   `projects/backoffice/src/main.ts` e ver `Page reload sent to client(s)` nos logs; desfazer a mudança.
3. `npm test`, `lint`, `format:check`, `lint:rules`, `check:styles`, `test:scripts`, `build` e `check:build` pelo
   `workspace`.
4. `api-sync` (com `CANAL_API_DIR` apontando para os contratos que o front já usa), Prettier em `openapi/`,
   `api:generate` e `api:check`: nenhuma diferença.
5. e2e no simulador e `down`; e2e real uma vez, no fim.
6. Hooks num clone temporário (`COMPOSE_PROJECT_NAME` próprio, para não tocar no ambiente de dev): mensagem fora do
   padrão recusada; `.ts` mal formatado entra formatado; `git commit -a` também.
