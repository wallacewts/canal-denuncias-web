# Integração do acompanhamento com a API real

T036 a T039 da feature 003 e PACC-04, em 2026-11-28, contra a API de desenvolvimento (`canal-denuncias-api`, feature
010 concluída; D72) em `http://localhost:3000`. Contrato: `specs/010-public-report-tracking/contracts/acompanhamento-api.md`
da API e `openapi/public.json`.

## O que mudou no front

- `npm run api:sync` e `npm run api:generate`: `openapi/public.json` passou a ter `POST /api/public/v1/tracking/sessions`,
  `GET /api/public/v1/me/report` e `DELETE /api/public/v1/tracking/sessions/current` (esquema `reporter`, Bearer). As
  funções geradas ficam na entrada `@canal/shared/api/public/tracking`.
- `tracking.types.ts` saiu. Acesso e andamento são derivados do cliente gerado em `tracking.model.ts` (`ApiBody<F>`),
  com os validadores `toAccessGrant` (agora também confere o formato da credencial, `^[A-Za-z0-9_-]{43}$`) e
  `toTrackingReport`. As mensagens continuam provisórias em `tracking-messages.types.ts` (T045).
- "Sair" e a volta pelo cache de navegação (`pageshow`) chamam o `DELETE` pelo `ReporterAccess` antes de limpar a
  memória, sem esperar a resposta e sem mensagem de erro; expirar e 401 não chamam nada. A política do portal passou a
  mandar o Bearer também no encerramento (`bearerFor` em lista; nunca na abertura). A função gerada é carregada sob
  demanda, para o construtor de requisições do cliente gerado não ir para o bundle inicial.
- Consulta: 400 e 401 com a mensagem genérica; 429 `TOO_MANY_ATTEMPTS` com "Muitas tentativas em pouco tempo. Aguarde N
  minutos e tente de novo." (espera do `Retry-After`, arredondada para cima; sem o cabeçalho, "alguns minutos"); 503 sem
  `code` e outros 5xx com a mensagem padrão, campos mantidos.
- O protocolo continua normalizado no portal antes do envio (PACC-02, research R7), com a mesma regra da API; a chave
  vai como digitada (a forma canônica é do servidor).
- Mensagens indisponíveis (404 enquanto MSG-01 não existe, ou outro erro) não escondem o andamento: a seção avisa e
  esconde o campo de resposta; "Atualizar" tenta de novo.
- Simulador no formato da API: credencial opaca de 43 caracteres (sentinela `SIMULADA_`), 401 `INVALID_CREDENTIALS` e
  `REPORTER_UNAUTHORIZED`, 429 com `Retry-After: 840`, 503 sem `code`, protocolo e chave normalizados, linha do tempo
  sem status repetido em sequência e o encerramento. Conferido por `tools/mock-api/tracking-contract.test.mjs`.

## Resultado contra a API real

`source ~/.e2e-canal && npm run e2e:api` (Chromium), com o novo `e2e/portal-api/tracking.spec.ts`: o proxy `/api` do
portal (nginx de produção, sem IP e sem cookies) aponta para a API de dev.

- **Verde.** Envia uma denúncia, conclui, vai à consulta pelo menu e abre o acesso com o protocolo e a chave recebidos
  (200, sem Bearer na abertura, credencial no formato do contrato). O andamento mostra "Recebida", a linha do tempo com
  uma entrada ("dd/mm/aaaa — Recebida"), a categoria e a data de recebimento, sem desfecho nem prazo; o `GET
/me/report` leva o Bearer e nenhum cookie. As mensagens aparecem como indisponíveis, sem snackbar.
- "Sair": o `DELETE /tracking/sessions/current` sai com o Bearer e recebe 204; a tela volta para a consulta com "Você
  saiu do acompanhamento." e o voltar do navegador não mostra a denúncia. Uma chamada direta ao `GET /me/report` com a
  mesma credencial recebe 401 `REPORTER_UNAUTHORIZED`.
- Protocolo, chave e credencial nunca aparecem na URL (guardas), no título ou no armazenamento.
- A primeira rodada falhou por um detalhe do próprio teste (espaço no fim do texto do item da linha do tempo); depois
  da correção, os testes do portal foram rodados de novo só com `--project=portal-api-chromium` (sem a conta da equipe)
  e a rodada completa do `e2e:api` ficou verde.

## Divergências com a API

| Ponto                                                 | Contrato                        | API real / OpenAPI                                       | Efeito no front                                   |
| ----------------------------------------------------- | ------------------------------- | -------------------------------------------------------- | ------------------------------------------------- |
| `requestId` no 401 da abertura                        | "mesmo corpo (sem `requestId`)" | a API manda `requestId`; o `ApiError` do OpenAPI o exige | nenhum (a tela não usa o corpo do 401)            |
| `Cache-Control` no 401 da guarda (`/me/*` e `DELETE`) | "toda resposta `no-store`"      | 401 da guarda sai sem `Cache-Control: no-store`          | nenhum; relatar à API                             |
| `Retry-After` no 429                                  | cabeçalho em segundos           | não declarado nos cabeçalhos da resposta no OpenAPI      | lido com `headers.get`; sem ele, texto padrão     |
| Descrição do 401 de `/me/report`                      | —                               | "códigos: REPORTER_UNAUTHORIZED" repetido duas vezes     | nenhum                                            |
| `securitySchemes.reporter` em `admin.json`            | só a área pública               | também aparece no `openapi/admin.json` (sem uso)         | nenhum                                            |
| Mensagens (MSG-01, MSG-02)                            | ainda não existem               | `GET /me/messages` responde 404                          | andamento aparece; mensagens indisponíveis (T045) |

## Pendências

- T045 da feature 003: MSG-01 e MSG-02 (mensagens pelo cliente gerado, sem a exceção do `AGENTS.md`).
- `pageshow` com `persisted` continua só com teste unitário (limitação registrada em `docs/validacoes/acompanhamento.md`).
