# Intermitência no e2e do rascunho (`e2e/portal/new-report-draft.spec.ts`)

Feature 013 (US3). Uma rodada completa de `npm run e2e` (antes de 28/11/2026) teve uma falha nesse arquivo, sem registro
de qual teste nem do erro (o relatório da rodada já tinha sido sobrescrito, `e2e/test-results/.last-run.json` estava
verde).

## Investigação (28/11/2026)

Simulador, só Chromium, build de produção (nginx), mesmo fluxo de `scripts/e2e.sh`, com um override do compose que
repassa argumentos ao Playwright (ver `specs/013-pending-adjustments/quickstart.md`), sempre pela trava do e2e.

| Rodada                                                             | Execuções do arquivo | Resultado                        |
| ------------------------------------------------------------------ | -------------------- | -------------------------------- |
| Só o arquivo, `--project=portal-chromium --repeat-each=10`         | 19 testes × 10 = 190 | 190 aprovadas (3,6 min)          |
| Suíte inteira, `--repeat-each=3` (portal e backoffice em paralelo) | 19 testes × 3 = 57   | 57 aprovadas (portal 100% verde) |

**Conclusão:** a falha não se reproduziu em 247 execuções, sozinho nem sob a carga da suíte inteira. Fica registrada
como **intermitente**, sem causa identificada no teste nem no app; nada foi mudado no arquivo.

Na rodada da suíte inteira com `--repeat-each=3`, falharam só testes do backoffice nas repetições 1 e 2 (nunca na
primeira): `a11y.spec.ts` e `case.spec.ts` por tempo (axe passando dos 30 s com o processador disputado) e um caso de
`users.spec.ts`. Não são do rascunho; a repetição reaproveita o simulador entre execuções, e a rodada normal (sem
repetição) segue verde.

## Se voltar a acontecer

- Guarde o trace antes da próxima rodada: `e2e/test-results/<teste>/trace.zip` (o `trace: 'retain-on-failure'` já está
  ligado) e o `error-context.md`.
- Pontos do arquivo que dependem de tempo e são os primeiros suspeitos: a inatividade com `page.clock` (2 s de margem
  para a animação de fechamento do diálogo), o `beforeunload` ao fechar a aba e a recarga na tela do protocolo
  (`reloadWhenSettled`).
- Rode só o arquivo com `--repeat-each=20` pela trava e anote aqui a rodada e o teste que falhou.
