# Quickstart: Anexos e identidade do denunciante no backoffice

```bash
npm run dev:up:mock          # backoffice em http://localhost:4301 com o simulador
```

- **Anexos**: entre como `gestora.SIMULADA@canal.test` (senha `senha-correta-SIMULADA`, código `123456`), abra
  `DV-SIMUL-00001` → aba "Anexos": baixe o PDF, envie um arquivo. Como `dpo.SIMULADA@canal.test`: lê e baixa, sem envio.
- **Pedido**: como Gestora, `DV-SIMUL-00003` → aba "Identidade" → justificativa de 50+ caracteres → "Enviar pedido".
- **Fila**: como DPO, menu "Pedidos de identidade" → filtre "Pendentes" → "Ver justificativa" → "Aprovar".
- **Identidade**: como Gestora, `DV-SIMUL-00010` → aba "Identidade" → "Mostrar identidade"; troque de aba e volte: a
  identidade sumiu.
- **Proxy**: `npm run e2e` (nginx de produção) envia um PDF de 1,5 MB pela aba; `npm run test:scripts` confere a location.

Checagens: `npm run lint`, `lint:rules`, `npm test`, `test:scripts`, `build`, `check:build`, `check:styles`,
`api:check`, `npm run e2e` (com a trava) e, no fim, `e2e:api`.
