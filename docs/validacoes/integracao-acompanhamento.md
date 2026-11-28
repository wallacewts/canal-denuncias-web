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
  `toTrackingReport`. As mensagens ficaram provisórias até a T045 (seção abaixo).
- "Sair" e a volta pelo cache de navegação (`pageshow`) chamam o `DELETE` pelo `ReporterAccess` antes de limpar a
  memória, sem esperar a resposta e sem mensagem de erro; expirar e 401 não chamam nada. A política do portal passou a
  mandar o Bearer também no encerramento (`bearerFor` em lista; nunca na abertura). A função gerada é carregada sob
  demanda, para o construtor de requisições do cliente gerado não ir para o bundle inicial.
- Consulta: 400 e 401 com a mensagem genérica; 429 `TOO_MANY_ATTEMPTS` com "Muitas tentativas em pouco tempo. Aguarde N
  minutos e tente de novo." (espera do `Retry-After`, arredondada para cima; sem o cabeçalho, "alguns minutos"); 503 sem
  `code` e outros 5xx com a mensagem padrão, campos mantidos.
- O protocolo continua normalizado no portal antes do envio (PACC-02, research R7), com a mesma regra da API; a chave
  vai como digitada (a forma canônica é do servidor).
- Mensagens indisponíveis (qualquer erro da leitura) não escondem o andamento: a seção avisa e esconde o campo de
  resposta; "Atualizar" tenta de novo.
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

| Ponto                                                 | Contrato                        | API real / OpenAPI                                       | Efeito no front                               |
| ----------------------------------------------------- | ------------------------------- | -------------------------------------------------------- | --------------------------------------------- |
| `requestId` no 401 da abertura                        | "mesmo corpo (sem `requestId`)" | a API manda `requestId`; o `ApiError` do OpenAPI o exige | nenhum (a tela não usa o corpo do 401)        |
| `Cache-Control` no 401 da guarda (`/me/*` e `DELETE`) | "toda resposta `no-store`"      | 401 da guarda sai sem `Cache-Control: no-store`          | nenhum; relatar à API                         |
| `Retry-After` no 429                                  | cabeçalho em segundos           | não declarado nos cabeçalhos da resposta no OpenAPI      | lido com `headers.get`; sem ele, texto padrão |
| Descrição do 401 de `/me/report`                      | —                               | "códigos: REPORTER_UNAUTHORIZED" repetido duas vezes     | nenhum                                        |
| `securitySchemes.reporter` em `admin.json`            | só a área pública               | também aparece no `openapi/admin.json` (sem uso)         | nenhum                                        |

## Mensagens (T045, MSG-01 e MSG-02)

T045 da feature 003, em 2026-11-28, contra a API de desenvolvimento com a feature 012 concluída. Contrato:
`specs/012-report-messages/contracts/mensagens-api.md` da API e `openapi/public.json`.

### O que mudou no front

- `npm run api:sync` e `npm run api:generate`: `GET` e `POST /api/public/v1/me/messages` (esquema `reporter`, Bearer).
  As funções geradas entraram na entrada `@canal/shared/api/public/tracking` (um arquivo por rota, só no chunk da tela).
- `tracking-messages.types.ts` saiu, junto com o tratamento especial do 404 e a exceção do `AGENTS.md`. Os tipos são
  derivados do cliente gerado em `tracking.model.ts` (`TrackingMessage`, `MessageAuthor`), com os validadores
  `toTrackingMessage` e `toTrackingMessages` no padrão do `toTrackingReport` (chaves exatas, id opaco
  `^[A-Za-z0-9_-]{22}$`, autor em código, só a data).
