# 00 · Transversal

**Objetivo:** base comum dos dois apps na lib `@canal/shared`: cliente da API, tratamento de erros, credenciais
separadas por app, tema e componentes base, acessibilidade, testes de ponta a ponta e as pendências do esqueleto
(CSP num navegador real e XSRF fora do mesmo domínio).

**Depende de (backend):** TRV-01, TRV-07, TRV-08, TRV-11, AUTH-07, PUB-02.

---

### FTRV-01 · Cliente da API gerado do OpenAPI

**Estimativa:** M · **Marco:** MVP · **Depende de:** TRV-11

Os tipos e as chamadas à API são gerados do documento OpenAPI da API, em vez de escritos à mão.

- **Telas e componentes:** `projects/shared/src/lib/api/generated/`, script `npm run api:generate`.
- **Endpoints:** documento OpenAPI exportado pela API (TRV-11).

**Critérios de aceite**

- [x] Ferramenta escolhida e registrada (`orval` ou `ng-openapi-gen`), gerando serviços com `HttpClient` e o
      prefixo `api:` tratado pelo `apiInterceptor`.
- [x] A geração lê um arquivo `openapi.json` versionado no repositório. Nenhuma requisição externa na geração.
  - Feito com dois contratos versionados, `openapi/public.json` e `openapi/admin.json` (`npm run api:sync`).
- [x] O CI falha se o código gerado estiver desatualizado em relação ao `openapi.json`.
- [x] Nenhum DTO da API é escrito à mão nos apps.

### FTRV-02 · Tratamento de erros HTTP

**Estimativa:** M · **Marco:** MVP · **Depende de:** FTRV-01, TRV-01

Interceptor e `ErrorHandler` globais que transformam o corpo de erro da API em mensagens para a pessoa.

- **Telas e componentes:** `projects/shared/src/lib/http/error.interceptor.ts`, serviço de avisos (snackbar com
  região `aria-live`).

**Critérios de aceite**

- [x] Lê o corpo padrão `{ statusCode, error, message, requestId }` e mostra uma mensagem em português com o
      `requestId` para suporte.
- [x] 401 no backoffice leva ao login (BAUTH-05). 401 no acompanhamento do portal leva a `/consultar` (PACC-03).
- [x] 403, 404, 409, 410 e 429 têm mensagens próprias. 500 mostra mensagem genérica.
- [x] Nenhum corpo de requisição ou resposta vai para o `console`. O `ErrorHandler` não registra o objeto de erro
      HTTP inteiro.
- [x] Testes unitários para cada código de status.

### FTRV-03 · Credenciais separadas por app

**Estimativa:** P · **Marco:** MVP · **Depende de:** AUTH-07, PUB-02

Hoje o `apiInterceptor` envia `withCredentials` em todas as chamadas, inclusive no portal. O portal não deve enviar
cookies; o backoffice deve.

- **Telas e componentes:** `api.interceptor.ts`, `provide-api.ts`, serviço `ReporterSession` do portal (PACC-03).

**Critérios de aceite**

- [x] `provideApi()` recebe a política do app: backoffice com `withCredentials`, portal sem.
- [x] No portal, o token do denunciante (guardado só em memória) vai em `Authorization: Bearer` apenas nas rotas
      `/public/v1/me/*`.
- [x] Testes do interceptor para os dois casos.

### FTRV-04 · Mesmo domínio no docker compose local (XSRF)

**Estimativa:** P · **Marco:** MVP · **Depende de:** AUTH-07

Pendência do esqueleto: no compose local a API fica em `http://localhost:3000`, outro domínio, e o Angular não envia o
token XSRF. Em produção a API fica em `/api` no mesmo domínio.

- **Telas e componentes:** `docker/nginx/*.conf.template`, `docker/config/*.json`, `docker-compose.yml`.

**Critérios de aceite**

