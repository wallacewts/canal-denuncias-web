// Configuração do proxy do backoffice para o envio de anexos da equipe (feature 015, research R12): o nginx aceita até
// 11 MB só na rota de envio, sem guardar o corpo antes de repassar e com 60 s de espera; o proxy de desenvolvimento
// repete o tempo de espera; a CSP não muda. Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const nginx = read('docker/nginx/backoffice.conf.template');
const ATTACHMENTS = 'location ~ ^/api/admin/v1/reports/[^/]+/attachments$';

/** Corpo do bloco que começa em `header` (chaves balanceadas). */
function block(source, header) {
  const start = source.indexOf(header);
  assert.notEqual(start, -1, `bloco não encontrado: ${header}`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`bloco sem fim: ${header}`);
}
const directives = (body) =>
  body
    .split('\n')
    .map((l) => l.replace(/#.*$/, '').trim())
    .filter((l) => l.endsWith(';'));

test('nginx: a rota de envio de anexos aceita 11 MB, sem buffer do corpo e com 60 s de espera', () => {
  const attachments = directives(block(nginx, ATTACHMENTS));
  for (const d of [
    'client_max_body_size 11m;',
    'proxy_request_buffering off;',
    'proxy_read_timeout 60s;',
  ])
    assert.ok(attachments.includes(d), d);
});

test('nginx: a rota de anexos repete as garantias do proxy /api/ (IP real, Host com a porta, Date da API)', () => {
  const api = directives(block(nginx, 'location /api/ {'));
  const attachments = directives(block(nginx, ATTACHMENTS));
  for (const d of api) assert.ok(attachments.includes(d), `faltou na rota de anexos: ${d}`);
});

test('nginx: o limite maior não vale fora da rota de anexos', () => {
  const outside = nginx.replace(block(nginx, ATTACHMENTS), '');
  assert.equal(
    /client_max_body_size|proxy_request_buffering|proxy_read_timeout/.test(outside),
    false,
  );
});

test('a CSP e os cabeçalhos de segurança continuam os mesmos (nenhum afrouxamento)', () => {
  const headers = read('docker/nginx/security-headers.inc.template');
  assert.match(headers, /script-src 'self' 'nonce-/);
  assert.match(headers, /require-trusted-types-for 'script'/);
  assert.equal(/unsafe-inline|unsafe-eval/.test(headers.replace(/#.*$/gm, '')), false);
  assert.match(headers, /connect-src 'self'/);
});

test('proxy de desenvolvimento do backoffice: 60 s de espera e o corpo repassado em fluxo, sem limite', async () => {
  const { default: config } = await import(join(root, 'docker/dev/proxy.backoffice.mjs'));
  const api = config['/api'];
  assert.equal(api.proxyTimeout, 60_000);
  assert.equal(api.timeout, 60_000);
  assert.equal('limit' in api, false);
  assert.equal(api.changeOrigin, false);
  assert.equal(api.xfwd, true);
});
