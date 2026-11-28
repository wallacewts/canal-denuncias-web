# Quickstart: tratativa do caso

## Com o simulador

```bash
npm run dev:up:mock            # backoffice em http://localhost:4301, API simulada
```

Entre com `gestora.SIMULADA@canal.test` (senha e código do simulador, `tools/mock-api/auth.mjs`):

1. "Triagem e atribuição": duas listas; "Iniciar triagem" numa recebida e veja a linha passar para "Em triagem".
2. Abra a denúncia: no bloco "Tratativa", defina a prioridade, "Alterar responsável" (escolha a Analista),
   "Encaminhar para investigação". Sem responsável, o botão aparece indisponível com "Defina o responsável antes.".
3. "Notas internas": registre uma nota. "Linha do tempo": confira os eventos.
4. "Concluir": o diálogo pede desfecho e justificativa e avisa que o denunciante verá o desfecho.
5. "Conflitos de interesse": bloqueie a responsável (aviso de atribuição desfeita) e remova o bloqueio.
6. "Declarar conflito de interesse": volte para a caixa com o aviso; a denúncia some.

Entre com `analista-com-denuncias.SIMULADA@canal.test` (só ações de tratamento, sem responsável/prioridade/conflitos
da Gestora) e com `dpo.SIMULADA@canal.test` (lê notas e linha do tempo; só "Declarar conflito de interesse").

## Testes

```bash
npm test                       # unitários
npm run test:scripts           # simulador e contratos (inclui case-contract.test.mjs)
npm run e2e                    # e2e no simulador (case.spec.ts, triage.spec.ts, a11y e layout)
npm run lint && npm run check:styles && npm run build && npm run check:build && npm run api:check
```

## Contra a API real (só no fim, com a API de dev no host)

```bash
source ~/.e2e-canal && npm run e2e:api
```

O caso completo e o conflito rodam dentro do teste da equipe, com a Gestora já logada: nenhuma entrada nova da
Administradora (contagem em `docs/validacoes/tratativa.md`).
