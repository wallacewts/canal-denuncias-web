# Ambiente de desenvolvimento em Docker (D73)

Data: 2026-11-28. Pedido do usuário: um compose de desenvolvimento com hot reload, que sirva para os testes
unitários, os e2e e os testes manuais. O registro de decisões fica no `docs/adr/README.md` da API: esta é a D73 (a D72
é o ambiente de desenvolvimento da API, com o Vault persistente).

## Decisão

- **Compose separado** (`docker-compose.dev.yml`, projeto `canal-denuncias-web-dev`). O `docker-compose.yml` (nginx
  como em produção, 4200/4300), os `docker-compose.e2e*.yml`, `scripts/e2e.sh`, `scripts/e2e-api.sh` e o CI não mudam.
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
