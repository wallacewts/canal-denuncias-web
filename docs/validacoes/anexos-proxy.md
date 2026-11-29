# Proxy do portal: envio de anexos (feature 014)

Data: 2026-11-28. Pedido: PNEW-07 e PTRK-03 (anexos do denunciante no wizard e no acompanhamento) e a divergência
levada pela API na feature 013 (`canal-denuncias-api/specs/013-report-attachments/spec.md`, "Limite do corpo no proxy";
D94: o tamanho máximo do anexo precisa ser igual ao do proxy e ao da leitura do corpo). O AGENTS e a constituição
(princípio II, revisão de nginx) pedem decisão registrada para mudança no nginx do portal. O número no registro de
decisões da API (`canal-denuncias-api/docs/adr/README.md`) fica para quem mantém aquele repositório (este é só leitura
aqui); o registro do front é este arquivo.

## Decisão

- **Só a rota de envio de anexo** (`location = /api/public/v1/me/attachments`, correspondência exata): as listas e o
  download usam outros caminhos ou o mesmo caminho com `GET`, sem corpo; todas as outras rotas continuam com o limite
  padrão do nginx (1 MB).
- **`client_max_body_size 11m`**: 10 MiB (`MAX_ATTACHMENT_BYTES` padrão da API) mais a sobrecarga do multipart. Acima
  disso o próprio nginx responde 413 (sem corpo da API); o portal mostra a mesma mensagem do 413
  `ATTACHMENT_TOO_LARGE`.
- **`proxy_request_buffering off`**: o corpo vai em fluxo para a API, sem ser gravado em disco no proxy.
- **`proxy_read_timeout 60s`**: espera da resposta (antivírus e cifra na API), igual ao padrão.
- **Garantias do proxy repetidas no bloco** (o `proxy_set_header` não é herdado quando o bloco define os seus): sem
  `X-Forwarded-For`, `X-Real-IP`, `Forwarded` e `Cookie` na requisição e sem `Set-Cookie` na resposta. O `access_log off`
  vale do `server`. A CSP não muda (`connect-src 'self'`: o envio e o download vão pelo `/api`).
- **Proxy de desenvolvimento** (`docker/dev/proxy.portal.mjs`): o `http-proxy` do dev server repassa o corpo em fluxo e
  não limita o tamanho; ganhou `proxyTimeout: 60_000`, a mesma espera do nginx. As garantias (sem IP e sem cookies) não
  mudam.
- O backoffice tem a regra equivalente para a rota de anexos da equipe na feature 015 (`docs/validacoes/anexos-identidade.md`).

## Validação

Pelo e2e (`e2e/portal/proxy.spec.ts`, nginx de produção com o simulador no lugar da API): 10 MiB chegam à API e são
aceitos, sem `Cookie` nem cabeçalhos de IP (nem forjados pelo cliente); 10 MiB + 1 byte recebe o 413 da API com o código;
12 MB recebe o 413 do próprio nginx; outra rota com 2 MB continua recebendo 413.

Proxy de desenvolvimento (`ng serve portal --proxy-config docker/dev/proxy.portal.mjs` com o simulador no lugar da API,
2026-11-28): um anexo de 10 MiB enviado como o navegador envia chegou à API (201), sem `Cookie`, `X-Forwarded-For`,
`X-Real-IP` nem `Forwarded`.

## Achado e correção no proxy de desenvolvimento

Com `Expect: 100-continue` (o `curl` manda em corpos acima de 1 MB; navegadores não mandam), o proxy do Vite cria a
requisição para a API já com os cabeçalhos enviados e não emite o `proxyReq`, então `Cookie` e os cabeçalhos de IP
recebidos passavam para a API. Era anterior a esta feature (qualquer rota com corpo grande) e só no ambiente de
desenvolvimento. Correção: a opção `headers` do proxy troca os quatro cabeçalhos por valores vazios já na montagem da
requisição (o `proxyReq` continua removendo-os de vez nos demais casos). Conferido com um servidor de eco: com `Expect`,
os quatro chegam vazios; sem `Expect`, nem aparecem; o GET continua igual.
