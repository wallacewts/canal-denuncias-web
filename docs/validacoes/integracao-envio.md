# Integração do envio de denúncia com a API real

T047 a T050 da feature 002 e PNEW-09, em 2026-11-28, contra a API de desenvolvimento (`canal-denuncias-api`, feature
009 concluída; D72) em `http://localhost:3000`.

## O que mudou no front

- `npm run api:sync` e `npm run api:generate`: `openapi/public.json` passou a ter `GET /api/public/v1/categories` e
  `POST /api/public/v1/reports`. As funções geradas ficam na entrada `@canal/shared/api/public/reports` (uma por rota,
  como as do cliente administrativo; um índice alcançado pelo bundle inicial levaria todas para ele).
- `report-submission.types.ts` (tipos provisórios e validação em tempo de execução) saiu. Os tipos do fluxo são
  derivados do cliente gerado em `report-submission.model.ts` (`ApiBody<F>` e o corpo de `$Params`), e a lista de tipos
  de dados é conferida pelo compilador contra o enum do contrato.
- 409 `PROTOCOL_UNAVAILABLE` e 413 ficam com a revisão (`API_CALLER_HANDLES`), com mensagem própria e genérica: nada do
  relato, do código ou do `message` da API. Os outros erros continuam com a mensagem do `errorInterceptor`.
- PNEW-09: nome e função de cada envolvido até 200 caracteres (validador, contador e erro ligado ao campo, sem o
  atributo `maxlength`, que cortaria texto colado em silêncio). Os outros textos do relato continuam até 2.000.
- Simulador: envolvidos de 1 a 200 caracteres e cenários `conflict` (409) e `too-large` (413).
  `tools/mock-api/contract.test.mjs` confere respostas e corpos aceitos contra os schemas de `openapi/public.json`.

## Conferência do contrato

| Ponto          | Contrato (`openapi/public.json`)                                   | Front                                                                 |
| -------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Corpo do envio | `strictObject`, opcionais de 1 a 2.000, `description` 100–10.000   | `toSubmission` omite opcionais vazios; limites iguais no rascunho     |
| Envolvidos     | até 20, `name`/`role` de 1 a 200                                   | `MAX_INVOLVED = 20`, `INVOLVED_TEXT_MAX = 200`; linhas vazias não vão |
| Resposta 201   | `protocol`, `accessKey` (28 caracteres em 7 grupos) e `receivedOn` | tipo derivado; exibidos só da memória                                 |
| 409            | `PROTOCOL_UNAVAILABLE`                                             | mensagem genérica, rascunho intacto, "Tentar de novo"                 |
| 413            | corpo acima de 256 kB                                              | mensagem genérica (na prática inalcançável pelo wizard)               |

Divergência proposital do simulador: protocolo e chave simulados são sentinelas (`DV-SIMUL`, `SIMULADA`) que fogem do
alfabeto do padrão da API; o teste de contrato não confere o padrão só desses dois campos.

## Resultado contra a API real

`source ~/.e2e-canal && npm run e2e:api` (Chromium), com o novo `e2e/portal-api/new-report.spec.ts`: o proxy `/api`
do portal (nginx de produção, sem IP e sem cookies) aponta para a API de dev.

- **Verde.** Categorias vindas da API ("Vazamento de dados"), envolvido com nome de 200 caracteres, envio com 201 e
  um único `POST`, sem cabeçalho `Cookie`; protocolo e chave no formato do contrato, só na tela (fora da URL, do título
  e do armazenamento, conferido pelas guardas de privacidade).
- Os testes do backoffice contra a API real continuaram verdes na mesma execução (7 passaram, 1 pulado).
- Cada execução cria uma denúncia de teste (relato fictício) no banco da API de desenvolvimento.
