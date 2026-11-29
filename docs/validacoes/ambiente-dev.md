# Ambiente de desenvolvimento em Docker (D73)

Data: 2026-11-28. Pedido do usuário: um compose de desenvolvimento com hot reload, que sirva para os testes
unitários, os e2e e os testes manuais. O registro de decisões fica no `docs/adr/README.md` da API: esta é a D73 (a D72
é o ambiente de desenvolvimento da API, com o Vault persistente).

## Atualização da feature 016 (2026-11-29): só Docker no host

Pedido do usuário: o host de quem desenvolve tem só Docker e Docker Compose, sem Node, npm, asdf ou make; qualquer
comando npm roda no container, e nenhum script do `package.json` chama o Docker. Sem atalhos (nenhum script sh de
conveniência nem Makefile): o README documenta os comandos `docker compose` completos. Ajuste pedido em seguida: um
único `up` sobe cada ambiente (dev e produção local), com um entrypoint sh por ambiente, e o README fica só com
comandos e explicação direta (sem o stack antigo, códigos de decisão ou Spec Kit). A mesma mudança vale para a API
(feita no repositório dela). Esta atualização substitui o que a decisão original diz sobre `npm run dev:*`,
`scripts/dev.sh`, `scripts/e2e.sh`, `scripts/e2e-api.sh`, `docker-compose.dev-e2e.yml`, o serviço `install` e o
`docker/dev/install.sh`, que foram removidos.

- **Um `up` por ambiente:** `docker compose -f docker-compose.dev.yml up -d --wait` (portal e backoffice com hot
  reload) e `docker compose up -d --wait` (nginx, como em produção).
- **Entrypoint de dev** (`docker/dev/entrypoint.sh`, usado por `portal`, `backoffice`, `workspace` e `api-sync`):
  começa como root só para entregar os volumes a `DEV_UID:DEV_GID`, roda `npm ci` quando o hash do
  `package-lock.json` muda (o `prepare` do husky configura o `core.hooksPath`) e executa o comando do serviço sem
  root. Portal e backoffice sobem juntos: uma trava `flock` no volume do cache do npm faz só um deles instalar. Fica no
  bind (não na imagem), para uma mudança valer no próximo `up` sem rebuild.
- **Entrypoint de produção** (`docker/nginx/entrypoint.sh`, `ENTRYPOINT` do `Dockerfile`): gera
  `/etc/nginx/conf.d/<nome>` de cada template com `envsubst` restrito às variáveis `APP_*` (as do nginx, como
  `$request_id` do nonce, ficam intactas), confere com `nginx -t` e sobe o nginx. O `npm ci` e o build ficam na
  imagem. O `HEALTHCHECK` ganhou `--start-interval=1s`, para o `up --wait` não esperar o primeiro intervalo de 30 s.
- **Imagem de dev** (`docker/dev/Dockerfile`): `node:26.13.1-trixie-slim` com `git` e `safe.directory /work`, para o
  `api:check`, o lint-staged, o commitlint e o husky no container.
- **Scripts do `package.json`** só os que rodam no container: `start:*` (agora com host, porta e proxy do container,
  comando dos serviços dos apps), `build*`, `test`, `lint`, `format*`, `prepare`, `lint:rules`, `check:*`, `api:*`,
  `test:scripts` e `e2e` (`playwright test`, o comando do container do Playwright). Saem `e2e:api` (o alvo vem do
  `E2E_TARGET` do compose) e todos os `dev:*`. `scripts/docker-only.test.mjs` reprova a volta deles.
- **`api:sync`**: serviço `api-sync`, com `${CANAL_API_DIR:-../canal-denuncias-api}` montado só para leitura em
  `/canal-denuncias-api` (o `../canal-denuncias-api` visto de `/work`), como o `CANAL_WEB_DIR` da API. Fica fora do
  `workspace` e com `create_host_path: false`, para a falta do repositório da API não quebrar os testes e os hooks nem
  criar uma pasta vazia no host.
- **e2e**: `docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e` e depois o `down
--remove-orphans` dos mesmos arquivos (com `-f docker-compose.e2e-api.yml` no real). O `run` espera a instalação e
  os serviços saudáveis e sai com o código do Playwright. O projeto `canal-denuncias-web-e2e` (o `name` do e2e substitui
  o do compose de produção) tem o próprio `install` (o `workspace` do dev com `command: true`) e os próprios volumes,
  porque sem Node no host não há `node_modules` no repositório, e compartilhar o volume do dev entre projetos gera aviso
  a cada execução ou exige `external: true` (que quebra no CI). O e2e real usa o mesmo projeto.
