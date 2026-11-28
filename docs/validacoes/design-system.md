# Design system nos dois apps (feature 006)

**Data:** 2026-11-28 · **Commit de partida:** `a1219b2` · **Navegador dos e2e:** Chromium (Firefox desativado,
`navegadores-e2e.md`).

## O que foi verificado automaticamente

| Verificação                                                      | Como                                                    | Resultado             |
| ---------------------------------------------------------------- | ------------------------------------------------------- | --------------------- |
| Borda do canal ≥ 3:1 sobre superfície e contêineres, 4 temas     | `e2e/*/design-tokens.spec.ts` (cores calculadas)        | ok                    |
| Bordas reais (mensagens, placeholder, equipe) ≥ 3:1              | `e2e/*/design-tokens.spec.ts`                           | ok                    |
| 5 tons de status: texto ≥ 4,5:1 e fundos a ΔE ≥ 10, 4 temas      | `e2e/*/design-tokens.spec.ts`                           | ok (≥ 7,2:1; ΔE ≥ 13) |
| Chips reais e aviso de expiração com as cores dos pares          | `e2e/*/design-tokens.spec.ts`                           | ok                    |
| Axe (WCAG 2.0/2.1/2.2 A e AA) sem violação séria ou crítica      | `e2e/*/a11y.spec.ts`, claro e escuro                    | ok                    |
| Sem rolagem horizontal em 320 px e zoom de 200%                  | `e2e/*/a11y.spec.ts` e `layout.spec.ts`, claro e escuro | ok                    |
| Só tokens no código (cor, espaço, raio, peso, `outline-variant`) | `npm run check:styles`                                  | ok, sem exceções      |
| Pesos 400/500/700 e nenhuma borda fraca no build                 | `npm run check:build`                                   | ok                    |
| Privacidade, CSP, sessão e permissões                            | e2e existentes com `privacyGuards`, sem mudança         | ok                    |

Rodada final: `npm run e2e` com 330 testes verdes; `format:check`, `lint`, `lint:rules`, `check:styles`, `npm test`,
`test:scripts`, `build`, `check:build` e `api:check` verdes, cada um em separado.

## Roteiro manual (quickstart)

O roteiro visual do `specs/006-design-system-alignment/quickstart.md` (seção 1) **não foi percorrido por uma pessoa**
nesta rodada: as medidas que ele pede (bordas nítidas, cores dos status, aviso amarelo, pesos e reflow nos dois
esquemas) estão cobertas pelas verificações acima. Fica para a revisão do usuário a comparação visual, em especial os
ajustes de alguns pixels aceitos (gap da lista da página inicial, códigos do autenticador e de recuperação no tamanho de
`title-medium`, rodapé do portal em `body-medium`) e o amarelo do aviso de expiração do backoffice.
