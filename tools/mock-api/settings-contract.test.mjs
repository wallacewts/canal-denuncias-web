// Contrato dos parâmetros, categorias e sessões simulados × openapi/admin.json (feature 010, research R9).
// Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const A = '/api/admin/v1';
const P = {
  settings: `${A}/settings`,
  setting: `${A}/settings/{key}`,
  categories: `${A}/categories`,
  category: `${A}/categories/{id}`,
  sessions: `${A}/me/sessions`,
  session: `${A}/me/sessions/{id}`,
};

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
    fetch(`${base}${A}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(sid ? { Cookie: `sid=${sid}` } : {}) },
      body: JSON.stringify(body),
    });
  const first = await post('/auth/sign-in', { email, password: DEFAULT_PASSWORD });
  return sidOf(await post('/auth/mfa/challenge', { code: VALID_TOTP }, sidOf(first)));
}
async function call(method, path, sid, body) {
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

test('parâmetros: 200 da lista e do PUT, e erros 400, 403 e 404 cabem nos schemas', async () => {
  const admin = await sidFor(ACCOUNTS.admin);
  fits(await call('GET', P.settings, admin), P.settings, 'get');
  fits(await call('PUT', `${A}/settings/sla.triageHours`, admin, { value: 48 }), P.setting, 'put');
  fits(await call('PUT', `${A}/settings/sla.triageHours`, admin, { value: 0 }), P.setting, 'put');
  fits(
    await call('PUT', `${A}/settings/retention.invalidDays`, admin, { value: 90 }),
    P.setting,
    'put',
  );
  fits(await call('PUT', `${A}/settings/sla.unknown`, admin, { value: 1 }), P.setting, 'put');
  fits(await call('GET', P.settings, await sidFor(ACCOUNTS.gestora)), P.settings, 'get');
});

test('categorias: 200, 201 e erros 400, 403, 404 e 409 cabem nos schemas', async () => {
  const admin = await sidFor(ACCOUNTS.admin);
  const list = await call('GET', P.categories, admin);
  fits(list, P.categories, 'get');
  const created = await call('POST', P.categories, admin, {
    code: 'SIMULADA_NOVA',
    name: 'Nova',
    sortOrder: 1,
    description: 'Descrição',
  });
  assert.equal(created.status, 201);
  fits(created, P.categories, 'post');
  fits(
    await call('POST', P.categories, admin, { code: 'SIMULADA_NOVA', name: 'X', sortOrder: 1 }),
    P.categories,
    'post',
  );
  fits(await call('POST', P.categories, admin, { code: 'x' }), P.categories, 'post');
  const id = list.body[0].id;
  fits(await call('PATCH', `${A}/categories/${id}`, admin, { active: false }), P.category, 'patch');
  fits(await call('PATCH', `${A}/categories/${id}`, admin, { code: 'X' }), P.category, 'patch');
  fits(
    await call('PATCH', `${A}/categories/0193a7b0-0000-7000-8000-00000000ffff`, admin, {
      name: 'X',
    }),
    P.category,
    'patch',
  );
  fits(await call('GET', P.categories, await sidFor(ACCOUNTS.dpo)), P.categories, 'get');
});

test('sessões: 200 da lista e erros 400 e 404 do encerramento cabem nos schemas', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  const list = await call('GET', P.sessions, sid);
  fits(list, P.sessions, 'get');
  fits(await call('DELETE', `${A}/me/sessions/xyz`, sid), P.session, 'delete');
  fits(await call('DELETE', `${A}/me/sessions/${'a'.repeat(32)}`, sid), P.session, 'delete');
});
