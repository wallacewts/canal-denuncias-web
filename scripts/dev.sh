#!/bin/sh
# Ambiente de desenvolvimento em Docker (docker-compose.dev.yml). Uso: sh scripts/dev.sh <comando> [args]
# ou pelos scripts npm dev:*. Detalhes no README (seção "Desenvolvimento") e em docs/validacoes/ambiente-dev.md.
#   up         portal (4201) e backoffice (4301) com hot reload, proxy /api para a API de dev no host (porta 3000)
#   up:mock    o mesmo, com o simulador (tools/mock-api) no lugar da API
#   up:https   o mesmo que up, mais o backoffice por HTTPS em https://localhost:4443
#   down       para tudo (os volumes ficam: node_modules e caches não se perdem)
#   logs       acompanha os logs (args: serviços)
#   test       testes unitários (npm test) no container
#   lint       lint e formatação no container
#   run        qualquer comando no container (ex.: sh scripts/dev.sh run npm run test:scripts)
#   e2e        e2e no simulador (apps em nginx de produção), Playwright com o node_modules do container
#   e2e:api    e2e contra a API real (source ~/.e2e-canal && npm run dev:e2e:api)
set -u
cd "$(dirname "$0")/.."
export DEV_UID="$(id -u)" DEV_GID="$(id -g)" E2E_UID="$(id -u)" E2E_GID="$(id -g)"
DEV="docker compose -f docker-compose.dev.yml"
cmd="${1:-}"
[ $# -gt 0 ] && shift

# O e2e precisa do volume de node_modules do ambiente de dev já instalado.
install_deps() { $DEV run --rm install; }

# Igual ao scripts/e2e.sh e ao e2e-api.sh, com o node_modules do container (docker-compose.dev-e2e.yml).
run_e2e() {
  project="$1"
  shift
  compose="docker compose -p $project -f docker-compose.yml -f docker-compose.e2e.yml $* -f docker-compose.dev-e2e.yml"
  $compose up --build --quiet-pull --attach e2e --abort-on-container-exit --exit-code-from e2e
  status=$?
  $compose down --remove-orphans >/dev/null 2>&1
  return $status
}

case "$cmd" in
  up) exec $DEV up -d --wait portal backoffice ;;
  up:mock)
    export DEV_API_UPSTREAM=http://mock-api:3000
    exec $DEV --profile mock up -d --wait portal backoffice mock-api
    ;;
  up:https) exec $DEV --profile https up -d --wait portal backoffice backoffice-tls ;;
  down) exec $DEV --profile '*' down --remove-orphans ;;
  logs) exec $DEV --profile '*' logs -f --tail 100 "$@" ;;
  test) exec $DEV run --rm workspace npm test ;;
  lint) exec $DEV run --rm workspace sh -c 'npm run lint && npm run format:check' ;;
  run) exec $DEV run --rm workspace "$@" ;;
  e2e)
    install_deps || exit $?
    run_e2e canal-denuncias-web-dev-e2e
    ;;
  e2e:api)
    if ! curl -s -o /dev/null http://localhost:3000/api/admin/v1/me; then
      echo "API de dev fora do ar em http://localhost:3000 (suba o ambiente de dev do canal-denuncias-api)" >&2
      exit 2
    fi
    install_deps || exit $?
    run_e2e canal-denuncias-web-dev-e2e-api -f docker-compose.e2e-api.yml
    ;;
  *)
    sed -n '2,15p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
