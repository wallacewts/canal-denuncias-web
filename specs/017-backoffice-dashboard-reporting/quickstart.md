# Quickstart: Painel e relatórios

Tudo pelo container (o host só tem Docker).

```bash
# cliente gerado depois que a API publicar REPT-01 a 03 no openapi/admin.json
docker compose -f docker-compose.dev.yml run --rm api-sync
docker compose -f docker-compose.dev.yml run --rm workspace npm run api:generate
docker compose -f docker-compose.dev.yml run --rm workspace npm run api:check

# dev com o simulador
DEV_API_UPSTREAM=http://mock-api:3000 docker compose -f docker-compose.dev.yml --profile mock up -d --wait
```

No simulador (http://localhost:4301, senha `senha-correta-SIMULADA`, código `123456`):

- `analista-com-denuncias.SIMULADA@canal.test`: painel com "Atribuídas a você" (3) e as vencidas dessas.
- `gestora.SIMULADA@canal.test`: painel com os três cartões e "Ver relatórios"; relatórios com indicadores, série e
  exportação.
- `dpo.SIMULADA@canal.test`: painel só com "Ver relatórios"; relatórios.
- `auditora.SIMULADA@canal.test`: relatórios.
- `admin.SIMULADA@canal.test`: painel com a orientação; relatórios fora do menu e com acesso negado pelo endereço.

Checagens (cada uma em separado):

```bash
docker compose -f docker-compose.dev.yml run --rm workspace npm test
docker compose -f docker-compose.dev.yml run --rm workspace npm run test:scripts
docker compose -f docker-compose.dev.yml run --rm workspace npm run build
docker compose -f docker-compose.dev.yml run --rm workspace npm run check:build
docker compose -f docker-compose.dev.yml run --rm workspace npm run check:styles
docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e
docker compose -f docker-compose.yml -f docker-compose.e2e.yml down --remove-orphans
```