- **Credenciais do e2e real**: `E2E_API_EMAIL`, `E2E_API_PASSWORD` e `E2E_API_TOTP_SECRET` sem valor no compose
  (passagem do ambiente), carregadas com `source ~/.e2e-canal &&` no mesmo comando.
- **Hooks**: `.husky/pre-commit` e `.husky/commit-msg` rodam o lint-staged e o commitlint com `docker compose -f
docker-compose.dev.yml run --rm --no-deps -T workspace`. Sem `HUSKY=0` nos containers: o `prepare` do `npm ci` do
  container configura o `core.hooksPath`. O `pre-commit` repassa o `GIT_INDEX_FILE` (índice temporário de `commit -a`)
  com o caminho de dentro do container. Worktrees do Git não funcionam com os hooks.
- **UID**: `DEV_UID` e `DEV_GID` (padrão 1000) no `.env` local, também para o e2e (antes `E2E_UID`, exportado pelos
  scripts). O CI usa o UID do runner.
- **CI**: o job `quality` continua com Node direto; o job `e2e` roda os comandos do README, sem Node.

### Validação da feature 016

Todos os comandos rodaram como estão no README, num shell sem Node no `PATH`
(`env -i HOME=$HOME PATH=/usr/local/bin:/usr/bin:/bin`, com `command -v node` vazio), em 2026-11-29:

- Dev do zero: depois de remover só o volume `canal-denuncias-web-dev_node_modules`, `docker compose -f
docker-compose.dev.yml up -d --wait` subiu o portal e o backoffice saudáveis em 22 s; o entrypoint de um deles
  rodou o `npm ci` (465 pacotes, com o `prepare` do husky) e o outro esperou a trava. Hot reload: mudança em `main.ts`
  dos dois apps com `Page reload sent to client(s)`. Simulador (`--profile mock`): categorias simuladas pelo proxy.
- Produção do zero: depois de remover as imagens `canal-denuncias-web-portal` e `-backoffice`, `docker compose up -d
--wait` buildou e subiu os dois nginx saudáveis; CSP com nonce diferente por requisição, HSTS e `X-Frame-Options`,
  `proxy_pass` com o `APP_API_UPSTREAM` e o proxy `/api` respondendo. O passo de cabeçalhos do CI (`docker run` da
  imagem, sem compose) passou, com o nginx como UID 101.
- `npm test` (887 testes: 107 da lib, 323 do portal, 457 do backoffice), `lint`, `format:check`, `lint:rules`,
  `check:styles`, `test:scripts` (243, com `scripts/docker-only.test.mjs`, que falhou antes da mudança), `build` e
  `check:build` pelo `workspace`, verdes.
- `api-sync` + `api:generate` sem diferença com os contratos que o front usa (os do commit `f19a6ca` da API, por
  `CANAL_API_DIR`, e Prettier em `openapi/`); `api:check` verde. Sem a pasta da API, o Compose recusa o `run` e não
  cria nada no host. Os contratos atuais da API (commits `31df1b7` e `ba6bec5`) já são mais novos que os do front:
  sincronizá-los fica para outra feature.
- e2e no simulador: 498 passaram (Chromium), duas vezes (antes e depois do ajuste dos entrypoints); `run` com código de
  saída do Playwright (1 com `--grep` sem testes) e `down` limpando containers e rede. Relatório servido em
  `http://localhost:9323` pelo comando do README.
- e2e real: antes do ajuste, 8 passaram e 1 foi pulado (primeiro acesso de conta sem autenticador, que a conta de teste
  já não é). REAL_E2E_PLACEHOLDER
- Hooks num clone descartável, com projeto Compose próprio: a primeira instalação pelo entrypoint configurou o
  `core.hooksPath`; mensagem fora do padrão recusada pelo commitlint; `.ts` mal formatado entrou formatado; `git
commit -a` (índice temporário) também.

## Decisão

- **Compose separado** (`docker-compose.dev.yml`, projeto `canal-denuncias-web-dev`). O `docker-compose.yml` (nginx
  como em produção, 4200/4300), os `docker-compose.e2e*.yml`, `scripts/e2e.sh`, `scripts/e2e-api.sh` e o CI não mudam
  (ver a atualização da feature 016 acima).
- **`ng serve` em container**, imagem `node:26.13.1-trixie-slim` (mesma versão do `.tool-versions`, npm 11.20.0;
  Debian, como a imagem do Playwright, para o mesmo `node_modules` servir aos dois). Código por bind e `node_modules`,
  cache do Angular e cache do npm em volumes. O serviço `install` roda `npm ci` só quando o hash do
  `package-lock.json` muda. Os containers rodam com o UID/GID do host (o `install` começa como root só para entregar
  os volumes) e com `HUSKY=0`, para não mexer no `.git` do host.
