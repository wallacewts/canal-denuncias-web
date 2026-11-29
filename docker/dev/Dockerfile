# syntax=docker/dockerfile:1
# Imagem SÓ DE DESENVOLVIMENTO (docker-compose.dev.yml, feature 016). Não tem código: o repositório entra por bind em
# /work e o node_modules fica num volume. As imagens dos apps continuam sendo o Dockerfile da raiz (nginx).
#
# Mesma versão do .tool-versions (Node 26.13.1, npm 11.20.0). Debian, como a imagem do Playwright.
FROM node:26.13.1-trixie-slim

# git: api:check (git diff), lint-staged e commitlint nos hooks, e o husky no `prepare` do npm ci (core.hooksPath).
# safe.directory: o repositório montado pode ter outro dono quando DEV_UID não é o UID de quem clonou.
RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && git config --system --add safe.directory /work

WORKDIR /work
