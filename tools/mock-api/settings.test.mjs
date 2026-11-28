// Testes dos parâmetros e das categorias simulados (feature 010, contracts/mock-admin-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { createMockApi } from './server.mjs';

let server;
let base;
before(async () => {
  server = createMockApi();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));
beforeEach(async () => {
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
});

const ADMIN = '/api/admin/v1';
const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;
async function call(method, path, { body, sid } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(sid ? { Cookie: `sid=${sid}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { res, status: res.status, body: text ? JSON.parse(text) : null, text };
}
async function sidFor(email) {
  const first = await call('POST', `${ADMIN}/auth/sign-in`, {
    body: { email, password: DEFAULT_PASSWORD },
  });
  const mfa = await call('POST', `${ADMIN}/auth/mfa/challenge`, {
    body: { code: VALID_TOTP },
    sid: sidOf(first.res),
  });
  return sidOf(mfa.res);
}
const scenario = (body) => call('POST', '/__mock/scenario', { body });
const byKey = (list) => Object.fromEntries(list.map((s) => [s.key, s]));

test('parâmetros: as 8 chaves com editable pela habilidade de cada perfil; 403 sem nenhuma', async () => {
  const admin = await call('GET', `${ADMIN}/settings`, { sid: await sidFor(ACCOUNTS.admin) });
  assert.equal(admin.status, 200);
  assert.equal(admin.body.length, 8);
  assert.equal(byKey(admin.body)['attachments.reporterMaxFiles'].unit, 'COUNT');
  assert.equal(byKey(admin.body)['attachments.reporterMaxFiles'].editable, true);
  const a = byKey(admin.body);
  assert.equal(a['sla.triageHours'].value, 72);
  assert.equal(a['sla.triageHours'].unit, 'HOURS');
  assert.equal(a['sla.triageHours'].max, 720);
  assert.equal(a['sla.triageHours'].editable, true);
  assert.equal(a['identityReveal.windowMinutes'].editable, true);
  assert.equal(a['retention.invalidDays'].editable, false);
  const d = byKey(
    (await call('GET', `${ADMIN}/settings`, { sid: await sidFor(ACCOUNTS.dpo) })).body,
  );
  assert.equal(d['retention.substantiatedDays'].editable, true);
  assert.equal(d['reporter.replyDeadlineDays'].editable, false);
  const gestora = await call('GET', `${ADMIN}/settings`, { sid: await sidFor(ACCOUNTS.gestora) });
  assert.equal(gestora.status, 403);
  assert.equal(gestora.body.code, 'ACCESS_DENIED');
  assert.equal((await call('GET', `${ADMIN}/settings`)).status, 401);
});

test('parâmetros: PUT com 400, 403, 404, mesmo valor sem mudar updatedAt e gravação', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  const put = (key, body) => call('PUT', `${ADMIN}/settings/${key}`, { body, sid });
  for (const value of [0, 721, 1.5, '10', null]) {
    const res = await put('sla.triageHours', { value });
    assert.equal(res.status, 400);
    assert.ok(!res.text.includes('721'));
  }
  assert.equal((await put('sla.triageHours', { value: 10, extra: 1 })).status, 400);
  assert.equal((await put('retention.invalidDays', { value: 200 })).status, 403);
  assert.equal((await put('sla.unknown', { value: 1 })).status, 404);
  const before = byKey((await call('GET', `${ADMIN}/settings`, { sid })).body)['sla.triageHours'];
  await call('POST', '/__mock/clock', { body: { advanceMs: 60_000 } });
  const same = await put('sla.triageHours', { value: 72 });
  assert.equal(same.status, 200);
  assert.equal(same.body.updatedAt, before.updatedAt);
  const saved = await put('sla.triageHours', { value: 48 });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.value, 48);
  assert.notEqual(saved.body.updatedAt, before.updatedAt);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const ret = await call('PUT', `${ADMIN}/settings/retention.invalidDays`, {
    body: { value: 30 },
    sid: dpo,
  });
  assert.equal(ret.status, 200);
  assert.equal(ret.body.value, 30);
});

test('parâmetros: cenário settings error responde 500 na lista', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  await scenario({ settings: 'error' });
  assert.equal((await call('GET', `${ADMIN}/settings`, { sid })).status, 500);
});

test('categorias: lista com inativas na ordem, 403 sem categories.manage', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  const list = await call('GET', `${ADMIN}/categories`, { sid });
  assert.equal(list.status, 200);
  assert.ok(list.body.some((c) => !c.active));
  const orders = list.body.map((c) => c.sortOrder);
  assert.deepEqual(
    orders,
    [...orders].sort((x, y) => x - y),
  );
  const dpo = await call('GET', `${ADMIN}/categories`, { sid: await sidFor(ACCOUNTS.dpo) });
  assert.equal(dpo.status, 403);
  assert.equal(dpo.body.code, 'ACCESS_DENIED');
});

test('categorias: criar valida o corpo, recusa código repetido e aparece na lista pública', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  const post = (body) => call('POST', `${ADMIN}/categories`, { body, sid });
  for (const body of [
    { code: 'x', name: 'N', sortOrder: 1 },
    { code: 'A', name: 'N', sortOrder: 1 },
    { code: 'NOVA', name: '', sortOrder: 1 },
    { code: 'NOVA', name: 'N'.repeat(81), sortOrder: 1 },
    { code: 'NOVA', name: 'N', sortOrder: -1 },
    { code: 'NOVA', name: 'N', sortOrder: 1_000_001 },
    { code: 'NOVA', name: 'N', sortOrder: 1, description: 'd'.repeat(501) },
    { code: 'NOVA', name: 'N', sortOrder: 1, active: true },
  ])
    assert.equal((await post(body)).status, 400, JSON.stringify(body).slice(0, 60));
  const created = await post({ code: 'SIMULADA_NOVA', name: 'Nova', sortOrder: 5 });
  assert.equal(created.status, 201);
  assert.equal(created.body.active, true);
  assert.equal(created.body.description, null);
  const taken = await post({ code: 'SIMULADA_NOVA', name: 'Outra', sortOrder: 6 });
  assert.equal(taken.status, 409);
  assert.equal(taken.body.code, 'CATEGORY_CODE_TAKEN');
  const pub = await call('GET', '/api/public/v1/categories');
  assert.equal(pub.body[0].code, 'SIMULADA_NOVA');
  assert.deepEqual(Object.keys(pub.body[0]).sort(), ['code', 'description', 'name']);
});

test('categorias: PATCH recusa code e corpo vazio, 404, e desativar some só da lista pública', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  const [first] = (await call('GET', `${ADMIN}/categories`, { sid })).body;
  const patch = (id, body) => call('PATCH', `${ADMIN}/categories/${id}`, { body, sid });
  assert.equal((await patch(first.id, { code: 'OUTRO' })).status, 400);
  assert.equal((await patch(first.id, {})).status, 400);
  assert.equal((await patch('not-a-uuid', { name: 'X' })).status, 400);
  assert.equal((await patch('0193a7b0-0000-7000-8000-00000000ffff', { name: 'X' })).status, 404);
  const off = await patch(first.id, { active: false, description: null });
  assert.equal(off.status, 200);
  assert.equal(off.body.active, false);
  assert.equal(off.body.description, null);
  const pub = await call('GET', '/api/public/v1/categories');
  assert.ok(!pub.body.some((c) => c.code === first.code));
  const admin = await call('GET', `${ADMIN}/categories`, { sid });
  assert.ok(admin.body.some((c) => c.code === first.code && !c.active));
  const moved = await patch(first.id, { sortOrder: 999 });
  assert.equal(moved.body.sortOrder, 999);
  const after = (await call('GET', `${ADMIN}/categories`, { sid })).body;
  assert.equal(after.at(-1).id, first.id);
});

test('categorias: mesma ordem desempata pelo código', async () => {
  const sid = await sidFor(ACCOUNTS.admin);
  await call('POST', `${ADMIN}/categories`, {
    body: { code: 'ZZ_SIMULADA', name: 'Z', sortOrder: 0 },
    sid,
  });
  await call('POST', `${ADMIN}/categories`, {
    body: { code: 'AA_SIMULADA', name: 'A', sortOrder: 0 },
    sid,
  });
  const list = (await call('GET', `${ADMIN}/categories`, { sid })).body;
  assert.deepEqual(
    list.slice(0, 2).map((c) => c.code),
    ['AA_SIMULADA', 'ZZ_SIMULADA'],
  );
});
