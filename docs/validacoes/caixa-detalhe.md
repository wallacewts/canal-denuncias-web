# Caixa e detalhe de denúncias contra a API real

Feature 007 (BREP-01, BREP-02 e BREP-06 sem a parte de conflito), em 2026-11-28, contra a API de desenvolvimento
(`canal-denuncias-api`, feature 009; D72) em `http://localhost:3000`.

## Como o teste é montado

A conta de teste é Administradora e não lê denúncias (`reports.list` e `reports.read` são de Gestor, DPO e Analista).
O fluxo entra no teste da equipe, `e2e/backoffice-api/users.spec.ts` (research R11, correção A1 do analyze):

1. A Administradora entra **uma vez** e cadastra uma pessoa com perfil de Gestora de compliance (marcador por execução no
   e-mail).
2. Num segundo contexto, a pessoa faz o primeiro acesso (troca de senha e autenticador; segredo só na memória do teste).
3. O teste envia uma denúncia fictícia pela rota pública do portal (`http://portal:8080/api/public/v1/reports`, proxy do
   portal apontando para a API real) e marca o protocolo como sensível.
4. A Gestora abre a caixa, filtra por "Recebida", acha o protocolo (com "Carregar mais" se preciso), abre o detalhe,
   confere o relato e o título sem protocolo e volta para a caixa com o filtro.
5. O resto do teste da equipe segue (bloqueio, reativação, redefinição do segundo fator) e a pessoa fica desativada no
   fim, também em caso de falha.

## Entradas por execução de `npm run e2e:api`

Limite combinado com o usuário: no máximo 8 por conta a cada 15 minutos (a API limita a 10).

| Conta                             | Senha (sign-in) | Código do autenticador                   | Total |
| --------------------------------- | --------------- | ---------------------------------------- | ----- |
| Administradora de teste           | 3               | 4 (1 errado de propósito, 3 aceitos)     | 7     |
| Gestora criada pelo teste         | 3               | 2 (cadastro do autenticador e 1 entrada) | 5     |
| E-mail inexistente (login negado) | 1               | 0                                        | 1     |

As entradas da Administradora são as de `real-api.spec.ts` (entrada completa e código errado) e a única do teste da
equipe; a caixa não acrescentou nenhuma. O portal é anônimo.

## Resultado

`source ~/.e2e-canal && npm run e2e:api` (Chromium), uma execução: **verde**, 7 passaram e 1 pulado (o primeiro acesso
de conta sem autenticador, que não se aplica à conta de teste). O envio real do portal (`e2e/portal-api/`) passou na
mesma execução.

Cada execução deixa no banco de desenvolvimento duas denúncias de teste (a do portal e a da caixa) e uma pessoa
desativada.
