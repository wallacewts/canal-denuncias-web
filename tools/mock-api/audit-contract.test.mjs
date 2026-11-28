// Contrato da trilha de auditoria simulada × openapi/admin.json (feature 011, research R8). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { AUDIT_ACTORS } from './audit.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const A = '/api/admin/v1';
const LIST = `${A}/audit-logs`;
const VERIFY = `${A}/audit-logs/verification`;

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
async function call(method, path, sid) {
  const res = await fetch(`${base}${path}`, { method, headers: { Cookie: `sid=${sid}` } });
  return { status: res.status, body: await res.json() };
}
const fits = (res, template, method) => {
  assert.equal(res.status, 200);
  assert.deepEqual(
    validate(res.body, responseSchema(template, method, '200')),
    [],
    `${method} ${template}`,
  );
};

test('lista (sem filtro, com filtros e com cursor) no formato do contrato', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  const first = await call('GET', LIST, sid);
  fits(first, LIST, 'get');
  fits(
    await call('GET', `${LIST}?after=${encodeURIComponent(first.body.nextCursor)}`, sid),
    LIST,
    'get',
  );
  fits(await call('GET', `${LIST}?actorUserId=${AUDIT_ACTORS.gestora}&limit=5`, sid), LIST, 'get');
  fits(await call('GET', `${LIST}?action=USER_ROLES_CHANGED`, sid), LIST, 'get');
  fits(await call('GET', `${LIST}?action=REPORT_LIST_VIEWED`, sid), LIST, 'get');
});

test('verificação em cada cenário no formato do contrato', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  for (const verification of ['ok', 'broken', 'anchored']) {
    await fetch(`${base}/__mock/scenario`, {
      method: 'POST',
      body: JSON.stringify({ verification }),
    });
    fits(await call('POST', VERIFY, sid), VERIFY, 'post');
  }
});
