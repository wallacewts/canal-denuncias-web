#!/bin/sh
# Serviço `install` do docker-compose.dev.yml: prepara os volumes do container (node_modules, cache do Angular e do
# npm) e roda `npm ci` só quando o package-lock.json mudou desde a última instalação.
# Começa como root só para entregar os volumes ao usuário do host (DEV_UID:DEV_GID); o resto roda sem root.
set -eu
uid="${DEV_UID:-1000}"
gid="${DEV_GID:-1000}"

if [ "$(id -u)" = 0 ]; then
  chown "$uid:$gid" /work/node_modules /work/.angular "$npm_config_cache"
  exec setpriv --reuid="$uid" --regid="$gid" --clear-groups sh "$0"
fi

cd /work
stamp=node_modules/.dev-package-lock.sha256
wanted="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$wanted" ]; then
  echo "node_modules em dia com o package-lock.json"
  exit 0
fi

echo "Instalando dependências (npm ci) no volume do container..."
# O node_modules é um ponto de montagem: o npm ci não consegue apagar a pasta, então ela é esvaziada antes.
find node_modules -mindepth 1 -maxdepth 1 -exec rm -rf {} +
npm ci --no-audit --no-fund
echo "$wanted" >"$stamp"
