# Quickstart: Administração do backoffice

## Pré-requisitos

`npm ci`; Docker para os e2e. Contra a API real: API rodando no host (porta 3000) e a conta de teste em
`~/.e2e-canal` (carregada no mesmo comando, nunca lida).

## Desenvolvimento

```bash
npm run dev:up:mock      # backoffice em http://localhost:4301 com o simulador
```

Contas do simulador (senha `senha-correta-SIMULADA`, código `123456`): `admin` (prazos de atendimento e categorias,
retenção só leitura), `dpo` (retenção, prazos de atendimento só leitura), `gestora` (sem "Configurações").

## Validação

1. **US1/US2**: entrar como `admin`, abrir "Configurações", mudar "Prazo de triagem" para 48 e salvar ("Prazo salvo.");
   digitar 0 e ver "Use um valor de 1 a 720 horas." sem requisição. Entrar como `dpo`, mudar "Retenção de denúncias
   inválidas" e conferir o aviso de retenção.
2. **US3**: como `admin`, criar `SIMULADA_NOVA`, repetir o código (erro no campo), editar a ordem, desativar e conferir
   que some de `/api/public/v1/categories`.
3. **US4**: abrir o backoffice em dois contextos com a mesma conta; em "Meu perfil", encerrar a outra sessão; no outro
   contexto, a próxima ação leva ao login. "Sair desta sessão" leva ao login com "Você saiu do backoffice.".
4. **US5**: simulador com `signIn: 'rate-limited'`; tentar entrar, ver "Aguarde 14 minutos" e "Entrar" indisponível.

## Testes

```bash
npm test
npm run test:scripts                     # simulador e contrato
npm run lint && npm run format:check && npm run check:styles
npm run build && npm run check:build
npm run e2e
source ~/.e2e-canal && npm run e2e:api   # só no fim; com outros agentes no repo, pela trava do e2e
```
