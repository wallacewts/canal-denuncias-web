# Canal de Denúncias — Web

Front-end do Canal de Denúncias de Vazamento de Dados. Um workspace Angular com dois apps e uma lib compartilhada:

| Projeto               | O que é                                                                                  | Porta local |
| --------------------- | ---------------------------------------------------------------------------------------- | ----------- |
| `projects/portal`     | Portal público do denunciante (anônimo)                                                  | 4200        |
| `projects/backoffice` | Backoffice da equipe interna                                                             | 4300        |
| `projects/shared`     | Configuração em tempo de execução, cliente da API e componentes comuns (`@canal/shared`) | —           |

Os dois apps são buildados e publicados separadamente: o código do backoffice nunca vai no bundle público, e o
backoffice pode ficar restrito à rede interna. A API fica no repositório `canal-denuncias-api`.

## Backlog

As tarefas para implementar as telas estão em [`docs/tarefas/`](docs/tarefas/README.md), com as dependências em
relação ao backlog da API.

## Stack

Angular 22 (standalone, signals, zoneless, lazy loading), Angular Material 22, Vitest, ESLint (angular-eslint) e
Prettier. Imagens servidas por `nginxinc/nginx-unprivileged`.

## Rodando localmente

Pré-requisitos: Node.js 26 e Docker. A versão exata do Node fica em `.tool-versions` (`asdf install` instala). Os testes
de ponta a ponta (`npm run e2e`) rodam no container do Playwright e usam o servidor simulado da API
(`tools/mock-api/server.mjs`).

```bash
npm ci
npm run start:portal       # http://localhost:4200
npm run start:backoffice   # http://localhost:4300
```

Em desenvolvimento, `ng serve` repassa `/api` para `http://localhost:3000` (ver `proxy.conf.json`), então a API fica
no mesmo domínio, como em produção. Sem a API, `npm run dev:mock-api` sobe o servidor simulado nessa porta, com
protocolo e chave simulados (`DV-SIMUL-ADO00`).

Para rodar como em produção (nginx com os cabeçalhos de segurança e o proxy `/api`), com a API rodando no host em
`http://localhost:3000`:

```bash
docker compose up -d --build
```

Cada app repassa `/api` para a API (`APP_API_UPSTREAM`, no compose `http://host.docker.internal:3000`), como o proxy
de produção. Tudo fica no mesmo endereço, sem CORS, e o cookie de sessão da equipe (`SameSite=Strict`) funciona.

- **Proxy do portal:** remove `X-Forwarded-For`, `X-Real-IP`, `Forwarded` e `Cookie` antes de chegar à API, inclusive
  cabeçalhos de IP forjados pelo cliente, e descarta o `Set-Cookie` da resposta. Não registra acesso.
- **Proxy do backoffice:** repassa o IP real (a API audita as ações da equipe), o cookie de sessão, o `Host` original
  com a porta (`$http_host`, para a proteção da API por origem) e o `Date` da API (`proxy_pass_header Date`, base da
  correção de relógio dos avisos de expiração). Só na rota de envio de anexos da equipe
  (`/api/admin/v1/reports/:id/attachments`), aceita corpo de até 11 MB, sem guardar o corpo antes de repassar e com 60 s
  de espera da resposta; as demais rotas ficam com o limite padrão de 1 MB (feature 015,
  `docs/validacoes/anexos-identidade.md`).

## Desenvolvimento

Ambiente em Docker com hot reload (`docker-compose.dev.yml`), separado do compose de produção acima. Portal e
backoffice rodam `ng serve` em containers com o Node do `.tool-versions` (26.13.1, npm 11.20.0); o código entra por bind
e o `node_modules` fica num volume do container (instalado com `npm ci` só quando o `package-lock.json` muda). O host
precisa só de Docker (e de `sh`; `npm run dev:*` são atalhos para `sh scripts/dev.sh <comando>`).

```bash
npm run dev:up          # portal http://localhost:4201 e backoffice http://localhost:4301, com a API de dev no host
npm run dev:up:mock     # o mesmo, com o simulador (tools/mock-api) no lugar da API
npm run dev:up:https    # dev:up e o backoffice também em https://localhost:4443
npm run dev:logs        # logs (ex.: npm run dev:logs -- backoffice)
npm run dev:down        # para tudo; os volumes (node_modules e caches) ficam
```

| Porta | Serviço                                                       |
| ----- | ------------------------------------------------------------- |
| 4201  | Portal (`ng serve`, hot reload)                               |
| 4301  | Backoffice (`ng serve`, hot reload)                           |
| 4443  | Backoffice por HTTPS (Caddy, profile `https`)                 |
| —     | Simulador (`mock-api`, profile `mock`, só na rede do compose) |

