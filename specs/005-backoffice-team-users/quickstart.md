# Quickstart: validar a gestão da equipe

## Pré-requisitos

- Node 26 (`.tool-versions`), Docker e `npm ci`.
- Contrato atualizado: `npm run api:sync && npm run api:generate` (rotas de usuários com tipos; `npm run api:check`
  verde).

## 1. Contra o simulador

```bash
npm run dev:mock-api        # simulador com as rotas de equipe (contas de cenário em contracts/mock-users-api.md)
npm run start:backoffice     # http://localhost:4300
```

Roteiros manuais (conta `admin.SIMULADA`):

1. **Lista**: abrir "Usuários e perfis"; filtrar por status e por perfil; com o cenário `users: many`, "Carregar mais"
   até acabar, sem repetir ninguém.
2. **Cadastro**: cadastrar uma pessoa; a senha provisória aparece uma vez; copiar; fechar; voltar e recarregar sem que
   ela reapareça; repetir com o mesmo e-mail e ver o erro no campo. **Medir (SC-001)**: cadastro e cópia em menos de
   1 minuto.
3. **Status**: bloquear, reativar e desativar outra pessoa (confirmação com o aviso de sessões); desativar a
   `analista-com-denuncias` e ver a mensagem com 3 denúncias; na própria linha, não há ações de status.
4. **Perfis**: mudar os perfis de outra pessoa; na própria linha, controles desabilitados com a explicação; com
   `users: only-admin`, tirar o perfil de Administrador da última Administradora e ver a mensagem própria.
5. **Segundo fator**: redefinir o de outra pessoa (confirmação) e ver o chip "Sem segundo fator".
6. **Sem permissão**: entrar com `sem-permissoes.SIMULADA` e conferir que "Usuários e perfis" não aparece e o endereço mostra
   acesso negado.

## 2. Verificações automáticas

```bash
npm run lint && npm run lint:rules
npm test
npm run test:scripts                  # simulador, inclusive users.mjs
npm run build && npm run check:build  # bundle inicial do backoffice medido; sem sentinelas no build
npm run api:check
npm run e2e                           # Chromium, guardas de privacidade em todos os testes
```

## 3. Contra a API real

Com a API do `canal-denuncias-api` rodando no host (`docker compose --profile app up -d`) e a conta de Administrador de
teste carregada no terminal pelo arquivo local do usuário (fora do repositório, nunca lido nem impresso):

```bash
source ~/.e2e-canal && npm run e2e:api
```

Esperado: os testes da feature 004 e os de `e2e/backoffice-api/users.spec.ts` verdes (lista, cadastro com a senha uma
vez, nome, perfis, bloqueio com a sessão da pessoa recusada logo depois, reativação, redefinição do segundo fator e
desativação das pessoas criadas no fim). Conferir depois que `git grep` não encontra nenhuma credencial.

As pessoas criadas pelos testes ficam no banco da API, desativadas (ninguém é apagado), com um marcador por execução
no e-mail; cada rodada faz uma única entrada da conta de teste, o que conta para o limite de tentativas da API. Rodar
muitas vezes seguidas pode esbarrar nesse limite; espere alguns minutos entre as rodadas.
