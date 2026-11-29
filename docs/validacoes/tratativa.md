# Tratativa do caso contra a API real

Feature 008 (BCASE-01 a BCASE-06, BREP-03 e o resto da BREP-06), em 2026-11-28, contra a API de desenvolvimento
(`canal-denuncias-api`, features 011 e 012; D72) em `http://localhost:3000`.

## Como o teste é montado

O fluxo entra no teste da equipe, `e2e/backoffice-api/users.spec.ts` (research R16), com a Gestora que o próprio teste
cria e que já está logada no segundo contexto. Não há nenhuma entrada a mais:

1. No passo "nome e perfis", a pessoa ganha também o perfil de Analista, além de Auditor, para poder ser responsável.
2. Depois do passo da caixa, ela confere a fila de triagem (as duas listas). No detalhe da denúncia enviada pelo portal,
   ela inicia a triagem, define a prioridade "Alta", atribui a si mesma e encaminha para apuração. Também registra uma
   nota.
   - "Aguardar o denunciante" aparece indisponível com "Envie uma mensagem ao denunciante antes." (feature 012 da API).
     Uma mensagem da equipe é criada por `fetch` na mesma origem (`POST /reports/:id/messages`), porque a tela de
     mensagens fica para a próxima feature.
   - Depois disso ela aguarda o denunciante (prazo de resposta visível, prazo da equipe suspenso), retoma, conclui com
     desfecho e justificativa, confere a linha do tempo e arquiva.
3. Uma segunda denúncia, enviada pela rota pública sem login, é aberta pela caixa. A Gestora declara conflito, volta
   para a caixa com o aviso e recebe "não encontrada ou sem acesso" ao reabrir pelo endereço.
4. A pessoa é desativada no fim. O caso termina arquivado, então a regra de denúncia aberta atribuída não recusa a
   desativação. Se o teste falhar no meio, o `finally` retira a atribuição pela sessão da Gestora, por `fetch` na mesma
   origem, antes de desativar.

## Entradas por execução de `npm run e2e:api`

Limite: no máximo 10 por conta a cada 15 minutos. As contagens são as mesmas da feature 007:

| Conta                             | Senha (sign-in) | Código do autenticador                   | Total |
| --------------------------------- | --------------- | ---------------------------------------- | ----- |
| Administradora de teste           | 3               | 4 (1 errado de propósito, 3 aceitos)     | 7     |
| Gestora criada pelo teste         | 3               | 2 (cadastro do autenticador e 1 entrada) | 5     |
| E-mail inexistente (login negado) | 1               | 0                                        | 1     |

## Resultado

O teste rodou com `source ~/.e2e-canal && npm run e2e:api` (Chromium), pela trava compartilhada e com 15 minutos entre as
rodadas:

1. **Primeira rodada:** reprovada. O teste leu o id da denúncia na URL antes de a navegação para o detalhe terminar. Na
   mesma rodada, o acompanhamento do portal também falhou, porque ainda esperava as mensagens indisponíveis; essa parte é
   da mudança de outro agente.
2. **Segunda rodada:** a tratativa inteira passou contra a API real, inclusive a mensagem da equipe e o aguardar. O
   passo do conflito leu a URL da segunda denúncia cedo, pelo mesmo motivo da primeira rodada.
3. **Terceira rodada:** **verde**, 8 passaram e 1 pulado (o primeiro acesso de conta sem autenticador, que não se aplica
   à conta de teste). O envio e o acompanhamento reais do portal passaram na mesma rodada.

Cada rodada deixa no banco de desenvolvimento:

- três denúncias de teste:
  - a do envio do portal;
  - a da tratativa, arquivada e com nota, mensagem da equipe e justificativa;
  - a do conflito, recebida e com a Gestora bloqueada;
- uma pessoa desativada.

## Mensagens, filtro por categoria e bloqueio contra a API real (T021 da feature 012) · 2026-11-28

No mesmo teste da equipe (`e2e/backoffice-api/users.spec.ts`), sem nenhuma entrada a mais da Administradora:

- **Caixa:** a Gestora filtra por status e pela categoria da denúncia enviada (lista de `GET /report-categories`); a
  volta do detalhe mantém os dois filtros na URL.
- **Tratativa:** a mensagem da equipe que liberava "Aguardar o denunciante" deixou de ser criada por `fetch` e passou a
  ser enviada pela aba "Mensagens"; a mensagem aparece com o nome da pessoa e o botão fica disponível sem recarregar
  (estado do caso relido pela tela).
- **Conflito:** antes de declarar conflito sobre a segunda denúncia, a Gestora abre "Bloquear pessoa" e se vê na lista
  de bloqueáveis (`GET /blockable-users`) com os perfis; volta sem bloquear.

**Resultado:** verde na primeira rodada (`source ~/.e2e-canal && npm run e2e:api`, pela trava e com 15 minutos desde a
rodada anterior): 8 passaram e 1 pulado (o primeiro acesso de conta sem autenticador). A rodada deixa no banco de
desenvolvimento o mesmo de antes (três denúncias de teste e uma pessoa desativada), mais a mensagem da equipe enviada
pela tela.