As portas ficam em `127.0.0.1` por padrão. No WSL2, o navegador do Windows não alcança porta presa ao loopback do
Linux: suba com `DEV_BIND_ADDRESS=0.0.0.0 npm run dev:up` (no modo NAT, fica acessível só a partir do próprio Windows)
ou ponha `DEV_BIND_ADDRESS=0.0.0.0` num `.env` local, que o Git ignora.

As portas 4200 e 4300 continuam com o `docker-compose.yml` (nginx); os dois ambientes rodam juntos. A API de dev
(repositório `canal-denuncias-api`) fica em `http://localhost:3000`; outro endereço vai em `DEV_API_UPSTREAM`.

- **Proxy `/api`** (`docker/dev/proxy.portal.mjs` e `proxy.backoffice.mjs`), com as mesmas garantias do nginx: o do
  portal remove `Cookie`, `X-Forwarded-For`, `X-Real-IP` e `Forwarded` e descarta o `Set-Cookie`; o do backoffice
  repassa o cookie, o `Host` com a porta (proteção da API por origem), o IP de quem chamou e o `Date` da API.
- **Teste manual do backoffice contra a API real:** o cookie `__Host-sid` é `Secure`. Chromium e Firefox tratam
  `http://localhost` como origem segura e guardam o cookie em `http://localhost:4301` (conferido com os dois). Para um
  navegador que não faça isso, ou para testar por HTTPS, use `npm run dev:up:https` e abra `https://localhost:4443`:
  o certificado é da CA interna do Caddy. Aceite o aviso ou instale a CA, que fica no volume `caddy_data`:
  `docker compose -f docker-compose.dev.yml cp backoffice-tls:/data/caddy/pki/authorities/local/root.crt .` (não
  commite o arquivo).
- **Sem CSP no `ng serve`:** a CSP com nonce e os Trusted Types só existem no nginx. Antes de abrir PR, confira no
  build de produção (`npm run dev:e2e` ou `docker compose up -d --build`).
- **Repositório num disco sem inotify** (por exemplo `/mnt/c` no WSL): `DEV_POLL=1000 npm run dev:up`.

Testes e qualidade no container (sem `npm ci` no host):

| Script                | Faz                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run dev:test`    | `npm test` no container                                                                                 |
| `npm run dev:lint`    | `npm run lint` e `npm run format:check` no container                                                    |
| `npm run dev:run`     | Qualquer comando no container (`npm run dev:run -- npm run test:scripts`)                               |
| `npm run dev:e2e`     | O mesmo e2e do `npm run e2e` (apps em nginx de produção e simulador), com o `node_modules` do container |
| `npm run dev:e2e:api` | O mesmo do `npm run e2e:api`: `source ~/.e2e-canal && npm run dev:e2e:api`                              |

Os e2e continuam no build de produção, não no `ng serve`: a fixture `privacyGuards` confere a CSP e os Trusted Types,
que só o nginx entrega, e `bypassCSP` é proibido. Os scripts `npm run e2e` e `npm run e2e:api` continuam iguais (o CI
usa o primeiro). Decisão e motivos: `docs/validacoes/ambiente-dev.md`.

## Scripts

| Script                                      | Faz                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `npm run start:portal` / `start:backoffice` | Servidor de desenvolvimento                                                                                            |
| `npm run build`                             | Build de produção dos dois apps, com as estatísticas (`--stats-json`)                                                  |
| `npm test`                                  | Testes unitários da lib e dos dois apps                                                                                |
| `npm run lint` / `npm run format:check`     | Qualidade                                                                                                              |
| `npm run lint:rules`                        | Prova que as regras de privacidade do lint continuam valendo                                                           |
| `npm run check:build`                       | Build sem source maps, sem domínio externo, sem nada do simulador e sem o barril da lib no bundle inicial              |
| `npm run check:styles`                      | Estilos do código só com tokens do design system (cor, espaço, raio, peso e `outline-variant`)                         |
| `npm run dev:mock-api`                      | Servidor simulado da API na porta 3000 (`tools/mock-api`)                                                              |
| `npm run api:sync`                          | Copia `openapi/public.json` e `admin.json` da API (`--from <dir>`)                                                     |
| `npm run api:generate`                      | Gera os clientes `@canal/shared/api/public` e `/admin`                                                                 |
| `npm run api:check`                         | Regera sem rede e falha se o cliente estiver desatualizado                                                             |
| `npm run test:scripts`                      | Testes dos scripts (`api:sync`, `check:build`) e do simulador                                                          |
| `npm run e2e`                               | Testes de ponta a ponta no container do Playwright                                                                     |
| `npm run e2e:api`                           | e2e do backoffice, do envio e do acompanhamento do portal contra a API real (`e2e/backoffice-api/`, `e2e/portal-api/`) |

## Testes de ponta a ponta

`npm run e2e` sobe os dois apps (imagens nginx de produção), o servidor simulado no lugar da API (`tools/mock-api`,
com cenários e contador separados por teste pelo cabeçalho `x-mock-session`) e roda o Playwright na imagem oficial
`mcr.microsoft.com/playwright:v1.65.1-noble`, com Chromium (canal `chromium`, que trata as origens de teste como
seguras). O host não precisa suportar o Playwright. Pré-requisito: `npm ci`.

**Firefox desativado temporariamente (2026-11-28).** O Firefox continua configurado, mas fica fora da execução padrão
(local e CI). A variável `E2E_BROWSERS` escolhe os navegadores (padrão `chromium`); para incluir o Firefox:
`E2E_BROWSERS=chromium,firefox npm run e2e`. Motivo, lacunas de cobertura e o que é preciso para reativar:
`docs/validacoes/navegadores-e2e.md`.

**Contra a API real:** com a API do `canal-denuncias-api` rodando no host (`docker compose --profile app up -d`, porta
3000), `npm run e2e:api` roda só `e2e/backoffice-api/` e `e2e/portal-api/`, com o proxy `/api` do backoffice e o do
portal apontando para ela e o cookie real `__Host-sid`. O envio real do portal e o acompanhamento real
(`e2e/portal-api/`) criam, cada um, uma denúncia de teste no banco da API a cada execução; o acompanhamento faz uma
única abertura de acesso (o limite da API é de 10 por protocolo a cada 15 minutos). Nesse modo o backoffice é servido por HTTPS (`https://backoffice-tls:8443`, certificado de teste),
porque o Chromium não guarda o cookie `Secure` numa resposta HTTP. Os fluxos com usuário pedem uma conta de teste em `E2E_API_EMAIL` e `E2E_API_PASSWORD` (e
`E2E_API_TOTP_SECRET` se o autenticador já estiver cadastrado), carregadas no mesmo comando de um arquivo fora do
repositório: `source ~/.e2e-canal && npm run e2e:api`. Os testes rodam num único processo, e cada entrada da mesma conta
usa um passo novo do autenticador (a API recusa código repetido). Os da equipe (feature 005) precisam de uma
Administradora com o autenticador cadastrado; as pessoas que eles criam ficam desativadas no banco da API no fim.

