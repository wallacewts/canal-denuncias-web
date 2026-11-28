// Contrato da gestão do caso simulada × openapi/admin.json (feature 008, research R15): respostas e erros das 12 rotas
// precisam caber nos schemas do contrato da API. Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const R = '/api/admin/v1/reports/{id}';
const P = {
  transition: `${R}/transitions`,
  assignee: `${R}/assignee`,
  assignable: `${R}/assignable-users`,
  priority: `${R}/priority`,
  blocks: `${R}/access-blocks`,
  unblock: `${R}/access-blocks/{userId}`,
  me: `${R}/access-blocks/me`,
  notes: `${R}/notes`,
  history: `${R}/history`,
};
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

test('respostas de sucesso das 12 rotas cabem nos schemas', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const assignable = await call('GET', P.assignable, 21, g);
  fits(assignable, P.assignable, 'get');
  const userId = assignable.body.items[0].id;
  fits(await call('PUT', P.priority, 21, g, { body: { priority: 'HIGH' } }), P.priority, 'put');
  fits(await call('PUT', P.assignee, 21, g, { body: { userId } }), P.assignee, 'put');
  fits(
    await call('POST', P.transition, 21, g, {
      body: { to: 'UNDER_INVESTIGATION', from: 'IN_TRIAGE' },
    }),
    P.transition,
    'post',
  );
  const blocked = await call('POST', P.blocks, 21, g, {
    body: { userId, reason: 'Motivo SIMULADA' },
  });
  assert.equal(blocked.status, 201);
  fits(blocked, P.blocks, 'post');
  fits(await call('GET', P.blocks, 21, g), P.blocks, 'get');
  fits(await call('DELETE', P.unblock, 21, g, { userId }), P.unblock, 'delete');
  fits(await call('DELETE', P.assignee, 21, g), P.assignee, 'delete');
  const note = await call('POST', P.notes, 21, g, { body: { body: 'Nota SIMULADA' } });
  assert.equal(note.status, 201);
  fits(note, P.notes, 'post');
  fits(await call('GET', P.notes, 21, g, { query: '?limit=10' }), P.notes, 'get');
  fits(await call('GET', P.history, 21, g), P.history, 'get');
  const self = await call('POST', P.me, 21, g, { body: {} });
  assert.equal(self.status, 204);
  for (let n = 1; n <= 60; n++) {
    if (n === 9) continue;
    const h = await call('GET', P.history, n, g);
    if (h.status === 200) fits(h, P.history, 'get');
  }
});

test('erros das rotas cabem no ApiError (400, 403, 404, 409 e 410)', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const analyst = await sidFor(ACCOUNTS.analistaComDenuncias);
  fits(await call('POST', P.transition, 21, g, { body: { to: 'X' } }), P.transition, 'post');
  fits(
    await call('POST', P.transition, 21, g, {
      body: { to: 'UNDER_INVESTIGATION', from: 'IN_TRIAGE' },
    }),
    P.transition,
    'post',
  );
  fits(
    await call('POST', P.transition, 21, g, { body: { to: 'ARCHIVED', from: 'IN_TRIAGE' } }),
    P.transition,
    'post',
  );
  fits(await call('GET', P.assignable, 2, analyst), P.assignable, 'get');
  fits(
    await call('POST', P.transition, 10, analyst, { body: { to: 'IN_TRIAGE' } }),
    P.transition,
    'post',
  );
  fits(await call('GET', P.history, 9, g), P.history, 'get');
  fits(await call('PUT', P.priority, 6, g, { body: { priority: 'LOW' } }), P.priority, 'put');
  fits(await call('DELETE', P.unblock, 21, g, { userId: id(999) }), P.unblock, 'delete');
});

test('o detalhe com allowedTransitions reais continua cabendo no schema', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  for (const n of [1, 10, 21]) {
    const res = await fetch(`${base}/api/admin/v1/reports/${id(n)}`, {
      headers: { Cookie: `sid=${g}` },
    });
    const body = await res.json();
    assert.deepEqual(
      validate(body, responseSchema(R, 'get', '200'), '$', new Set(['$.protocol'])),
      [],
    );
  }
});