- Envio: o texto vai só no corpo (`{ body }`). Depois do 201, o portal apaga o rascunho e recarrega andamento e
  mensagens (em "Aguardando sua resposta", a API devolve a denúncia para análise). Os erros ficam no formulário, em
  `role="alert"`, e o rascunho nunca se perde:
  - 400: "A mensagem não foi aceita. Revise o texto e tente de novo.";
  - 409 `MESSAGE_LIMIT_REACHED`: "Você chegou ao limite de mensagens desta denúncia e não pode enviar novas. As
    respostas da equipe de apuração continuam aparecendo aqui." (campo mantido);
  - 409 `REPORT_CLOSED`: recarrega o andamento; a denúncia aparece encerrada, sem campo de resposta, com "Sua mensagem
    não foi enviada porque a denúncia foi encerrada. O texto que você escreveu continua abaixo." e o texto num campo só
    para leitura. Um 409 com outro código recarrega e mostra "A denúncia mudou enquanto você escrevia. Confira o
    andamento e tente de novo.";
  - 429 `TOO_MANY_MESSAGES`: "Muitas mensagens em pouco tempo. Aguarde N minutos e tente de novo.", com a espera do
    `Retry-After` arredondada para cima (a mesma função do 429 da consulta, `too-many-attempts.ts`);
  - 503 sem `code` e outros 5xx: mensagem padrão; 401: o `ReporterAccess` encerra o acesso.
- Limite de 5.000 caracteres: a API conta pontos de código; o portal conta unidades UTF-16 (`length`), que nunca são
  menos. O portal é igual ou mais estrito (um texto com emojis pode ser recusado no portal antes de chegar a 5.000
  pontos de código), e um texto aceito pelo portal nunca é recusado pela API por tamanho. Registrado em
  `MAX_MESSAGE_LENGTH` (`tracking-messages.ts`).
- Simulador no formato da API: ids opacos de 22 caracteres base64url (`SIMULADA_MSG_…`), estáveis entre leituras; 409
  com `REPORT_CLOSED` (cenário `closed`) e `MESSAGE_LIMIT_REACHED` (`limit`), 429 `TOO_MANY_MESSAGES` com
  `Retry-After: 90` (`rate-limited`), 503 sem `code` na leitura e no envio (`unavailable`), texto só com espaços
  recusado. O cenário `messages: 'missing'` (404) saiu. Conferido por `tools/mock-api/messages-contract.test.mjs`.
- Bundle inicial do portal: 418,25 → 418,60 kB (+0,35 kB, o `errorCodes`; detalhe no `plan.md` da 003).

### Resultado contra a API real

`source ~/.e2e-canal && npm run e2e:api` (Chromium), com `e2e/portal-api/tracking.spec.ts` estendido.

- **Verde.** Depois do andamento ("Recebida"), a conversa real aparece vazia ("Ainda não há mensagens."), com o campo de
  resposta e sem snackbar. O envio de uma mensagem fictícia sai com o Bearer, sem cookie e com o texto só no corpo
  (`{ body }`); a API responde 201 com exatamente `id`, `author`, `body` e `sentOn` (id de 22 caracteres base64url,
  `REPORTER`, data `AAAA-MM-DD`). O portal relê as mensagens (200) e mostra um item "Você · dd/mm/aaaa" com o texto; o
  campo fica vazio e o status continua "Recebida".
- Protocolo, chave, credencial e o texto da mensagem nunca aparecem na URL (guardas), no título ou no armazenamento;
  o "Sair" continua com 204 e 401 depois.
- Na mesma rodada, um teste do backoffice de outra feature em andamento (`e2e/backoffice-api/users.spec.ts`, passo da
  tratativa, ainda não commitado) falhou; os do portal passaram.

### Divergências com a API

| Ponto                              | Contrato              | API real / OpenAPI                                  | Efeito no front                                      |
| ---------------------------------- | --------------------- | --------------------------------------------------- | ---------------------------------------------------- |
| Contagem do limite de 5.000        | pontos de código      | o `maxLength` do JSON Schema também conta pontos    | portal conta UTF-16 (mais estrito); nada a ajustar   |
| `Retry-After` no 429 do envio      | cabeçalho em segundos | não declarado nos cabeçalhos da resposta no OpenAPI | lido com `headers.get`; sem ele, "alguns minutos"    |
| "Não só espaços" no corpo do envio | recusado com 400      | o schema do OpenAPI não expressa a regra            | o portal já bloqueia o envio só com espaços (`trim`) |

## Pendências

- A mensagem da equipe contra a API real não está no e2e real (fica nos e2e do simulador); o lado da equipe é a BREP-04.
- `pageshow` com `persisted` continua só com teste unitário (limitação registrada em `docs/validacoes/acompanhamento.md`).
