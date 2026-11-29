#!/bin/sh
# Entrypoint dos containers de desenvolvimento (docker-compose.dev.yml): prepara tudo o que a inicialização precisa e
# depois roda o comando do serviço (ng serve no portal e no backoffice, ou o comando do `run`).
#   1. Como root, entrega os volumes (node_modules, cache do Angular e do npm) ao usuário do host (DEV_UID:DEV_GID).
#   2. Sem root, roda `npm ci` só quando o package-lock.json mudou desde a última instalação. Uma trava (flock) no
#      volume do cache do npm faz o portal e o backoffice, que sobem juntos, instalarem uma vez só.
#   3. Sem root, executa o comando do serviço.
set -eu
uid="${DEV_UID:-1000}"
gid="${DEV_GID:-1000}"

if [ "$(id -u)" = 0 ]; then
  chown "$uid:$gid" /work/node_modules /work/.angular "$npm_config_cache"
  exec setpriv --reuid="$uid" --regid="$gid" --clear-groups sh "$0" "$@"
fi

cd /work
stamp=node_modules/.dev-package-lock.sha256
exec 9>"$npm_config_cache/.dev-install.lock"
flock 9
wanted="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [ ! -f "$stamp" ] || [ "$(cat "$stamp")" != "$wanted" ]; then
  echo "Instalando dependências (npm ci) no volume do container..."
  # O node_modules é um ponto de montagem: o npm ci não consegue apagar a pasta, então ela é esvaziada antes.
  find node_modules -mindepth 1 -maxdepth 1 -exec rm -rf {} +
  # O `prepare` (husky) configura o core.hooksPath do repositório; os hooks chamam o serviço workspace (.husky/).
  npm ci --no-audit --no-fund
  echo "$wanted" >"$stamp"
fi
flock -u 9
exec 9>&-

exec "$@"
