# Research: Desenvolvimento só com Docker (feature 016)

## R1. Imagem de desenvolvimento com `git`

- **Decisão:** imagem própria `canal-denuncias-web-dev:node-26.13.1` (`docker/dev/Dockerfile`), a partir de
  `node:26.13.1-trixie-slim`, com `git` e `safe.directory /work` no nível do sistema. Usada por `install`, `portal`,
  `backoffice` e `workspace` do `docker-compose.dev.yml`.
- **Motivo:** o `api:check` chama `git diff`, o lint-staged usa o Git, e o `prepare` do husky roda `git config
core.hooksPath` durante o `npm ci` do container. A imagem oficial do Node não tem `git`. O `safe.directory` cobre o
  caso de o UID do container não ser o dono do repositório (por exemplo, `DEV_UID` não configurado num host com outro
  UID).
- **Alternativas:** instalar `git` no `command` de cada serviço (lento e repetido); usar a imagem do Playwright para as
  ferramentas (Ubuntu, Node de outra versão).

## R2. e2e com `run --rm e2e`, healthchecks e `down`

- **Decisão:** o comando de e2e é `docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e`;
  o `depends_on` do serviço `e2e` espera `install` terminar e `portal`, `backoffice` e `e2e-api` saudáveis; o código de
  saída do `run` é o do Playwright. A limpeza é `docker compose -f docker-compose.yml -f docker-compose.e2e.yml down
--remove-orphans` (sem `-v`).
- **Projeto:** `docker-compose.e2e.yml` declara `name: canal-denuncias-web-e2e`, que substitui o `name` do
  `docker-compose.yml`, para o e2e não colidir com o compose de produção (4200/4300). O e2e real usa o mesmo projeto
  (os dois nunca rodam juntos, porque disputam `e2e/report/`).
- **Alternativas:** manter `up --abort-on-container-exit --exit-code-from e2e` (exigiria o script sh para garantir o
  `down`; o pedido proíbe atalhos).

## R3. `node_modules` do e2e

- **Decisão:** o projeto de e2e tem o próprio serviço `install` (`extends` do `install` do `docker-compose.dev.yml`) e
  os próprios volumes (`node_modules`, `npm_cache`, `angular_cache`). O Playwright monta esse `node_modules`.
- **Motivo:** sem Node no host, o `node_modules` do repositório não existe; o e2e precisa instalar sozinho (também no
  CI). Compartilhar o volume do ambiente de dev entre projetos do Compose gera o aviso "volume already exists but was
  created for project …" a cada execução (testado no Compose 2.35) ou exige `external: true`, que quebra numa máquina
  sem o ambiente de dev. O custo é um `npm ci` a mais na primeira execução do e2e.

## R4. `api:sync` no container

- **Decisão:** serviço de ferramentas `api-sync` (profile `tools`, `extends` do `workspace`), que monta
  `${CANAL_API_DIR:-../canal-denuncias-api}` em `/canal-denuncias-api`, só leitura, e roda `npm run api:sync`. Como o
  repositório fica em `/work`, o caminho padrão do `scripts/api-sync.mjs` (`../canal-denuncias-api/openapi`) resolve
  sem mudar o script. Espelha o `CANAL_WEB_DIR` da API.
- **Motivo de ser um serviço à parte:** o bind usa `create_host_path: false`, para o Compose não criar uma pasta vazia
  (com dono root) no host de quem não tem o repositório da API. Se o bind ficasse no `workspace`, a falta da pasta
  quebraria também os testes e os hooks; no `api-sync`, só o próprio `api:sync` falha, com a mensagem do Compose, e o
  README diz para informar `CANAL_API_DIR`.

## R5. Hooks no container

- **Decisão:** `.husky/pre-commit` e `.husky/commit-msg` chamam `docker compose -f docker-compose.dev.yml run --rm
--no-deps -T workspace npx --no-install <ferramenta>`. O `install` deixa de ter `HUSKY=0`, para o `prepare` configurar
  `core.hooksPath` no `npm ci` do container. O `pre-commit` repassa `GIT_INDEX_FILE` (traduzido para `/work/...`) quando
  o Git usa um índice temporário (`commit -a`, `commit <caminho>`).
- **Motivo:** `--no-deps` evita esperar o `install` (o `node_modules` já existe); `-T` porque o hook nem sempre tem
  terminal.
- **Limite:** worktrees do Git (`.git` como arquivo apontando para fora do repositório) não funcionam no container.

## R6. Scripts que ficam

- **Decisão:** ficam `ng`, `start:portal`/`start:backoffice` (agora com host, porta e proxy do container, usados pelos
  serviços), `build*`, `test`, `lint`, `format*`, `prepare`, `lint:rules`, `check:*`, `api:*`, `test:scripts` e `e2e`
  (passa a ser o comando que o container do Playwright executa: `playwright test -c e2e/playwright.config.ts`). Saem
  `e2e:api` (o alvo vem de `E2E_TARGET` no compose) e todos os `dev:*` (o `dev:mock-api` é o serviço `mock-api`).

## R7. CI

- **Decisão:** o job `quality` continua com Node direto. O job `e2e` troca `npm ci` + `npm run e2e` pelos comandos do
  README, com `DEV_UID`/`DEV_GID` do runner (UID 1001), e o `down` em passo `if: always()`.

## A1. Ajuste pedido pelo usuário (2026-11-29): um `up` por ambiente e um entrypoint sh por ambiente

- **Pedido:** só `docker compose -f docker-compose.dev.yml up` (dev) e `docker compose up` (produção) para subir a
  aplicação; o `npm ci` da primeira vez deixa de ser passo manual; um script sh de entrypoint por ambiente com toda a
  inicialização; README sem o stack antigo, sem códigos de decisão e sem o Spec Kit.
- **Dev:** `docker/dev/entrypoint.sh` substitui o `docker/dev/install.sh` e o serviço `install`. Começa como root só
  para entregar os volumes a `DEV_UID:DEV_GID`, roda `npm ci` quando o hash do `package-lock.json` muda (o `prepare`
  configura os hooks) e executa o comando do serviço sem root. Portal e backoffice sobem juntos: uma trava `flock` no
  volume do cache do npm (fora do `node_modules`, que o entrypoint esvazia) faz só um deles instalar. O entrypoint fica
  no bind (`/work/docker/dev/entrypoint.sh`), não na imagem, para valer no próximo `up` sem rebuild. O `workspace` e o
  `api-sync` usam o mesmo entrypoint, então os hooks e qualquer `run` instalam antes, se preciso. O `install` do e2e
  passa a ser o `workspace` com `command: true` (`extends`).
- **Produção:** `docker/nginx/entrypoint.sh` gera `/etc/nginx/conf.d/<nome>` de cada template com `envsubst` restrito
  às variáveis `APP_*` (o mesmo que o `NGINX_ENVSUBST_FILTER=APP_` fazia no entrypoint da imagem base), confere com
  `nginx -t` e sobe o nginx. Os demais scripts do entrypoint da base não se aplicam (o `default.conf` da base é
  removido, não há `resolver` nos templates nem ajuste de workers). `HEALTHCHECK` com `--start-interval=1s`, para o
  `up --wait` não esperar o primeiro intervalo de 30 s.
