# Contrato: comandos de quem desenvolve (feature 016)

O README é a fonte; esta lista é o contrato validado sem Node no host. Todos rodam na raiz do repositório.

| Para                         | Comando                                                                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Subir (npm ci no entrypoint) | `docker compose -f docker-compose.dev.yml up -d --wait`                                                                                                             |
| Subir com o simulador        | `DEV_API_UPSTREAM=http://mock-api:3000 docker compose -f docker-compose.dev.yml --profile mock up -d --wait`                                                        |
| Subir com HTTPS              | `docker compose -f docker-compose.dev.yml --profile https up -d --wait`                                                                                             |
| Logs                         | `docker compose -f docker-compose.dev.yml logs -f --tail 100`                                                                                                       |
| Parar                        | `docker compose -f docker-compose.dev.yml --profile '*' down --remove-orphans`                                                                                      |
| Qualquer comando npm         | `docker compose -f docker-compose.dev.yml run --rm workspace npm <script>`                                                                                          |
| `api:sync`                   | `docker compose -f docker-compose.dev.yml run --rm api-sync`                                                                                                        |
| e2e no simulador             | `docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --build e2e`                                                                               |
| Limpar o e2e                 | `docker compose -f docker-compose.yml -f docker-compose.e2e.yml down --remove-orphans`                                                                              |
| e2e real                     | `source ~/.e2e-canal && docker compose -f docker-compose.yml -f docker-compose.e2e.yml -f docker-compose.e2e-api.yml run --rm --build e2e`                          |
| Limpar o e2e real            | `docker compose -f docker-compose.yml -f docker-compose.e2e.yml -f docker-compose.e2e-api.yml down --remove-orphans`                                                |
| Relatório do Playwright      | `docker compose -f docker-compose.yml -f docker-compose.e2e.yml run --rm --no-deps -p 127.0.0.1:9323:9323 e2e npx playwright show-report e2e/report --host 0.0.0.0` |
| Reinstalar do zero           | `docker compose -f docker-compose.dev.yml run --rm workspace rm -f node_modules/.dev-package-lock.sha256` e `up -d --wait --force-recreate`                         |
| Limpar o cache do Angular    | `docker compose -f docker-compose.dev.yml run --rm workspace npx ng cache clean`                                                                                    |
| Produção local (nginx)       | `docker compose up -d --wait`                                                                                                                                       |

Garantias:

- O `run` do e2e sai com o código do Playwright; o `down` nunca leva `-v`.
- O e2e real recebe `E2E_API_EMAIL`, `E2E_API_PASSWORD` e `E2E_API_TOTP_SECRET` só do ambiente do shell.
- Os hooks chamam `docker compose -f docker-compose.dev.yml run --rm --no-deps -T workspace npx --no-install
lint-staged|commitlint`.
