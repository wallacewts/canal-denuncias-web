#!/bin/sh
# Entrypoint da imagem de produção (Dockerfile da raiz): gera a configuração do nginx e sobe o nginx. O npm ci e o
# build ficam na imagem; aqui só entra o que muda por ambiente.
#   1. Cada /etc/nginx/templates/*.template vira /etc/nginx/conf.d/<nome sem .template>, substituindo SÓ as variáveis
#      APP_* (APP_API_UPSTREAM). As variáveis do nginx ($request_id, $host...) ficam intactas.
#   2. Confere a configuração gerada (nginx -t) e sobe o nginx em primeiro plano.
set -eu

vars="$(env | sed -n 's/^\(APP_[A-Za-z0-9_]*\)=.*/${\1}/p' | tr '\n' ' ')"
for template in /etc/nginx/templates/*.template; do
  output="/etc/nginx/conf.d/$(basename "$template" .template)"
  envsubst "$vars" <"$template" >"$output"
done

nginx -t -q
exec nginx -g 'daemon off;'