```text
e2e/
├── playwright.config.ts      # projetos fixture, portal e backoffice × navegadores de E2E_BROWSERS (sem bypassCSP)
├── fixtures/privacy-guards.ts # guardas automáticas: rede, URL, CSP/Trusted Types, armazenamento e console
├── support/                   # utilitários de layout e de chamada à API (o servidor simulado fica em tools/mock-api)
├── portal/                    # rotas, acessibilidade (axe), proxy /api, envio de denúncia, página inicial, COOP
├── backoffice/                # rotas, layout, acessibilidade (axe), proxy /api, entrada, primeiro acesso, guards,
│                              # expiração e abas, perfil, escrita de outra origem
├── backoffice-api/            # backoffice contra a API real (npm run e2e:api)
└── portal-api/                # envio e acompanhamento contra a API real (npm run e2e:api)
```

O relatório fica em `e2e/report/` (fora do Git). No CI, o job `e2e` publica o relatório como artefato.

## Configuração em tempo de execução

Cada app lê `/config.json` antes de iniciar. A mesma imagem serve todos os ambientes; só o arquivo montado muda:

```json
{ "apiBaseUrl": "/api" }
```

- **Produção:** `"/api"`, com o proxy reverso levando `/api` para a API no mesmo domínio. É o desenho recomendado:
  o cookie de sessão da equipe (`HttpOnly`, `Secure`, `SameSite=Strict`) só funciona assim. A proteção contra
  falsificação de requisição é a da API por origem (`Sec-Fetch-Site`/`Origin` contra o `Host`, AUTH-07), sem token:
  o `HttpClient` não usa a proteção XSRF do Angular (D63).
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
o `config.json` nunca vão para cache; os arquivos com hash têm cache longo.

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
com todos os componentes da lib, no bundle inicial: na feature 003, o portal foi de 417 kB para 517 kB. Para esses
símbolos, use uma entrada secundária, como `@canal/shared/http` (`API_CALLER_HANDLES`). O `npm run build` grava as
estatísticas do esbuild e o `check:build` falha se o barril aparecer no bundle inicial.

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