- **Portas novas, em `DEV_BIND_ADDRESS` (padrão 127.0.0.1; no WSL2, 0.0.0.0 para o navegador do Windows):** portal 4201, backoffice 4301, backoffice por HTTPS 4443. As 4200/4300 seguem com
  o compose de produção, e os dois rodam juntos.
- **Proxy `/api` em arquivos próprios** (`docker/dev/proxy.portal.mjs` e `proxy.backoffice.mjs`, passados com
  `--proxy-config`; o `proxy.conf.json` e o `angular.json` não mudam). Garantias iguais às do nginx:
  - portal: remove `Cookie`, `X-Forwarded-For`, `X-Real-IP` e `Forwarded` da requisição e `Set-Cookie` da resposta;
  - backoffice: `Host` original com a porta (`changeOrigin: false`), cookie nos dois sentidos, `X-Forwarded-For` com o
    IP de quem chamou no fim, `X-Real-IP` trocado por esse IP, `Forwarded` removido e o `Date` da API intacto.
  - destino em `DEV_API_UPSTREAM`: padrão a API de dev no host (`http://host.docker.internal:3000`), ou o simulador
    (`http://mock-api:3000`, profile `mock`, sem porta no host porque a 3000 é da API).
- **Cookie `__Host-sid` (Secure) no teste manual:** `http://localhost:4301` basta no Chromium e no Firefox, que tratam
  `localhost` como origem segura. Para outro navegador ou para testar por HTTPS, o profile `https` sobe um Caddy em
  `https://localhost:4443` (CA interna, como no `e2e:api`), que preserva o `Host` (`localhost:4443`) até a API.
- **e2e continuam no build de produção.** A CSP com nonce e os Trusted Types só existem no nginx, a fixture
  `privacyGuards` os confere, e `bypassCSP` é proibido; rodar os e2e no `ng serve` exigiria afrouxar a CSP ou os
  testes. `npm run dev:e2e` e `dev:e2e:api` usam os mesmos compose dos e2e atuais mais `docker-compose.dev-e2e.yml`,
  que só monta no Playwright o `node_modules` do volume de dev (o host não precisa de `npm ci`). Só Chromium, como no
  resto (`E2E_BROWSERS`).
- **Sem CSP no `ng serve`.** O dev server do Angular injeta scripts do hot reload e não tem nonce por requisição; a
  CSP de produção não é copiada para ele. Conferir a CSP é papel do e2e e do compose de produção.

## Validação (2026-11-28)

- `npm run dev:up`: portal e backoffice saudáveis em cerca de 20 s na primeira subida (`npm ci` de 15 s incluído).
- Hot reload: uma mudança em `main.ts` de cada app apareceu na página aberta no Chromium em menos de 0,5 s
  (`Page reload sent to client(s)`), em 4201, 4301 e também em `https://localhost:4443`.
- Proxy, com um servidor de eco no lugar da API: o portal não repassou `Cookie`, `X-Forwarded-For`, `X-Real-IP` nem
  `Forwarded` e não devolveu `Set-Cookie`; o backoffice repassou o cookie e `Host: localhost:4301`, trocou o
  `X-Real-IP` forjado, removeu o `Forwarded` e devolveu o `Date` do servidor (fixado em 2030) sem mudança.
- Cookie `__Host-sid; Secure; HttpOnly; SameSite=Strict`: guardado e reenviado no Chromium e no Firefox em
  `http://localhost:4301` e em `https://localhost:4443`.
- `npm run dev:up:mock`: o portal recebeu as categorias simuladas pelo proxy.
- `npm run dev:test` (379 testes) e `npm run dev:lint` verdes.
- `npm run dev:e2e`: 244 passaram (Chromium), sem outro e2e rodando ao mesmo tempo.
- `npm run dev:e2e:api` contra a API de dev: 3 passaram, 1 pulado e 3 falharam, os três com usuário de teste, que
  não passa da etapa da senha (a conta de teste está sem o segundo fator utilizável desde que o Vault da API perdeu as
  chaves); os testes sem usuário passaram.

## Limites

- Dois e2e ao mesmo tempo no mesmo repositório (qualquer combinação de `e2e` e `dev:e2e`) disputam
  `e2e/test-results/` e `e2e/report/`; rode um de cada vez.
- O `npm ci` do container ignora os scripts de instalação ainda não aprovados pelo npm 11 (`allowScripts`), como no
  host.
