// Contrato dos indicadores simulados × openapi/admin.json (feature 017, research R8). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { loadContract } from './schema.mjs';
import { createMockApi } from './server.mjs';

const { validate, responseSchema } = loadContract('admin.json');
const A = '/api/admin/v1';
const SUMMARY = `${A}/reporting/summary`;
const MONTHLY = `${A}/reporting/monthly`;
const EXPORT = `${A}/reporting/export.csv`;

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
const get = async (path, sid) => {
  const res = await fetch(`${base}${path}`, { headers: { Cookie: `sid=${sid}` } });
  return { status: res.status, body: await res.json() };
};
const fits = (res, template) => {
  assert.equal(res.status, 200);
  assert.deepEqual(validate(res.body, responseSchema(template, 'get', '200')), [], template);
};
const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, { method: 'POST', body: JSON.stringify(body) });

test('resumo em cada cenário no formato do contrato', async () => {
  const sid = await sidFor(ACCOUNTS.gestora);
  for (const reporting of ['default', 'empty', 'suppressed']) {
    await scenario({ reporting });
    fits(await get(SUMMARY, sid), SUMMARY);
    fits(await get(`${SUMMARY}?from=2024-01-01&to=2024-12-31`, sid), SUMMARY);
  }
});

test('série em cada cenário e com months no formato do contrato', async () => {
  const sid = await sidFor(ACCOUNTS.dpo);
  for (const monthly of ['default', 'suppressed']) {
    await scenario({ monthly });
    fits(await get(MONTHLY, sid), MONTHLY);
    fits(await get(`${MONTHLY}?months=24`, sid), MONTHLY);
    fits(await get(`${MONTHLY}?months=1`, sid), MONTHLY);
  }
});

test('exportação no tipo de conteúdo declarado e parâmetros do contrato', async () => {
  const op = loadContract('admin.json').contract.paths[EXPORT].get;
  const sid = await sidFor(ACCOUNTS.auditora);
  const res = await fetch(`${base}${EXPORT}?from=2026-01-01&to=2026-01-02`, {
    headers: { Cookie: `sid=${sid}` },
  });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/csv/);
  assert.ok(Object.keys(op.responses['200'].content).includes('text/csv'));
  assert.deepEqual(op.parameters.map((p) => p.name).sort(), ['from', 'to']);
});
