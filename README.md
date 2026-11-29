# Canal de Denúncias — Web

Front-end do Canal de Denúncias de Vazamento de Dados. Um workspace Angular com dois apps e uma lib compartilhada:

| Projeto               | O que é                                                                                  | Desenvolvimento | Produção local |
| --------------------- | ---------------------------------------------------------------------------------------- | --------------- | -------------- |
| `projects/portal`     | Portal público do denunciante (anônimo)                                                  | 4201            | 4200           |
| `projects/backoffice` | Backoffice da equipe interna                                                             | 4301            | 4300           |
| `projects/shared`     | Configuração em tempo de execução, cliente da API e componentes comuns (`@canal/shared`) | —               | —              |

Os dois apps são buildados e publicados separadamente: o código do backoffice nunca vai no bundle público, e o
backoffice pode ficar restrito à rede interna. A API fica no repositório `canal-denuncias-api`.

## Backlog

As tarefas para implementar as telas estão em [`docs/tarefas/`](docs/tarefas/README.md), com as dependências em
relação ao backlog da API.

## Stack

Angular 22 (standalone, signals, zoneless, lazy loading), Angular Material 22, Vitest, ESLint (angular-eslint) e
Prettier. Imagens servidas por `nginxinc/nginx-unprivileged`.

## Rodando localmente

Pré-requisitos: **só Docker e Docker Compose** (o plugin `docker compose`). Node e npm não são instalados na máquina:
todo comando npm roda dentro de um container, com as versões do `package-lock.json` e o Node da imagem (26.13.1). Os
comandos abaixo rodam na raiz do repositório.

### Configuração local (opcional)

Variáveis lidas pelo Compose de um `.env` na raiz (o Git ignora) ou da frente do comando:

| Variável             | Padrão                             | Uso                                                                                     |
| -------------------- | ---------------------------------- | --------------------------------------------------------------------------------------- |
| `DEV_UID`, `DEV_GID` | `1000`                             | Usuário dos containers. Ponha a saída de `id -u` e `id -g` se não forem 1000            |
| `DEV_BIND_ADDRESS`   | `127.0.0.1`                        | Endereço das portas 4201/4301/4443. No WSL2, `0.0.0.0` (o navegador do Windows alcança) |
| `DEV_API_UPSTREAM`   | `http://host.docker.internal:3000` | API atrás do proxy `/api` do `ng serve`                                                 |
| `DEV_POLL`           | (vazio)                            | Polling em ms (ex.: `1000`) com o repositório num disco sem inotify (`/mnt/c` no WSL)   |
| `CANAL_API_DIR`      | `../canal-denuncias-api`           | Repositório da API, lido pelo `api-sync`                                                |
| `E2E_BROWSERS`       | `chromium`                         | Navegadores do e2e (`chromium,firefox`)                                                 |

### Desenvolvimento com hot reload

```bash
docker compose -f docker-compose.dev.yml up -d --wait
```

