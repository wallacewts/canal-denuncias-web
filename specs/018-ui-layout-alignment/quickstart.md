# Quickstart: validar os layouts

Tudo pelo container (README).

```bash
docker compose -f docker-compose.dev.yml run --rm workspace npm run check:styles
docker compose -f docker-compose.dev.yml run --rm workspace npm test
docker compose -f docker-compose.dev.yml run --rm workspace npm run build
docker compose -f docker-compose.dev.yml run --rm workspace npm run check:build
docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e npm run e2e -- e2e/portal/page-layout.spec.ts e2e/backoffice/page-layout.spec.ts
docker compose -f docker-compose.yml -f docker-compose.e2e.yml down --remove-orphans
```

Conferência manual: abrir o portal e o backoffice em 1920, 1440, 1366, 768, 390 e 360 px; conteúdo centralizado, campos
na largura da coluna, uma só rolagem no backoffice, nova tela no topo, abas do detalhe sem setas em desktop.

## Bundle inicial (T002 e T040)

| App        | Antes (`384c561`)                  | Depois                | Diferença |
| ---------- | ---------------------------------- | --------------------- | --------- |
| Portal     | 420,23 kB (104,65 kB transferidos) | 422,15 kB (105,03 kB) | +1,92 kB  |
| Backoffice | 392,92 kB (102,02 kB)              | 393,34 kB (102,13 kB) | +0,42 kB  |

## Comparação antes e depois

Medições da captura nas seis resoluções em `docs/validacoes/layout.md`.
