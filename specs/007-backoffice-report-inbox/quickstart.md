# Quickstart: caixa e detalhe de denúncias

## Pré-requisitos

- `npm ci`; Docker para os e2e e o ambiente de dev.
- Contra a API real: a API de dev em `http://localhost:3000` (D72) e a conta de teste em `~/.e2e-canal` (nunca lida nem
  impressa).

## Rodar

```bash
npm run dev:up:mock      # backoffice em http://localhost:4301 com o simulador
npm run dev:up           # o mesmo contra a API de dev
```

Entrar no simulador com `gestora.SIMULADA@canal.test` (senha `senha-correta-SIMULADA`, código `123456`), abrir
"Caixa de denúncias" e conferir: vencidas primeiro e com "Vencida"; "Suspenso (aguardando o denunciante)"; filtros na
URL; "Carregar mais"; abrir uma denúncia, ver o relato e voltar com os filtros. Com `dpo.SIMULADA@canal.test`, o
detalhe sem botões. Com `analista-com-denuncias.SIMULADA@canal.test`, só as três atribuídas. Com
`admin.SIMULADA@canal.test`, sem item no menu e acesso negado no endereço.

## Verificação

Cada checagem em separado: `npm run lint`, `npm run lint:rules`, `npm test`, `npm run test:scripts`, `npm run build`,
`npm run check:build`, `npm run check:styles`, `npm run api:check`, `npm run e2e` (Chromium) e
`source ~/.e2e-canal && npm run e2e:api` (uma vez, pelo limite de entradas).

Resultados esperados: ver `contracts/report-screens.md`; bundle inicial do backoffice sem crescimento
(`docs/validacoes/bundle.md`).
