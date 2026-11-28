# Quickstart: validar o design system nos dois apps

## Pré-requisitos

- Node 26 (`.tool-versions`), Docker e `npm ci`.
- Nenhuma mudança de contrato da API; os testes contra a API real (`e2e:api`) não fazem parte desta feature.

## 1. Roteiro manual

```bash
npm run dev:mock-api        # simulador
npm run start:portal        # http://localhost:4200
npm run start:backoffice    # http://localhost:4300
```

Em cada app, com o sistema operacional (ou o DevTools, "Emulate CSS prefers-color-scheme") em claro e depois em escuro:

1. **Bordas**: no portal, abrir o acompanhamento com mensagens (cenário `messages` do simulador) e conferir que os
   cartões da equipe e do denunciante têm borda nítida; no backoffice, abrir um placeholder (ex.: "Painel") e
   "Usuários e perfis".
2. **Status**: acompanhamento nos cenários `awaiting` e `concluded-substantiated` (atenção e sucesso) e a lista da
   equipe (ativa, bloqueada, desativada, aguardando o primeiro acesso): cada tom com cor própria, texto legível.
3. **Aviso de expiração do backoffice**: com o relógio do simulador, faltando 1 minuto: faixa na cor de atenção, não na
   de sucesso.
4. **Pesos**: termos das listas (`dt`) e etapa atual do assistente em negrito igual ao de antes (700).
5. **320 px e zoom de 200%**: nenhuma rolagem horizontal, nos dois esquemas.

## 2. Verificações automáticas

```bash
npm run lint && npm run lint:rules
npm run check:styles                  # cor, espaço, raio, peso e outline-variant no código-fonte
npm test
npm run test:scripts                  # inclui check-styles.test.mjs e o caso de peso do check-build-output
npm run build && npm run check:build  # peso de fonte no build; anotar o "Initial total" dos dois apps (R8)
npm run e2e                           # Chromium; design-tokens.spec.ts, axe e layout em claro e escuro
```

Esperado:

- `check:styles` e `check:build` verdes; incluir de propósito `font-weight: 600` num componente faz os dois reprovarem
  com o arquivo (SC-002), e desfazer.
- `design-tokens.spec.ts` verde nos quatro temas: borda ≥ 3:1, pares de status ≥ 4,5:1, ΔE ≥ 10 entre os tons
  (`contracts/design-tokens.md`).
- axe sem violação séria ou crítica (tags WCAG 2.0, 2.1 e 2.2 A/AA) em todas as telas, em claro e escuro.
- Portal com no máximo +1 kB no bundle inicial sobre 417,20 kB; backoffice medido sobre 392,45 kB.
- Testes de privacidade, CSP, sessão e permissões sem mudança no que verificam (`git diff` das asserções).

## 3. Design system

Abrir `docs/design-system/README.md`, `tokens.json` e os `preview.html` de `StatusChip`, `MessageThread`,
`PagePlaceholder`, `SessionExpiryBanner`, `ExpiryBanner`, `WizardProgress` e `ProtocolReceipt`: tokens novos, contrastes
iguais aos medidos pelo e2e e nenhuma nota de falha antiga (contraste de `outline-variant`, peso 600, terciário igual ao
primário).