Sobe o portal em http://localhost:4201 e o backoffice em http://localhost:4301, com `ng serve` e hot reload: o código
entra no container por bind e cada mudança recarrega a página. O entrypoint dos containers (`docker/dev/entrypoint.sh`)
roda `npm ci` quando o `package-lock.json` muda (na primeira subida e depois de um `git pull` que mude dependências),
com o `node_modules` num volume, nunca na máquina, e depois o `ng serve`. A primeira instalação também configura os
hooks do Git (ver [Commits](#commits)). O `-d --wait` volta quando os dois apps estão saudáveis; sem `-d`, os logs
ficam no terminal.

```bash
# o mesmo, com o simulador da API (tools/mock-api) no lugar da API
DEV_API_UPSTREAM=http://mock-api:3000 docker compose -f docker-compose.dev.yml --profile mock up -d --wait

# o backoffice também por HTTPS em https://localhost:4443
docker compose -f docker-compose.dev.yml --profile https up -d --wait

# logs (um serviço: portal ou backoffice)
docker compose -f docker-compose.dev.yml logs -f --tail 100

# para tudo; os volumes (node_modules, caches e a CA do Caddy) ficam
docker compose -f docker-compose.dev.yml --profile '*' down --remove-orphans
```

| Porta | Serviço                                                       |
| ----- | ------------------------------------------------------------- |
| 4201  | Portal (`ng serve`, hot reload)                               |
| 4301  | Backoffice (`ng serve`, hot reload)                           |
| 4443  | Backoffice por HTTPS (Caddy, profile `https`)                 |
| —     | Simulador (`mock-api`, profile `mock`, só na rede do compose) |

As portas ficam em `127.0.0.1` por padrão. No WSL2, o navegador do Windows não alcança porta presa ao loopback do
Linux: ponha `DEV_BIND_ADDRESS=0.0.0.0` no `.env` (no modo NAT, fica acessível só a partir do próprio Windows). O
ambiente de desenvolvimento e o de produção local (4200/4300) rodam juntos. A API de dev fica em
`http://localhost:3000`.

- **Proxy `/api`** (`docker/dev/proxy.portal.mjs` e `proxy.backoffice.mjs`), com as mesmas garantias do nginx: o do
  portal remove `Cookie`, `X-Forwarded-For`, `X-Real-IP` e `Forwarded` e descarta o `Set-Cookie`; o do backoffice
  repassa o cookie, o `Host` com a porta (proteção da API por origem), o IP de quem chamou e o `Date` da API.
- **Teste manual do backoffice contra a API real:** o cookie `__Host-sid` é `Secure`. Chromium e Firefox tratam
  `http://localhost` como origem segura e guardam o cookie em `http://localhost:4301`. Para um navegador que não faça
  isso, ou para testar por HTTPS, suba com o profile `https` e abra `https://localhost:4443`: o certificado é da CA
  interna do Caddy. Aceite o aviso ou instale a CA, que fica no volume `caddy_data`:
  `docker compose -f docker-compose.dev.yml cp backoffice-tls:/data/caddy/pki/authorities/local/root.crt .` (não
  commite o arquivo).
- **Sem CSP no `ng serve`:** a CSP com nonce e os Trusted Types só existem no nginx. Antes de abrir PR, confira no
  build de produção (e2e ou [produção local](#produção-local-nginx)).

### Testes e qualidade

Qualquer comando npm roda no serviço `workspace`, que usa o mesmo entrypoint (instala as dependências antes, se for
preciso):

```bash
docker compose -f docker-compose.dev.yml run --rm workspace npm test
docker compose -f docker-compose.dev.yml run --rm workspace npm run lint
docker compose -f docker-compose.dev.yml run --rm workspace npm run format:check
docker compose -f docker-compose.dev.yml run --rm workspace npm run lint:rules
docker compose -f docker-compose.dev.yml run --rm workspace npm run check:styles
docker compose -f docker-compose.dev.yml run --rm workspace npm run test:scripts
docker compose -f docker-compose.dev.yml run --rm workspace npm run build
docker compose -f docker-compose.dev.yml run --rm workspace npm run check:build
docker compose -f docker-compose.dev.yml run --rm workspace bash   # shell no container
```

### Cliente da API

O `api-sync` copia `openapi/public.json` e `admin.json` do repositório da API, montado só para leitura no container
(`../canal-denuncias-api`, ou o caminho de `CANAL_API_DIR`; sem a pasta, o Compose recusa o `run`). Depois, regere o
cliente e confira:

```bash
docker compose -f docker-compose.dev.yml run --rm api-sync
docker compose -f docker-compose.dev.yml run --rm workspace npm run api:generate
docker compose -f docker-compose.dev.yml run --rm workspace npm run api:check
```

O `api:check` regera sem rede e falha se o cliente gerado não bater com `openapi/` (o CI roda o mesmo). Os contratos
copiados entram formatados pelo Prettier no commit (lint-staged). Nunca edite `projects/shared/src/lib/api/generated/`.

## Testes de ponta a ponta

Os e2e rodam no build de produção (nginx com a CSP e os Trusted Types que a fixture `privacyGuards` confere; nunca no
`ng serve`), com o servidor simulado no lugar da API (`tools/mock-api`, com cenários e contador separados por teste pelo
cabeçalho `x-mock-session`) e o Playwright na imagem oficial `mcr.microsoft.com/playwright:v1.65.1-noble`, com Chromium
(canal `chromium`, que trata as origens de teste como seguras). O projeto de e2e (`canal-denuncias-web-e2e`) instala o
próprio `node_modules` num volume e não publica portas.

```bash
docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e
docker compose -f docker-compose.yml -f docker-compose.e2e.yml down --remove-orphans
```

O `run` espera a instalação, os apps e o simulador saudáveis e sai com o código do Playwright; o `down` remove os
containers e a rede do e2e (rode sempre, passando ou falhando; os volumes ficam). Argumentos do Playwright vão depois de
`npm run e2e --`, por exemplo
`docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e npm run e2e -- e2e/portal/home.spec.ts`.
Um e2e de cada vez: dois ao mesmo tempo disputam `e2e/report/` e `e2e/test-results/`.

**Firefox desativado temporariamente.** O Firefox continua configurado, mas fica fora da execução padrão (local e
CI). A variável `E2E_BROWSERS` escolhe os navegadores (padrão `chromium`); para incluir o Firefox:
`E2E_BROWSERS=chromium,firefox docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e`.
Motivo, lacunas de cobertura e o que é preciso para reativar: `docs/validacoes/navegadores-e2e.md`.

**Contra a API real:** com a API do `canal-denuncias-api` no ar (porta 3000; confira antes, porque sem ela os testes
falham), o arquivo `docker-compose.e2e-api.yml` roda só `e2e/backoffice-api/` e `e2e/portal-api/`, com o proxy `/api`
do backoffice e o do portal apontando para ela e o cookie real `__Host-sid`. Os fluxos com usuário pedem uma conta de
teste em `E2E_API_EMAIL` e `E2E_API_PASSWORD` (e `E2E_API_TOTP_SECRET` se o autenticador já estiver cadastrado). Essas
variáveis ficam num arquivo fora do repositório, carregado no shell no mesmo comando; o compose só as repassa do
ambiente, sem valor escrito nele:

```bash
source ~/.e2e-canal && docker compose -f docker-compose.yml -f docker-compose.e2e.yml -f docker-compose.e2e-api.yml run --rm --build e2e
docker compose -f docker-compose.yml -f docker-compose.e2e.yml -f docker-compose.e2e-api.yml down --remove-orphans
```

O envio real do portal e o acompanhamento real (`e2e/portal-api/`) criam, cada um, uma denúncia de teste no banco da
API a cada execução; o acompanhamento faz uma única abertura de acesso (o limite da API é de 10 por protocolo a cada 15
minutos). Nesse modo o backoffice é servido por HTTPS (`https://backoffice-tls:8443`, certificado de teste), porque o
Chromium não guarda o cookie `Secure` numa resposta HTTP. Os testes rodam num único processo, e cada entrada da mesma
conta usa um passo novo do autenticador (a API recusa código repetido). Os testes da equipe precisam de uma
Administradora com o autenticador cadastrado; as pessoas que eles criam ficam desativadas no banco da API no fim.

```text
e2e/
├── playwright.config.ts      # projetos fixture, portal e backoffice × navegadores de E2E_BROWSERS (sem bypassCSP)
├── fixtures/privacy-guards.ts # guardas automáticas: rede, URL, CSP/Trusted Types, armazenamento e console
├── support/                   # utilitários de layout e de chamada à API (o servidor simulado fica em tools/mock-api)
├── portal/                    # rotas, acessibilidade (axe), proxy /api, envio de denúncia, página inicial, COOP
├── backoffice/                # rotas, layout, acessibilidade (axe), proxy /api, entrada, primeiro acesso, guards,
│                              # expiração e abas, perfil, escrita de outra origem
├── backoffice-api/            # backoffice contra a API real (docker-compose.e2e-api.yml)
└── portal-api/                # envio e acompanhamento contra a API real (docker-compose.e2e-api.yml)
```

**Relatório:** fica em `e2e/report/` (fora do Git); abra `e2e/report/index.html` no navegador ou sirva pelo container do
Playwright em `http://localhost:9323`:

```bash
docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --no-deps -p 127.0.0.1:9323:9323 e2e npx playwright show-report e2e/report --host 0.0.0.0
```

No CI, o job `e2e` roda os mesmos comandos e publica o relatório como artefato.

## Reset seguro

Nunca use `down -v`: ele apaga todos os volumes do projeto de uma vez (inclusive a CA do Caddy, que o navegador pode ter
instalado). Para cada problema, um reset pontual:

```bash
# reinstalar as dependências do zero (o entrypoint roda npm ci de novo)
docker compose -f docker-compose.dev.yml run --rm workspace rm -f node_modules/.dev-package-lock.sha256
docker compose -f docker-compose.dev.yml up -d --wait --force-recreate

# limpar o cache do Angular (build e ng serve)
docker compose -f docker-compose.dev.yml run --rm workspace npx ng cache clean

# recriar os containers dos apps (por exemplo, depois de mudar o .env)
docker compose -f docker-compose.dev.yml up -d --wait --force-recreate

# refazer a imagem de desenvolvimento (depois de mudar docker/dev/Dockerfile)
docker compose -f docker-compose.dev.yml up -d --wait --build

# limpar o ambiente de e2e que ficou no ar
docker compose -f docker-compose.yml -f docker-compose.e2e.yml -f docker-compose.e2e-api.yml down --remove-orphans
```

## Produção local (nginx)

Os dois apps como em produção (nginx com os cabeçalhos de segurança e o proxy `/api`), com a API no ar em
`http://localhost:3000`:

```bash
docker compose up -d --wait
docker compose logs -f
docker compose down
```

O portal fica em http://localhost:4200 e o backoffice em http://localhost:4300. A imagem (`Dockerfile`) já traz o
`npm ci` e o build; depois de atualizar o código, suba com `--build` para refazê-la. O entrypoint da imagem
(`docker/nginx/entrypoint.sh`) gera a configuração do nginx a partir dos templates de `docker/nginx/` e sobe o nginx.
Cada app repassa `/api` para a API (`APP_API_UPSTREAM`, no compose `http://host.docker.internal:3000`), como o proxy de
produção: tudo fica no mesmo endereço, sem CORS, e o cookie de sessão da equipe (`SameSite=Strict`) funciona.

- **Proxy do portal:** remove `X-Forwarded-For`, `X-Real-IP`, `Forwarded` e `Cookie` antes de chegar à API, inclusive
  cabeçalhos de IP forjados pelo cliente, e descarta o `Set-Cookie` da resposta. Não registra acesso.
- **Proxy do backoffice:** repassa o IP real (a API audita as ações da equipe), o cookie de sessão, o `Host` original
  com a porta (`$http_host`, para a proteção da API por origem) e o `Date` da API (`proxy_pass_header Date`, base da
  correção de relógio dos avisos de expiração). Só na rota de envio de anexos da equipe
  (`/api/admin/v1/reports/:id/attachments`), aceita corpo de até 11 MB, sem guardar o corpo antes de repassar e com 60 s
  de espera da resposta; as demais rotas ficam com o limite padrão de 1 MB.

## Scripts

Os scripts do `package.json` rodam **dentro do container** (`workspace`, ou o serviço indicado); nenhum chama o Docker.

| Script                                      | Faz                                                                                                       |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run start:portal` / `start:backoffice` | `ng serve` com hot reload (comando dos serviços `portal` e `backoffice`)                                  |
| `npm run build`                             | Build de produção dos dois apps, com as estatísticas (`--stats-json`)                                     |
| `npm test`                                  | Testes unitários da lib e dos dois apps                                                                   |
| `npm run lint` / `npm run format:check`     | Qualidade (`npm run format` formata)                                                                      |
| `npm run lint:rules`                        | Prova que as regras de privacidade do lint continuam valendo                                              |
| `npm run check:build`                       | Build sem source maps, sem domínio externo, sem nada do simulador e sem o barril da lib no bundle inicial |
| `npm run check:styles`                      | Estilos do código só com tokens do design system (cor, espaço, raio, peso e `outline-variant`)            |
| `npm run api:sync`                          | Copia `openapi/public.json` e `admin.json` da API (comando do serviço `api-sync`; `--from <dir>`)         |
| `npm run api:generate`                      | Gera os clientes `@canal/shared/api/public` e `/admin`                                                    |
| `npm run api:check`                         | Regera sem rede e falha se o cliente estiver desatualizado                                                |
| `npm run test:scripts`                      | Testes dos scripts (`api:sync`, `check:build`, ambiente só com Docker) e do simulador                     |
| `npm run e2e`                               | Playwright (comando do serviço `e2e`, no container do Playwright; não sobe os apps)                       |

## Configuração em tempo de execução

Cada app lê `/config.json` antes de iniciar. A mesma imagem serve todos os ambientes; só o arquivo montado muda:

```json
{ "apiBaseUrl": "/api" }
```

- **Produção:** `"/api"`, com o proxy reverso levando `/api` para a API no mesmo domínio. É o desenho recomendado:
  o cookie de sessão da equipe (`HttpOnly`, `Secure`, `SameSite=Strict`) só funciona assim. A proteção contra
  falsificação de requisição é a da API por origem (`Sec-Fetch-Site`/`Origin` contra o `Host`), sem token: o
  `HttpClient` não usa a proteção XSRF do Angular.
- **docker compose local:** também `"/api"` (arquivos em `docker/config/`), pelo proxy do nginx de cada app.

Chamadas à API usam o prefixo `api:`, que o interceptor troca pela URL base. A política de cada app decide as
credenciais: o portal nunca envia cookies, e o backoffice envia o cookie da sessão.

```ts
http.get('api:/public/v1/categories');
```

## Imagens Docker

```bash
docker build --build-arg APP=portal -t canal-denuncias-web-portal .
docker build --build-arg APP=backoffice -t canal-denuncias-web-backoffice .
```

| Variável           | Padrão                  | Uso                                                                 |
| ------------------ | ----------------------- | ------------------------------------------------------------------- |
| `APP_API_UPSTREAM` | `http://127.0.0.1:3000` | Endereço da API atrás do proxy `/api`. Sem ele, `/api` responde 502 |

A CSP tem `connect-src 'self'` fixo: a API sempre fica atrás do proxy `/api`, no mesmo endereço do app.

Monte o `config.json` em `/usr/share/nginx/html/config.json`.

O nginx de cada app (`docker/nginx/`) envia CSP com nonce aleatório por requisição, Trusted Types, HSTS,
`X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `nosniff`, `Permissions-Policy` e COOP/CORP. O `index.html` e
o `config.json` nunca vão para cache; os arquivos com hash têm cache longo. O entrypoint substitui nos templates só as
variáveis `APP_*`; as do nginx (`$request_id`, `$host`...) ficam intactas.

## Regras de privacidade

- **O portal não registra acesso.** O nginx do portal roda com `access_log off`.
- **Nenhuma telemetria, analytics, CDN ou fonte externa.** As fontes (Roboto) vêm de `@fontsource` e ficam no bundle.
  O CI falha se o build referenciar um domínio externo conhecido. O analytics do Angular CLI está desligado.
- **Nada de `localStorage`, `sessionStorage` ou `document.cookie`.** A sessão é um cookie `HttpOnly` emitido pela API.
  O ESLint bloqueia esses usos.
- **Protocolo, chave e dados do relato nunca vão na URL.** O assistente de nova denúncia guarda o rascunho e o
  comprovante só em memória, numa rota-pai que os descarta ao sair, com aviso ao recarregar ou sair e descarte por
  inatividade (30 minutos, com aviso aos 25).
- **Nada do servidor simulado chega ao build.** Os apps não podem importar `tools/` nem `e2e/` (lint), e o
  `check:build` reprova o build que contiver um sentinela do simulador (`DV-SIMUL`, `SIMULADA`, `__mock`).
- **O acesso do denunciante fica só em memória e termina num único ponto.** O `ReporterAccess` encerra o acesso aos 15
  minutos (com aviso aos 13), no 401, no "Sair" e quando a página volta do cache de navegação: apaga a credencial,
  volta para `/consultar` com `replaceUrl` e mostra o motivo lá. O andamento e as mensagens vivem só na tela.
- **A sessão da equipe é o cookie `HttpOnly` da API e termina num único ponto.** O `StaffSession` guarda em memória só
  o usuário, as permissões efetivas e os horários de expiração informados pela API. Inatividade, limite de 8 horas, 401,
  "Sair" e saída em outra aba (`BroadcastChannel`, só eventos) passam pelo `end()`, que limpa a memória e vai ao login
  com o motivo. Menu e rotas usam as permissões do `/me`.

## Bundle inicial e o barril da lib

Código carregado sob demanda (rotas com `loadComponent`) **nunca** importa do barril `@canal/shared` um símbolo que já
está no bundle inicial (interceptors, políticas, tokens de HTTP). Quando isso acontece, o build coloca o barril inteiro,
com todos os componentes da lib, no bundle inicial (já levou o portal de 417 kB para 517 kB). Para esses símbolos, use
uma entrada secundária, como `@canal/shared/http` (`API_CALLER_HANDLES`). O `npm run build` grava as estatísticas do
esbuild e o `check:build` falha se o barril aparecer no bundle inicial.

## Telas

| Portal (8)               | Backoffice (11)                        |
| ------------------------ | -------------------------------------- |
| Início                   | Entrar (senha + MFA) e primeiro acesso |
| Aviso de privacidade     | Painel                                 |
| Nova denúncia (4 etapas) | Caixa de denúncias                     |
| Revisão e envio          | Detalhe da denúncia                    |
| Protocolo gerado         | Triagem e atribuição                   |
| Consultar denúncia       | Relatórios e exportação                |
| Acompanhamento           | Usuários e perfis                      |
| Ajuda                    | Configurações                          |
|                          | Trilha de auditoria                    |
|                          | Meu perfil                             |
|                          | Pedidos de identidade (DPO)            |

No portal, estão implementados a página inicial, a nova denúncia (etapas, anexos e identificação opcional; os anexos vão
logo depois do envio, com o andamento na tela do protocolo), a revisão, a tela do protocolo, a consulta e o
acompanhamento (andamento, mensagens e anexos, com envio, lista e download), o aviso de privacidade (com versão, data e
índice), a ajuda (perguntas frequentes em acordeão) e a página não encontrada. **Pendência do aviso:** os dados da
empresa são de demonstração (fictícios) e precisam ser trocados pelos reais antes de produção; os 3 prazos de retenção
copiam os valores atuais da API (`docs/validacoes/aviso-de-privacidade.md`).

No backoffice, estão implementados a entrada com segundo fator e o primeiro acesso, a proteção das telas por permissão,
a expiração, "Meu perfil" (com as sessões abertas), "Usuários e perfis" (lista com filtros e "Carregar mais", cadastro
com a senha provisória exibida uma única vez, nome, status, perfis e redefinição do segundo fator, com a própria linha
protegida), a caixa de denúncias (filtros na URL, inclusive por categoria, e "Carregar mais"), o detalhe com o relato e
a tratativa (fila de triagem, mudança de status pela lista da API, responsável, prioridade, conflito de interesse e
bloqueio, notas internas, linha do tempo, mensagens com o denunciante e as abas "Anexos" e "Identidade"), a fila
"Pedidos de identidade" do DPO (`/identidade/pedidos`), a trilha de auditoria (filtros na URL, detalhes e verificação de
integridade da cadeia), "Configurações" (prazos de atendimento, retenção, limite de anexos e categorias), o painel por
perfil (cartões com as atribuídas, as que aguardam triagem e as vencidas, contados numa página da caixa, com atalho para
a caixa filtrada) e "Relatórios" (indicadores agregados do período, série mensal em gráfico e tabela e exportação CSV;
grupos de 1 ou 2 denúncias aparecem como "Menos de 3"). As telas usam a API real (com o simulador nos e2e).

O simulador (`tools/mock-api`) tem:

- contas de cenário da equipe (`pronta`, `primeiro-acesso`, `troca-com-autenticador`, `bloqueada`, `desativada`,
  `sem-permissoes`; senha `senha-correta-SIMULADA`, provisória `provisoria-SIMULADA`, código `123456`), relógio
  controlado e revogação de sessões;
- as contas `admin`, `admin-2`, `analista-com-denuncias` (3 denúncias atribuídas), `gestora` (2 atribuídas), `dpo`,
  `analista-2` e `auditora`, e os cenários `users: many | only-admin`;
- 60 denúncias simuladas (com anexos nas denúncias 1, 2 e 3 e identificação nas 3, 6 e 10, com um pedido pendente na 6
  e um aprovado da Gestora na 10) e os cenários `reports`, `reportDetail`, `caseWrite`, `notes`, `unmet`,
  `staffMessages`, `reportCategories`, `staffAttachments`, `staffUpload`, `staffDownload`, `revealQueue`,
  `revealWindowSeconds` e `identityService`;
- 120 registros de auditoria e os cenários `audit` e `verification`;
- indicadores agregados (resumo, série mensal e CSV, com supressão `"<3"`) e os cenários `reporting`, `monthly` e
  `reportingExport`;
- parâmetros, categorias (a lista pública lê as ativas) e sessões próprias, com os cenários `settings`, `sessions` e
  `rateLimitRetryAfter`;
- para o denunciante, detecção do tipo do anexo pelos bytes, recusa do arquivo de teste EICAR, um anexo da equipe ligado
  à última mensagem e os cenários `attachments` e `submit: 'identity-unavailable'`.

## Commits

Conventional Commits, validados pelo `commitlint` no hook `commit-msg`. O `lint-staged` formata e roda o ESLint nos
arquivos alterados no `pre-commit`. Os dois rodam dentro do container: os hooks (`.husky/pre-commit` e
`.husky/commit-msg`) chamam `docker compose -f docker-compose.dev.yml run --rm --no-deps -T workspace ...`, então a
máquina só precisa de Docker e de `sh`. A primeira subida do [ambiente de desenvolvimento](#desenvolvimento-com-hot-reload)
configura os hooks (`core.hooksPath`); antes dela, o Git não os roda. Worktrees do Git não funcionam com os hooks (o
`.git` delas aponta para fora do repositório montado no container).
