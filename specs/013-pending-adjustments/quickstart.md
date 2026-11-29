# Quickstart: feature 013

## Conferir o aviso

```sh
npm run start:portal   # ou npm run dev:up:mock
```

Abra `/privacidade`: nenhum "[a preencher: …]"; "Por quanto tempo guardamos" com 180, 365 e 1.825 dias; "Controlador e
encarregado" com a Empresa Exemplo Ltda. Antes de produção, troque os 5 dados da empresa em
`projects/portal/src/app/features/privacy/privacy-notice.content.ts` e confira os prazos na tela de Configurações do
backoffice (ver `docs/validacoes/aviso-de-privacidade.md`).

## Conferir a regra do 429

```sh
npx ng test shared --watch=false    # casos da regra única
npm test                            # telas dos dois apps
npm run build && npm run check:build
```

## Rodar o e2e do rascunho repetido (só Chromium, simulador)

O `npm run e2e` não repassa argumentos ao Playwright. Para repetir, use um override do compose com o mesmo fluxo de
`scripts/e2e.sh`, trocando o `command` do serviço `e2e` por
`npx --no-install playwright test -c e2e/playwright.config.ts --project=portal-chromium e2e/portal/new-report-draft.spec.ts --repeat-each=10`.