No portal, a página inicial, as etapas da nova denúncia, a revisão, a tela do protocolo e o aviso de privacidade
estão implementados (feature 002), e a consulta e o acompanhamento também (feature 003). A feature 009 completou o aviso
de privacidade (texto validado pelo DPO, com versão, data e índice), a ajuda (perguntas frequentes em acordeão) e a página
não encontrada, e deu mensagem própria à indisponibilidade no envio. A feature 014 trouxe ao envio as etapas de anexos e
de identificação opcional (os anexos vão logo depois do envio, com o andamento na tela do protocolo) e ao acompanhamento
os anexos (envio sozinho ou com a mensagem, lista e download). **Pendência do aviso:** os dados da empresa são de
demonstração (fictícios, feature 013) e precisam ser trocados pelos reais antes de produção; os 3 prazos de retenção
copiam os valores atuais da API (`docs/validacoes/aviso-de-privacidade.md`). No backoffice, a entrada, o
primeiro acesso, a proteção das telas por permissão, a expiração e "Meu perfil" estão implementados (feature 004), e
"Usuários e perfis" também (feature 005): lista com filtros e "Carregar mais", cadastro com a senha provisória exibida
uma única vez, nome, status, perfis e redefinição do segundo fator, com a própria linha protegida. A caixa de
denúncias (tabela com filtros na URL e "Carregar mais") e o detalhe com o relato também (feature 007), e a tratativa
(feature 008): fila de triagem, mudança de status pela lista da API, responsável, prioridade, conflito de interesse, notas
internas e linha do tempo; e (feature 012) as mensagens com o denunciante no detalhe, o filtro por categoria da caixa e o
bloqueio por conflito de qualquer pessoa que lê denúncias. A trilha de auditoria também (feature 011): consulta com filtros na URL, "Carregar mais",
detalhes do registro e verificação de integridade da cadeia. Na feature 015, o detalhe ganhou as abas "Anexos" (lista,
download por `Blob` e envio interno da equipe) e "Identidade" (pedido de revelação e a identidade só para quem pediu,
só dentro da janela), e o DPO ganhou a fila "Pedidos de identidade" (`/identidade/pedidos`), com aprovação e rejeição.
"Configurações" (prazos de atendimento, retenção, limite de anexos e categorias), as sessões abertas em "Meu perfil" e
o aviso de excesso de tentativas na entrada também (feature 010).
O envio de denúncia, a entrada da equipe, "Usuários e perfis", a caixa e o detalhe já usam a API real (com o simulador nos e2e de
sempre); no acompanhamento, a consulta, o andamento e o "Sair" (que encerra a credencial também na API) usam a API real, e
as mensagens (leitura e envio) também. As demais telas são placeholders.

O simulador tem contas de cenário da equipe (`pronta`, `primeiro-acesso`, `troca-com-autenticador`, `bloqueada`,
`desativada`, `sem-permissoes`; senha `senha-correta-SIMULADA`, provisória `provisoria-SIMULADA`, código `123456`),
relógio controlado e cenários (`contracts/auth-api.md` da feature 004). Para a equipe (feature 005), as contas `admin`,
`admin-2` e `analista-com-denuncias` (3 denúncias atribuídas) e os cenários `users: many` (mais de uma página) e
`users: only-admin` (`contracts/mock-users-api.md` da feature 005). Para as denúncias (feature 007), as contas
`gestora` (Gestora de compliance, 2 atribuídas) e `dpo`, 60 denúncias simuladas e os cenários `reports` e
`reportDetail` (`contracts/mock-reports-api.md` da feature 007). Para a tratativa (feature 008), a conta `analista-2` e os
cenários `caseWrite`, `notes` e `unmet` (`contracts/mock-case-api.md` da feature 008). Para as mensagens da equipe e o filtro
por categoria (feature 012), os cenários `staffMessages` e `reportCategories` (`contracts/mock-messages-api.md` da
feature 012). Para a trilha de auditoria
(feature 011), a conta `auditora`, 120 registros e os cenários `audit` e `verification` (`contracts/mock-audit-api.md`
da feature 011).

Para a administração (feature 010), o simulador tem parâmetros, categorias (a lista pública lê as ativas) e as sessões
próprias, com os cenários `settings`, `sessions` e `rateLimitRetryAfter` (`contracts/mock-admin-api.md` da feature 010).

Para os anexos do denunciante (feature 014), o simulador detecta o tipo pelos bytes, recusa o arquivo de teste EICAR, tem
um anexo da equipe ligado à última mensagem e os cenários `attachments` e `submit: 'identity-unavailable'`
(`contracts/mock-attachments-api.md` da feature 014).

Para os anexos e a identidade no backoffice (feature 015), o simulador tem anexos semeados nas denúncias 1, 2 e 3, a
identificação nas denúncias 3, 6 e 10 (com um pedido pendente na 6 e um aprovado da Gestora na 10) e os cenários
`staffAttachments`, `staffUpload`, `staffDownload`, `revealQueue`, `revealWindowSeconds` e `identityService`
(`contracts/mock-api.md` da feature 015).

## Commits

Conventional Commits, validados pelo `commitlint` no hook `commit-msg`. O `lint-staged` formata e roda o ESLint nos
arquivos alterados no `pre-commit`.