- [x] O nginx de cada app repassa `/api` para a API (variável de ambiente com o endereço), como o proxy de produção.
- [x] `docker/config/*.json` passa a usar `"apiBaseUrl": "/api"` e a CSP volta a `connect-src 'self'`.
- [x] No compose, um `POST` administrativo leva o cabeçalho `X-XSRF-TOKEN` (conferido no teste e2e).
  - Substituído pela D63 (feature 004): a API protege por origem (AUTH-07), sem token XSRF, e o `provideApi` usa
    `withNoXsrfProtection()` (`projects/shared/src/lib/http/provide-api.ts`). Provado contra a API real em
    `e2e/backoffice-api/real-api.spec.ts`: escrita de outra origem recusada com 403, a da interface passa (T058 da 001
    atualizada pela T049 da 004).
- [x] README atualizado.

### FTRV-05 · Validar CSP e Trusted Types num navegador real

**Estimativa:** P · **Marco:** MVP · **Depende de:** FTRV-09

Pendência do esqueleto: os cabeçalhos foram conferidos com `curl`, mas a página nunca foi aberta num navegador com a
CSP ativa.

**Critérios de aceite**

- [ ] Com os containers do compose, Chrome e Firefox sem extensões (janela anônima) navegam por todas as rotas dos dois
      apps sem nenhuma violação de CSP ou Trusted Types no console.
  - Parcial: validado automaticamente em Chromium 159 e Firefox 159 nas 23 rotas da época (`docs/validacoes/csp.md`);
    hoje todo e2e roda com a fixture `privacyGuards` só no Chromium (Firefox desativado,
    `docs/validacoes/navegadores-e2e.md`).
  - Validação manual pendente: conferência pela equipe em janela anônima do Chrome e do Firefox de desktop, com o
    compose, sem registro em `docs/validacoes/`.
- [x] Inclui os componentes Material que injetam estilo ou DOM: dialog, snackbar, menu, tooltip, datepicker, select.
  - Diálogo e snackbar validados no e2e do envio (`docs/validacoes/csp.md`, feature 002) e nas telas do backoffice;
    menu nas ações da equipe (`e2e/backoffice/users.spec.ts`), todos com a fixture `privacyGuards`. Tooltip,
    datepicker e `mat-select` não são usados: as telas usam `input type="date"` e `select` nativo.
- [x] Se algum estilo for bloqueado, a correção é registrada como decisão antes de afrouxar a CSP.
- [x] O teste e2e (FTRV-06) falha se aparecer violação de CSP no console.

### FTRV-06 · Testes de ponta a ponta

**Estimativa:** M · **Marco:** MVP · **Depende de:** FTRV-04

O Playwright não roda no Ubuntu 20.04 das máquinas atuais. Os testes rodam num container com a imagem oficial do
Playwright, localmente e no CI.

- **Telas e componentes:** `e2e/`, comando `docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm
--build e2e` (sobe os apps e roda o container do Playwright; feature 016, sem Node no host).

**Critérios de aceite**

- [x] Fluxo do MVP coberto: enviar denúncia, guardar protocolo e chave, consultar, trocar mensagem com a equipe; login
      com MFA, triagem, atribuição e conclusão.
  - Portal: `e2e/portal/new-report.spec.ts`, `tracking-access.spec.ts` e `tracking.spec.ts` (e contra a API real
    `e2e/portal-api/`). Backoffice: `sign-in.spec.ts` (senha e MFA), `triage.spec.ts`, `case.spec.ts` (atribuição,
    status até a conclusão) e `messages.spec.ts` (e contra a API real `e2e/backoffice-api/`). Playwright em container
    (feature 016).
- [x] Todo teste registra as requisições de rede e falha se alguma for para domínio diferente do próprio app ou da API.
- [x] Todo teste falha se a URL contiver protocolo, chave ou texto do relato.
- [x] Job de e2e no CI (`ubuntu-latest`).

### FTRV-07 · Acessibilidade

**Estimativa:** M · **Marco:** MVP · **Depende de:** FTRV-06

O portal precisa atender WCAG 2.1 AA. O backoffice segue as mesmas regras, sem exigência formal.

**Critérios de aceite**

- [x] `axe-core` roda no e2e em todas as rotas do portal, sem violação séria ou crítica.
  - Com as tags WCAG 2.0, 2.1 e 2.2 AA (`e2e/support/a11y.ts`), nos dois apps.
