# syntax=docker/dockerfile:1
# Uma imagem por app: docker build --build-arg APP=portal|backoffice .
ARG NODE_VERSION=26
ARG NGINX_VERSION=1.31-alpine

FROM node:${NODE_VERSION}-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm pkg delete scripts.prepare && npm ci

FROM deps AS build
ARG APP
ENV NG_CLI_ANALYTICS=false
COPY angular.json tsconfig.json ./
COPY projects ./projects
RUN test "$APP" = portal -o "$APP" = backoffice || (echo "Use --build-arg APP=portal ou APP=backoffice" && exit 1)
RUN npx ng build "$APP"

FROM nginxinc/nginx-unprivileged:${NGINX_VERSION} AS runtime
ARG APP
USER root
# Atualiza os pacotes do Alpine (a imagem base pode estar atrás das correções) e remove o curl, que não é usado.
RUN apk upgrade --no-cache && apk del --no-cache curl && rm -f /etc/nginx/conf.d/default.conf
COPY docker/nginx/security-headers.inc.template /etc/nginx/templates/security-headers.inc.template
COPY docker/nginx/${APP}.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/${APP}/browser /usr/share/nginx/html
# Entrypoint próprio: gera a configuração a partir dos templates (só variáveis APP_*) e sobe o nginx.
COPY --chmod=755 docker/nginx/entrypoint.sh /usr/local/bin/canal-entrypoint.sh
USER 101
# APP_API_UPSTREAM: endereço da API atrás do proxy /api. O padrão sempre resolve, para o nginx subir mesmo sem a API
# configurada (as chamadas a /api respondem 502 até o endereço real ser informado).
ENV APP_API_UPSTREAM=http://127.0.0.1:3000
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 --start-period=30s --start-interval=1s CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
ENTRYPOINT ["/usr/local/bin/canal-entrypoint.sh"]
CMD []
