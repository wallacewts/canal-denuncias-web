// Contrato das rotas da feature 012 no simulador × openapi/admin.json (mensagens da equipe, pessoas bloqueáveis e
// categorias para o filtro; contracts/mock-messages-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const R = '/api/admin/v1/reports/{id}';
const P = {
  messages: `${R}/messages`,
  blockable: `${R}/blockable-users`,
};
const CATEGORIES = '/api/admin/v1/report-categories';
const id = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;

let server;
let base;
before(async () => {
  server = createMockApi();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));
beforeEach(async () => {
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
});

const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;
async function sidFor(email) {
  const post = (path, body, sid) =>
    fetch(`${base}/api/admin/v1${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(sid ? { Cookie: `sid=${sid}` } : {}) },
      body: JSON.stringify(body),
    });
  const first = await post('/auth/sign-in', { email, password: DEFAULT_PASSWORD });
  return sidOf(await post('/auth/mfa/challenge', { code: VALID_TOTP }, sidOf(first)));
}
async function call(method, template, n, sid, { body, userId, query = '' } = {}) {
  const path = template.replace('{id}', id(n)).replace('{userId}', userId ?? '') + query;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      Cookie: `sid=${sid}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const fits = (res, template, method) =>
  assert.deepEqual(
    validate(res.body, responseSchema(template, method, String(res.status))),
    [],
    `${method} ${template} ${res.status}`,
  );

test('respostas de sucesso cabem nos schemas', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  fits(await call('GET', P.messages, 2, g), P.messages, 'get');
  fits(await call('GET', P.messages, 2, g, { query: '?limit=1' }), P.messages, 'get');
  fits(await call('GET', P.messages, 10, g), P.messages, 'get');
  const sent = await call('POST', P.messages, 5, g, { body: { body: 'Pergunta SIMULADA' } });
  assert.equal(sent.status, 201);
  fits(sent, P.messages, 'post');
  fits(await call('GET', P.blockable, 21, g), P.blockable, 'get');
  const categories = await fetch(`${base}${CATEGORIES}`, { headers: { Cookie: `sid=${g}` } });
  assert.deepEqual(validate(await categories.json(), responseSchema(CATEGORIES, 'get', '200')), []);
});

test('erros cabem no ApiError (400, 403, 404, 409 e 410)', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const other = await sidFor(ACCOUNTS.analista2);
  fits(await call('GET', P.messages, 2, g, { query: '?limit=0' }), P.messages, 'get');
  fits(await call('GET', P.messages, 2, other), P.messages, 'get');
  fits(await call('GET', P.messages, 9, g), P.messages, 'get');
  fits(await call('POST', P.messages, 5, g, { body: { body: ' ' } }), P.messages, 'post');
  fits(await call('POST', P.messages, 5, dpo, { body: { body: 'x' } }), P.messages, 'post');
  fits(await call('POST', P.messages, 6, g, { body: { body: 'x' } }), P.messages, 'post');
  fits(await call('POST', P.messages, 9, g, { body: { body: 'x' } }), P.messages, 'post');
  fits(await call('GET', P.blockable, 2, dpo), P.blockable, 'get');
  fits(await call('GET', P.blockable, 9, g), P.blockable, 'get');
  const admin = await sidFor(ACCOUNTS.admin);
  const denied = await fetch(`${base}${CATEGORIES}`, { headers: { Cookie: `sid=${admin}` } });
  assert.equal(denied.status, 403);
  assert.deepEqual(validate(await denied.json(), responseSchema(CATEGORIES, 'get', '403')), []);
});

test('o detalhe com REPORTER_MESSAGE no unmet cabe no schema; a recusa também', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const res = await fetch(`${base}/api/admin/v1/reports/${id(5)}`, {
    headers: { Cookie: `sid=${g}` },
  });
  const body = await res.json();
  assert.ok(body.allowedTransitions.some((t) => t.unmet.includes('REPORTER_MESSAGE')));
  assert.deepEqual(
    validate(body, responseSchema(R, 'get', '200'), '$', new Set(['$.protocol'])),
    [],
  );
  fits(
    await call('POST', `${R}/transitions`, 5, g, {
      body: { to: 'AWAITING_REPORTER', from: 'UNDER_INVESTIGATION' },
    }),
    `${R}/transitions`,
    'post',
  );
});
