// Testes da trilha de auditoria simulada (feature 011, contracts/mock-audit-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { AUDIT_ACTORS, REPORT_RESOURCE_ID } from './audit.mjs';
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
const LOGS = `${ADMIN}/audit-logs`;
const VERIFY = `${LOGS}/verification`;
const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;

async function call(method, path, sid) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: sid ? { Cookie: `sid=${sid}` } : {},
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, text };
}

async function sidFor(email) {
  const first = await fetch(`${base}${ADMIN}/auth/sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: DEFAULT_PASSWORD }),
  });
  const mfa = await fetch(`${base}${ADMIN}/auth/mfa/challenge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: `sid=${sidOf(first)}` },
    body: JSON.stringify({ code: VALID_TOTP }),
  });
  return sidOf(mfa);
}

const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, { method: 'POST', body: JSON.stringify(body) });

async function all(sid, query = '') {
  const items = [];
  let cursor = null;
  for (;;) {
    const page = await call(
      'GET',
      `${LOGS}?limit=17${query}${cursor ? `&after=${encodeURIComponent(cursor)}` : ''}`,
      sid,
    );
    assert.equal(page.status, 200, page.text);
    items.push(...page.body.items);
    cursor = page.body.nextCursor;
    if (!cursor) return items;
  }
}

test('sem sessão: 401; sem audit.read: 403 com ACCESS_DENIED', async () => {
  assert.equal((await call('GET', LOGS)).status, 401);
  assert.equal((await call('POST', VERIFY)).status, 401);
  const gestora = await sidFor(ACCOUNTS.gestora);
  const list = await call('GET', LOGS, gestora);
  assert.equal(list.status, 403);
  assert.equal(list.body.code, 'ACCESS_DENIED');
  assert.equal((await call('POST', VERIFY, gestora)).status, 403);
});

test('120 registros em ordem decrescente, 50 por padrão e no máximo 100', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  const first = await call('GET', LOGS, sid);
  assert.equal(first.status, 200);
  assert.equal(first.body.items.length, 50);
  assert.equal(first.body.items[0].id, '120');
  assert.ok(first.body.nextCursor);
  const ids = (await all(sid)).map((r) => Number(r.id));
  assert.equal(ids.length, 120);
  assert.deepEqual(
    ids,
    [...ids].sort((a, b) => b - a),
  );
  assert.equal(new Set(ids).size, 120);
  assert.equal((await call('GET', `${LOGS}?limit=100`, sid)).body.items.length, 100);
  assert.equal((await call('GET', `${LOGS}?limit=101`, sid)).status, 400);
  assert.equal((await call('GET', `${LOGS}?limit=0`, sid)).status, 400);
});

test('cada filtro restringe a lista como a API', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  const byActor = await all(sid, `&actorUserId=${AUDIT_ACTORS.gestora}`);
  assert.ok(byActor.length > 0);
  assert.ok(byActor.every((r) => r.actorUserId === AUDIT_ACTORS.gestora));

  const byAction = await all(sid, '&action=REPORT_VIEWED');
  assert.ok(byAction.length > 0);
  assert.ok(byAction.every((r) => r.action === 'REPORT_VIEWED'));

  const byType = await all(sid, '&resourceType=system');
  assert.ok(byType.length > 0);
  assert.ok(byType.every((r) => r.resourceType === 'system' && r.actorType === 'SYSTEM'));

  const byResource = await all(sid, `&resourceId=${REPORT_RESOURCE_ID}`);
  assert.ok(byResource.length > 0);
  assert.ok(byResource.every((r) => r.resourceId === REPORT_RESOURCE_ID));

  const from = '2026-11-27T00:00:00.000Z';
  const to = '2026-11-27T06:00:00.000Z';
  const byPeriod = await all(sid, `&from=${from}&to=${to}`);
  assert.ok(byPeriod.length > 0);
  assert.ok(byPeriod.every((r) => r.occurredAt >= from && r.occurredAt <= to));
  assert.ok(byPeriod.length < 120);
});

test('400 para filtro inválido, parâmetro desconhecido, cursor inválido e período invertido', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  for (const query of [
    'actorUserId=nao-e-uuid',
    'action=NAO_EXISTE',
    'resourceType=planeta',
    'resourceId=com%20espaco',
    'from=2026-11-27',
    'after=qualquer',
    'desconhecido=1',
    'from=2026-11-27T10:00:00Z&to=2026-11-27T09:00:00Z',
  ]) {
    const res = await call('GET', `${LOGS}?${query}`, sid);
    assert.equal(res.status, 400, query);
    assert.ok(!res.text.includes('nao-e-uuid'), 'não ecoa o valor');
  }
});

test('denunciante sem ator e sem IP, exceto o registro 7 (prova da tela); equipe com IP', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  const items = await all(sid);
  const reporter = items.filter((r) => r.actorType === 'REPORTER');
  assert.ok(reporter.length > 0);
  assert.ok(reporter.every((r) => r.actorUserId === null));
  assert.ok(
    reporter.filter((r) => r.id !== '7').every((r) => r.ip === null && r.userAgent === null),
  );
  const seven = items.find((r) => r.id === '7');
  assert.equal(seven.actorType, 'REPORTER');
  assert.equal(seven.ip, '203.0.113.77');
  assert.equal(seven.userAgent, 'SIMULADA-UA');
  assert.ok(items.filter((r) => r.actorType === 'SYSTEM').every((r) => r.ip === null));
  assert.ok(items.some((r) => r.actorType === 'STAFF' && r.ip !== null));
  assert.deepEqual(new Set(items.map((r) => r.result)), new Set(['SUCCESS', 'DENIED', 'FAILURE']));
});

test('cenários da lista: empty e error', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  await scenario({ audit: 'empty' });
  assert.deepEqual((await call('GET', LOGS, sid)).body, { items: [], nextCursor: null });
  await scenario({ audit: 'error' });
  assert.equal((await call('GET', LOGS, sid)).status, 500);
});

test('verificação: ok, broken, anchored, error e slow', async () => {
  const sid = await sidFor(ACCOUNTS.auditora);
  assert.deepEqual((await call('POST', VERIFY, sid)).body, {
    ok: true,
    checked: 120,
    firstBrokenId: null,
    anchoredAt: null,
  });
  await scenario({ verification: 'broken' });
  assert.deepEqual((await call('POST', VERIFY, sid)).body, {
    ok: false,
    checked: 41,
    firstBrokenId: '42',
    anchoredAt: null,
  });
  await scenario({ verification: 'anchored' });
  assert.deepEqual((await call('POST', VERIFY, sid)).body, {
    ok: true,
    checked: 80,
    firstBrokenId: null,
    anchoredAt: '41',
  });
  await scenario({ verification: 'error' });
  assert.equal((await call('POST', VERIFY, sid)).status, 500);
  await scenario({ verification: 'slow' });
  const started = Date.now();
  const slow = await call('POST', VERIFY, sid);
  assert.equal(slow.status, 200);
  assert.ok(Date.now() - started >= 1000);
});