- [x] Todo o portal funciona só com teclado, com foco visível. Ao trocar de etapa no wizard, o foco vai para o título
      da etapa.
  - Teclado e foco visível testados (`new-report.spec.ts`, "fluxo inteiro só com o teclado"). O foco vai para o `h1`
    da etapa a cada troca (`new-report-flow.ts`), conferido em todo passo por `expectStep` (`new-report-helpers.ts`).
- [x] Erros de formulário anunciados por região `aria-live` e ligados ao campo (`aria-describedby`).
- [x] Contraste mínimo de 4,5:1 nos textos. `lang="pt-BR"` nos dois apps.
- [x] Os dois apps funcionam com zoom de 200% e na largura de 320 px.

### FTRV-08 · Textos de interface centralizados (i18n)

**Estimativa:** P · **Marco:** Evolução

Hoje só existe português. A decisão é se vale extrair os textos agora.

**Critérios de aceite**

- [ ] Decisão registrada: `@jsverse/transloco`, i18n nativo do Angular ou manter os textos no template.
  - Fora do escopo da 001-shared-foundation (marco Evolução). Os textos seguem em português no próprio app.
  - Falta: a decisão. Hoje só os textos das páginas institucionais (`privacy-notice.content.ts`, `help.content.ts`) e
    as mensagens de erro ficam em arquivos próprios; o resto está nos templates.
- [ ] Se adotar i18n, os textos do portal ficam num arquivo `pt-BR` sem requisição externa.
  - Falta: depende da decisão acima.
- [ ] Segue `docs/design-system/` (tokens, componentes, voz e acessibilidade).
  - Falta: depende da decisão acima (a voz do design system vale para os textos onde quer que fiquem).

### FTRV-09 · Tema e componentes base

**Estimativa:** M · **Marco:** MVP

- **Telas e componentes:** tema Material com tokens próprios, `PageHeader`, `EmptyState`, `LoadingState`,
  `ConfirmDialog`, `StatusChip`, pipes de data em pt-BR. Substitui o `PagePlaceholder` à medida que as telas ficam
  prontas.

**Critérios de aceite**

- [x] Confirmações usam `ConfirmDialog` (nunca `window.confirm`).
- [x] Pipe de data só com dia para o portal e pipe com data e hora exata para o backoffice (decisão D25).
- [x] `StatusChip` com cor e texto, nunca só cor.
- [x] Componentes com testes unitários e sem estilos inline sem nonce.

### FTRV-10 · Padrão de estado e formulários

**Estimativa:** P · **Marco:** MVP

**Critérios de aceite**

- [x] Decisão registrada: `@ngrx/signals` (SignalStore) ou serviços com signals.
- [x] Formulários reativos tipados. Nenhum estado persistido no navegador.
  - Todos os formulários usam `ReactiveFormsModule` com `FormControl`/`FormGroup` tipados ou `NonNullableFormBuilder`;
    nenhum `Untyped*` nem `FormsModule`. Nada persistido: regras de lint contra `localStorage`, `sessionStorage` e
    `document.cookie` e checagem de armazenamento vazio ao fim de todo e2e (`privacyGuards`).
- [x] Estado sensível (rascunho do relato, dados da denúncia aberta, identidade revelada) é limpo ao sair da tela ou
      encerrar a sessão.

### FTRV-11 · Proteção de dados no cliente

**Estimativa:** P · **Marco:** MVP · **Depende de:** FTRV-06

**Critérios de aceite**

- [x] Regra de lint contra `console.*` no código dos apps (as regras contra `localStorage`, `sessionStorage` e
      `document.cookie` já existem).
- [x] Build de produção sem source maps publicados.
- [x] Teste e2e confirma que `localStorage`, `sessionStorage` e IndexedDB continuam vazios depois do fluxo completo.
  - A checagem roda ao fim de todo teste e2e; os fluxos completos entram com as telas.
- [x] Campos de relato e chave com `autocomplete="off"` e sem correção ortográfica do navegador (`spellcheck="false"`)
      onde o texto não é livre.
  - Diretiva `appSensitiveInput` pronta na lib; aplicada pelos campos das features 01 e 02.
