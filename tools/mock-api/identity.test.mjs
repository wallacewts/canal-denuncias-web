// Testes da revelação da identidade simulada (feature 015, contracts/mock-api.md). Uso: npm run test:scripts
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { ACCOUNTS, DEFAULT_PASSWORD, VALID_TOTP } from './auth.mjs';
import { createMockApi } from './server.mjs';

let server;
let base;
const logs = [];
const originalLog = console.log;
const originalError = console.error;

before(async () => {
  console.log = (...a) => logs.push(a.join(' '));
  console.error = (...a) => logs.push(a.join(' '));
  server = createMockApi();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  console.log = originalLog;
  console.error = originalError;
  return new Promise((resolve) => server.close(resolve));
});
beforeEach(async () => {
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
});

const ADMIN = '/api/admin/v1';
const QUEUE = `${ADMIN}/identity-reveal-requests`;
const id = (n) => `0193a7b0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const ofReport = (n) => `${ADMIN}/reports/${id(n)}/identity-reveal-requests`;
const sidOf = (res) => /sid=([^;]*)/.exec(res.headers.get('set-cookie') ?? '')?.[1] ?? null;
const JUSTIFICATION = 'Justificativa de teste com mais de cinquenta caracteres para o pedido.';

async function sidFor(email) {
  const post = (p, body, sid) =>
    fetch(`${base}${ADMIN}${p}`, {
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
      ...(sid ? { Cookie: `sid=${sid}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}
const scenario = (body) =>
  fetch(`${base}/__mock/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('pedidos da denúncia: semeados, mais recentes primeiro, requestedByMe; DPO 403', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const ten = await call('GET', ofReport(10), g);
  assert.equal(ten.status, 200);
  assert.deepEqual(
    ten.body.items.map((r) => [r.status, r.requestedByMe]),
    [
      ['APPROVED', true],
      ['REJECTED', true],
    ],
  );
  assert.ok(ten.headers.get('date'));
  assert.equal(ten.headers.get('cache-control'), 'no-store');
  const six = await call('GET', ofReport(6), g);
  assert.deepEqual(
    six.body.items.map((r) => [r.status, r.requestedByMe]),
    [['PENDING', false]],
  );
  assert.deepEqual((await call('GET', ofReport(3), g)).body.items, []);
  assert.equal((await call('GET', ofReport(3), await sidFor(ACCOUNTS.dpo))).status, 403);
  assert.equal((await call('GET', ofReport(3), await sidFor(ACCOUNTS.analista2))).status, 404);
  assert.equal((await call('GET', ofReport(9), g)).status, 410);
});

test('pedido: justificativa 50 a 2.000, sem identificação, pendente', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  for (const justification of ['curta', ' '.repeat(60), 'x'.repeat(2_001)])
    assert.equal((await call('POST', ofReport(3), g, { justification })).status, 400);
  assert.equal(
    (await call('POST', ofReport(3), g, { justification: JUSTIFICATION, x: 1 })).status,
    400,
  );
  const without = await call('POST', ofReport(4), g, { justification: JUSTIFICATION });
  assert.deepEqual([without.status, without.body.code], [409, 'REPORT_WITHOUT_IDENTITY']);
  const created = await call('POST', ofReport(3), g, { justification: JUSTIFICATION });
  assert.equal(created.status, 201);
  assert.deepEqual(
    [
      created.body.status,
      created.body.requestedByMe,
      created.body.decidedAt,
      created.body.expiresAt,
    ],
    ['PENDING', true, null, null],
  );
  const again = await call('POST', ofReport(3), g, { justification: JUSTIFICATION });
  assert.deepEqual([again.status, again.body.code], [409, 'REVEAL_REQUEST_PENDING']);
  assert.equal(logs.join('\n').includes('Justificativa'), false);
});

test('fila do DPO: filtro, cursor, canDecide e justificativa; Gestora 403', async () => {
  const dpo = await sidFor(ACCOUNTS.dpo);
  const all = await call('GET', QUEUE, dpo);
  assert.equal(all.status, 200);
  assert.deepEqual(
    all.body.items.map((r) => [r.status, r.canDecide]),
    [
      ['REJECTED', false],
      ['PENDING', true],
      ['APPROVED', false],
    ],
  );
  assert.equal(all.body.items[1].report.protocol, 'DV-SIMUL-00006');
  assert.match(all.body.items[1].justification, /SIMULADA/);
  const pending = await call('GET', `${QUEUE}?status=PENDING`, dpo);
  assert.equal(pending.body.items.length, 1);
  assert.equal((await call('GET', `${QUEUE}?status=X`, dpo)).status, 400);
  assert.equal((await call('GET', `${QUEUE}?limit=0`, dpo)).status, 400);
  assert.equal((await call('GET', `${QUEUE}?after=nada`, dpo)).status, 400);
  assert.equal((await call('GET', QUEUE, await sidFor(ACCOUNTS.gestora))).status, 403);
  await scenario({ revealQueue: 'many' });
  await fetch(`${base}/__mock/reset`, { method: 'POST' });
  await scenario({ revealQueue: 'many' });
  const dpo2 = await sidFor(ACCOUNTS.dpo);
  const first = await call('GET', QUEUE, dpo2);
  assert.equal(first.body.items.length, 20);
  const second = await call('GET', `${QUEUE}?after=${first.body.nextCursor}`, dpo2);
  const ids = new Set([...first.body.items, ...second.body.items].map((r) => r.id));
  assert.equal(ids.size, 40);
  await scenario({ revealQueue: 'error' });
  assert.equal((await call('GET', QUEUE, dpo2)).status, 500);
});

test('decisão: aprovação com a janela, rejeição, já decidido, Gestora 403', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const created = await call('POST', ofReport(3), g, { justification: JUSTIFICATION });
  assert.equal((await call('POST', `${QUEUE}/${created.body.id}/approval`, g)).status, 403);
  const approved = await call('POST', `${QUEUE}/${created.body.id}/approval`, dpo);
  assert.equal(approved.status, 200);
  assert.equal(approved.body.status, 'APPROVED');
  assert.equal(approved.body.requestedByMe, false);
  const window = Date.parse(approved.body.expiresAt) - Date.parse(approved.body.decidedAt);
  assert.equal(window, 30 * 60_000);
  const again = await call('POST', `${QUEUE}/${created.body.id}/rejection`, dpo);
  assert.deepEqual([again.status, again.body.code], [409, 'REVEAL_ALREADY_DECIDED']);
  const queue = (await call('GET', QUEUE, dpo)).body.items;
  const pending = queue.find((r) => r.status === 'PENDING');
  const rejected = await call('POST', `${QUEUE}/${pending.id}/rejection`, dpo);
  assert.deepEqual([rejected.body.status, rejected.body.expiresAt], ['REJECTED', null]);
  assert.equal((await call('POST', `${QUEUE}/x/approval`, dpo)).status, 400);
  assert.equal((await call('POST', `${QUEUE}/${id(777)}/approval`, dpo)).status, 404);
});

test('identidade: só quem pediu, só aprovado, só dentro da janela; 503', async () => {
  const g = await sidFor(ACCOUNTS.gestora);
  const dpo = await sidFor(ACCOUNTS.dpo);
  const [approved, rejected] = (await call('GET', ofReport(10), g)).body.items;
  const shown = await call('GET', `${QUEUE}/${approved.id}/identity`, g);
  assert.equal(shown.status, 200);
  assert.deepEqual(Object.keys(shown.body).sort(), ['contact', 'expiresAt', 'jobTitle', 'name']);
  assert.equal(shown.body.expiresAt, approved.expiresAt);
  const notApproved = await call('GET', `${QUEUE}/${rejected.id}/identity`, g);
  assert.deepEqual([notApproved.status, notApproved.body.code], [403, 'REVEAL_NOT_APPROVED']);
  assert.equal((await call('GET', `${QUEUE}/${approved.id}/identity`, dpo)).status, 403);
  assert.equal(
    (
      await call(
        'GET',
        `${QUEUE}/${approved.id}/identity`,
        await sidFor(ACCOUNTS.analistaComDenuncias),
      )
    ).status,
    404,
  );
  await scenario({ identityService: 'unavailable' });
  const down = await call('GET', `${QUEUE}/${approved.id}/identity`, g);
  assert.deepEqual([down.status, down.body.code], [503, 'IDENTITY_SERVICE_UNAVAILABLE']);
  assert.equal(logs.join('\n').includes('Identificada'), false);
});

test('janela curta do cenário revealWindowSeconds: fora da janela 403 REVEAL_EXPIRED e status EXPIRED', async () => {
  await scenario({ revealWindowSeconds: 1 });
  const g = await sidFor(ACCOUNTS.gestora);
  const [approved] = (await call('GET', ofReport(10), g)).body.items;
  assert.ok(Date.parse(approved.expiresAt) - Date.now() <= 1_000);
  await new Promise((r) => setTimeout(r, 1_100));
  const late = await call('GET', `${QUEUE}/${approved.id}/identity`, g);
  assert.deepEqual([late.status, late.body.code], [403, 'REVEAL_EXPIRED']);
  assert.ok(new Date(late.headers.get('date')).getTime() >= Date.parse(approved.expiresAt) - 1_000);
  assert.equal((await call('GET', ofReport(10), g)).body.items[0].status, 'EXPIRED');
});
